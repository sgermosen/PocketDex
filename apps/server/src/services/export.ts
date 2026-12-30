/** Everything that we know about a family, as one JSON text that people and programs can read. */
import type { DevicePlatform, DeviceTrust, MemberRole, PauseReason, PlayerState } from '@game/core';
import type { Queryable } from '../db/index.ts';
import { refuse } from '../http/errors.ts';
import type { Accounts } from './accounts.ts';
import type { Base } from './base.ts';
import type { Families } from './families.ts';
import type { Guard } from './guard.ts';
import type { PlayerSession, Sessions } from './sessions.ts';

/** For a grown-up who is paused and not the only one. */
const ONLY_YOU =
  'This account is paused, so this file has only your own part. Another grown-up of the family can export what belongs to the children. Write to us if you need more.';

/** Another area adds what it stores about a player: `farewell` deletes it, `export` has to show it. */
export type Exporter = (db: Queryable, playerId: string) => Promise<unknown>;

/** How times look in the file. */
export const iso = (at: number | null): string | null => (at === null ? null : new Date(at).toISOString());

/**
 * Has somebody of this family been paused because a letter could put somebody in danger? The line in the log says so, for as
 * long as it is kept (pauses.ts): also when that player has left the family since.
 */
export async function dangerIn(db: Queryable, playerId: string): Promise<boolean> {
  const rows = await db.query(
    `SELECT 1 FROM players p JOIN audit a ON a.detail ->> 'family' = p.family_id::TEXT
     WHERE p.id = $1 AND a.detail ->> 'why' = 'danger' LIMIT 1`,
    [playerId],
  );
  return rows.length > 0;
}

export class Export {
  /** Name in the file -> reader. */
  readonly exporters = new Map<string, Exporter>();
  private readonly base: Base;
  private readonly accounts: Accounts;
  private readonly families: Families;
  private readonly sessions: Sessions;

  constructor(base: Base, accounts: Accounts, families: Families, sessions: Sessions) {
    this.base = base;
    this.accounts = accounts;
    this.families = families;
    this.sessions = sessions;
  }

  /**
   * The own data and that of the children. Another grown-up appears only with what the family sees anyway. A grown-up who
   * is paused gets only the own part as long as another one can export the children: the file tells the exact time of
   * the last move of each child, and whoever is paused may have got in by force. A single parent keeps the whole file.
   */
  async run(session: PlayerSession): Promise<Record<string, unknown>> {
    const { db, clock } = this.base;
    const account = await this.accounts.account(db, session.playerId);
    const info = await this.families.info(db, session.familyId);
    const hasAll = !session.suspended || !(await this.families.hasOtherGrownUp(db, session));
    const [dates] = await db.query<{ verified_at: number | null; verify_sent_at: number | null; terms_at: number }>(
      'SELECT verified_at, verify_sent_at, terms_at FROM accounts WHERE player_id = $1',
      [session.playerId],
    );
    const [family] = await db.query<{
      created_at: number;
      last_day: string;
      purchases: boolean;
      cap_cents: number;
      next_cap_cents: number | null;
      next_cap_at: number | null;
    }>('SELECT created_at, last_day, purchases, cap_cents, next_cap_cents, next_cap_at FROM families WHERE id = $1', [
      session.familyId,
    ]);
    // erased while we are reading
    if (!dates || !family) throw refuse('notFound');
    const orders = await db.query<
      Record<string, unknown> & {
        created_at: number;
        paid_at: number | null;
        granted_at: number | null;
        refunded_at: number | null;
      }
    >(
      `SELECT id, player_id, ordered_by, offer_id, price_cents, provider, status, transaction_id, note,
              created_at, paid_at, granted_at, refunded_at
       FROM orders WHERE family_id = $1 AND ($2 OR player_id = $3 OR ordered_by = $3) ORDER BY created_at`,
      [session.familyId, hasAll, session.playerId],
    );
    const members = await db.query<{ id: string; role: MemberRole }>(
      'SELECT id, role FROM players WHERE family_id = $1 AND (id = $2 OR (role = $3 AND $4)) ORDER BY created_at, id',
      [session.familyId, session.playerId, 'kid', hasAll],
    );
    return {
      about:
        'Everything that is stored about this family, except passwords and keys, which nobody can read, and technical numbers that disappear after some days. There are no names of children, no birthdays, no addresses and no places, because the game never collects them. We leave out what would tell something about another family or could put somebody in danger.',
      ...(hasAll ? {} : { onlyYou: ONLY_YOU }),
      exportedAt: iso(clock.now()),
      account: {
        email: account.email,
        emailVerified: account.verified,
        emailVerifiedAt: iso(dates.verified_at),
        confirmationSentAt: iso(dates.verify_sent_at),
        termsAcceptedAt: iso(dates.terms_at),
        createdAt: iso(account.createdAt),
        locale: account.locale,
        deleteAfter: iso(account.deleteAfter),
      },
      family: {
        ...info,
        ...(hasAll
          ? {}
          : { members: info.members.map(({ playerId, role, nickname }) => ({ playerId, role, nickname })) }),
        createdAt: iso(family.created_at),
        ...(hasAll ? { lastDay: family.last_day } : {}),
        purchases: family.purchases ? 'on' : 'off',
        monthlyCapCents: family.cap_cents,
        nextMonthlyCapCents: family.next_cap_cents,
        nextMonthlyCapFrom: iso(family.next_cap_at),
      },
      devices: (await this.sessions.list(session, hasAll)).map((d) => ({ ...d, createdAt: iso(d.createdAt) })),
      orders: orders.map(({ created_at, paid_at, granted_at, refunded_at, ...o }) => ({
        ...o,
        created_at: iso(created_at),
        paid_at: iso(paid_at),
        granted_at: iso(granted_at),
        refunded_at: iso(refunded_at),
      })),
      players: await Promise.all(members.map((m) => this.player(db, m.id))),
    };
  }

