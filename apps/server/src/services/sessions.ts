/** Who is asking? Sessions of families: created at login, checked at every request, visible and revocable. */
import type { DevicePlatform, DeviceSession, DeviceTrust, MemberRole, SessionInfo } from '@game/core';
import { DAY, dayKey } from '@game/core';
import type { Queryable, Tx } from '../db/index.ts';
import { refuse } from '../http/errors.ts';
import type { SignedRequest } from '../http/signature.ts';
import { checkSignature, takeNonce } from '../http/signature.ts';
import { utcDay } from '../lib/clock.ts';
import { randomToken, tokenHash } from '../lib/crypto.ts';
import { newId } from '../lib/ids.ts';
import type { Base } from './base.ts';
import type { Device } from './devices.ts';
import { isVerified } from './families.ts';
import type { Notices } from './notices.ts';

export interface PlayerSession {
  id: string;
  playerId: string;
  familyId: string;
  role: MemberRole;
  device: Device;
  suspended: boolean;
  createdAt: number;
}

/** A session ends when it was not used for this long. Children should not need a grown-up every month. */
const LIFETIME: Record<MemberRole, number> = { adult: 90 * DAY, kid: 365 * DAY };
const MAX_PER_PLAYER = 10;

interface Row {
  id: string;
  secret_enc: string;
  player_id: string;
  family_id: string;
  role: MemberRole;
  suspended: boolean;
  created_at: number;
  last_day: string;
  device_id: string;
  platform: DevicePlatform;
  trust: DeviceTrust;
  key_id: string | null;
  public_key: string | null;
  counter: number | null;
}

const context = (id: string): string => `session:${id}`;

export class Sessions {
  private readonly base: Base;
  private readonly notices: Notices;

  constructor(base: Base, notices: Notices) {
    this.base = base;
    this.notices = notices;
  }

  /** Token and secret leave the server only here. The database keeps a hash and a sealed copy. */
  async create(t: Tx, player: { id: string; role: MemberRole }, deviceId: string): Promise<SessionInfo> {
    const now = this.base.clock.now();
    const id = newId();
    const token = randomToken();
    const secret = randomToken();
    const expiresAt = now + LIFETIME[player.role];
    await this.drop(
      t,
      await t.query('DELETE FROM sessions WHERE player_id = $1 AND device_id = $2 RETURNING id', [player.id, deviceId]),
    );
    // a second tap on the button may arrive at the same moment: then the later one counts
    await t.query(
      `INSERT INTO sessions (id, token_hash, secret_enc, player_id, device_id, created_at, expires_at, last_day)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (player_id, device_id) DO UPDATE SET
         id = EXCLUDED.id, token_hash = EXCLUDED.token_hash, secret_enc = EXCLUDED.secret_enc,
         created_at = EXCLUDED.created_at, expires_at = EXCLUDED.expires_at, last_day = EXCLUDED.last_day`,
      [
        id,
        tokenHash(token),
        this.base.vault.seal(secret, context(id)),
        player.id,
        deviceId,
        now,
        expiresAt,
        utcDay(now),
      ],
    );
    // the oldest ones make room
    const old = await t.query<{ id: string }>(
      'DELETE FROM sessions WHERE id IN (SELECT id FROM sessions WHERE player_id = $1 ORDER BY created_at DESC, id OFFSET $2) RETURNING id',
      [player.id, MAX_PER_PLAYER],
    );
    await this.drop(t, old);
    await this.markActive(t, player.id, now);
    return { token, secret, expiresAt, playerId: player.id, role: player.role };
  }

  /** Checks token, time, signature and nonce. requestHash is what an integrity proof has to cover. */
  async authenticate(signed: SignedRequest): Promise<{ session: PlayerSession; requestHash: Buffer }> {
    const { db, clock, vault } = this.base;
    const now = clock.now();
    const row = await this.find(signed.token, now);
    if (!row) throw refuse('session');
    const requestHash = checkSignature(signed, vault.open(row.secret_enc, context(row.id)), now);
    await takeNonce(db, row.id, signed);
    if (row.last_day !== utcDay(now)) await this.touch(row, now);
    return { session: toSession(row), requestHash };
  }

  /** Only the token, without a signature: for downloads that the system of the phone does by itself. */
  async byToken(token: string): Promise<PlayerSession | null> {
    const row = await this.find(token, this.base.clock.now());
    return row ? toSession(row) : null;
  }

  private async find(token: string, now: number): Promise<Row | undefined> {
    const [row] = await this.base.db.query<Row>(
      `SELECT s.id, s.secret_enc, s.player_id, s.created_at, s.last_day, p.family_id, p.role, p.suspended,
              d.id AS device_id, d.platform, d.trust, d.key_id, d.public_key, d.counter
       FROM sessions s JOIN players p ON p.id = s.player_id JOIN devices d ON d.id = s.device_id
       WHERE s.token_hash = $1 AND s.expires_at > $2`,
      [tokenHash(token), now],
    );
    return row;
  }

  /** Once a day: the session lives longer, and the family counts as active. Only days are stored, never times. */
  private async touch(row: Row, now: number): Promise<void> {
    const today = utcDay(now);
    await this.base.db.tx(async (t) => {
      // the family first, as everywhere
      await this.markActive(t, row.player_id, now);
      await t.query('UPDATE sessions SET last_day = $2, expires_at = $3 WHERE id = $1', [
        row.id,
        today,
        now + LIFETIME[row.role],
      ]);
      await t.query('UPDATE devices SET last_day = $2 WHERE id = $1', [row.device_id, today]);
    });
  }

  /** Families that are active are not deleted. The day of a player is the local one. */
  private async markActive(t: Tx, playerId: string, now: number): Promise<void> {
    const [player] = await t.query<{ family_id: string; tz: number }>(
      "SELECT family_id, (guard ->> 'tz')::INTEGER AS tz FROM players WHERE id = $1",
      [playerId],
    );
    if (!player) return;
    await t.query('UPDATE families SET last_day = GREATEST(last_day, $2::DATE), warned_at = NULL WHERE id = $1', [
      player.family_id,
      utcDay(now),
    ]);
    await t.query('UPDATE players SET last_day = GREATEST(last_day, $2::DATE) WHERE id = $1', [
      playerId,
      dayKey({ now, tz: player.tz }),
    ]);
  }

  /**
   * Grown-ups see every phone of the family, children only their own, and so does a grown-up who is paused: when each child
   * was here last is nothing for somebody who may have got in by force. `everybody` is for the export of a single parent.
   */
  async list(session: PlayerSession, everybody = seesFamily(session)): Promise<DeviceSession[]> {
    const rows = await this.base.db.query<{
      id: string;
      platform: DevicePlatform;
      trust: DeviceTrust;
      player_id: string;
      created_at: number;
      last_day: string;
    }>(
      `SELECT s.id, d.platform, d.trust, s.player_id, s.created_at, s.last_day
       FROM sessions s JOIN devices d ON d.id = s.device_id JOIN players p ON p.id = s.player_id
       WHERE p.family_id = $1 AND ($2 OR p.id = $3) AND s.expires_at > $4 ORDER BY s.created_at`,
      [session.familyId, everybody, session.playerId, this.base.clock.now()],
    );
    return rows.map((r) => ({
      id: r.id,
      platform: r.platform,
      trust: r.trust,
      playerId: r.player_id,
      createdAt: r.created_at,
      lastDay: r.last_day,
      current: r.id === session.id,
    }));
  }

  /** Logs out one session, usually the own one. */
  async end(t: Tx, id: string): Promise<void> {
    await this.drop(t, await t.query('DELETE FROM sessions WHERE id = $1 RETURNING id', [id]));
  }

  /** Whoever sees it in the list. A phone of somebody else needs a grown-up whose address was confirmed. */
  async revoke(session: PlayerSession, id: string): Promise<void> {
    await this.base.db.tx(async (t) => {
      const gone = await t.query<{ id: string; player_id: string }>(
        `DELETE FROM sessions s USING players p
         WHERE s.id = $1 AND p.id = s.player_id AND p.family_id = $2 AND ($3 OR p.id = $4) RETURNING s.id, s.player_id`,
        [id, session.familyId, seesFamily(session), session.playerId],
      );
      if (!gone.length) throw refuse('notFound');
      if (gone[0]!.player_id !== session.playerId && !(await isVerified(this.base, t, session.playerId)))
        throw refuse('emailUnverified');
      await this.drop(t, gone);
    });
  }

  /**
   * The children who play on a phone of these grown-ups: with such a session a pause would have a hole. A phone that belongs
   * to the child gets a new code from the other grown-up in a minute.
   */
  async endKidsBeside(t: Tx, grownUpIds: readonly string[]): Promise<void> {
    await this.drop(
      t,
      await t.query(
        `DELETE FROM sessions s USING players k, sessions beside, players g
         WHERE k.id = s.player_id AND k.role = 'kid' AND beside.device_id = s.device_id
           AND g.id = beside.player_id AND g.id = ANY($1::UUID[]) AND g.family_id = k.family_id RETURNING s.id`,
        [grownUpIds],
      ),
    );
  }

  /**
   * After a password change, or when somebody else got in. Every other pause leaves them: a family has to be able to look,
   * to export and to go.
   */
  async revokeAll(t: Tx, playerId: string, except?: string): Promise<void> {
    await this.drop(
      t,
      await t.query('DELETE FROM sessions WHERE player_id = $1 AND id IS DISTINCT FROM $2::UUID RETURNING id', [
        playerId,
        except ?? null,
      ]),
    );
  }

  private async drop(t: Tx, rows: Array<{ id: string }>): Promise<void> {
    for (const { id } of rows) await this.notices.send(t, { ended: { session: id } });
  }
}

const seesFamily = ({ role, suspended }: PlayerSession): boolean => role === 'adult' && !suspended;

function toSession(row: Row): PlayerSession {
  return {
    id: row.id,
    playerId: row.player_id,
    familyId: row.family_id,
    role: row.role,
    suspended: row.suspended,
    createdAt: row.created_at,
    device: {
      id: row.device_id,
      platform: row.platform,
      trust: row.trust,
      ...(row.key_id ? { keyId: row.key_id } : {}),
      ...(row.public_key ? { publicKey: row.public_key } : {}),
      ...(row.counter === null ? {} : { counter: row.counter }),
    },
  };
}

/** Rows that nobody needs any more. */
export const forgetExpiredSessions = (t: Queryable, now: number): Promise<{ count: number }> =>
  t.query('DELETE FROM sessions WHERE expires_at <= $1', [now]);