  private async player(db: Queryable, id: string): Promise<Record<string, unknown>> {
    const [row] = await db.query<{
      role: MemberRole;
      friend_code: string;
      created_at: number;
      last_day: string | null;
      imported_at: number | null;
      suspended: boolean;
      paused_at: number | null;
      paused_why: PauseReason | null;
      state: PlayerState;
      guard: Guard;
    }>(
      'SELECT role, friend_code, created_at, last_day, imported_at, suspended, paused_at, paused_why, state, guard FROM players WHERE id = $1',
      [id],
    );
    if (!row) throw refuse('notFound');
    const consents = await db.query<{ version: string; given_by: string | null; at: number; told_at: number | null }>(
      'SELECT version, given_by, at, told_at FROM consents WHERE player_id = $1 ORDER BY at',
      [id],
    );
    const phones = await db.query<{
      id: string;
      platform: DevicePlatform;
      trust: DeviceTrust;
      failures: number;
      created_at: number;
      last_day: string;
    }>(
      `SELECT d.id, d.platform, d.trust, d.failures, d.created_at, d.last_day
       FROM devices d JOIN sessions s ON s.device_id = d.id WHERE s.player_id = $1 ORDER BY d.created_at`,
      [id],
    );
    const days = await db.query(
      `SELECT day, meters, active_ms, purified, talks, outings, trades, species
       FROM player_days WHERE player_id = $1 ORDER BY day`,
      [id],
    );
    const ledger = await db.query<{ at: number; currency: string; delta: number; reason: string }>(
      'SELECT at, currency, delta, reason FROM ledger WHERE player_id = $1 ORDER BY id',
      [id],
    );
    const signals = await db.query<{ at: number; rule: string; detail: string }>(
      'SELECT at, rule, detail FROM signals WHERE player_id = $1 ORDER BY id',
      [id],
    );
    const more: Record<string, unknown> = {};
    for (const [name, read] of this.exporters) more[name] = await read(db, id);
    const { role, friend_code, created_at, last_day, imported_at, suspended, paused_at, paused_why, state, guard } =
      row;
    return {
      playerId: id,
      role,
      friendCode: friend_code,
      createdAt: iso(created_at),
      lastDay: last_day,
      importedAt: iso(imported_at),
      suspended,
      ...(suspended ? { pausedAt: iso(paused_at), pausedWhy: paused_why === 'danger' ? null : paused_why } : {}),
      clock: { minutesFromUtc: guard.tz, lastMoveAt: iso(guard.at) },
      consents: consents.map((c) => ({
        version: c.version,
        givenBy: c.given_by,
        at: iso(c.at),
        secondLetterAt: iso(c.told_at),
      })),
      phones: phones.map((d) => ({
        number: d.id,
        platform: d.platform,
        trust: d.trust,
        failedProofs: d.failures,
        createdAt: iso(d.created_at),
        lastDay: d.last_day,
      })),
      state,
      days,
      ledger: ledger.map((l) => ({ ...l, at: iso(l.at) })),
      checks: signals.map((s) => ({ ...s, at: iso(s.at) })),
      ...more,
    };
  }
}
