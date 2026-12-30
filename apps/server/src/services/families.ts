/** The family: members, children's places, pairing codes, and the settings that belong to all of them. */
import type {
  AgeBand,
  AvatarLook,
  ChangeKidRequest,
  CreateKidRequest,
  FamilyInfo,
  FamilyReport,
  MemberInfo,
  MemberRole,
  PairCode,
  ReportDay,
  SafetySettings,
} from '@game/core';
import { BALANCE, DAY, dayKey, FAMILY_CHAIRS, isNickname, MINUTE } from '@game/core';
import type { Queryable, Tx } from '../db/index.ts';
import { parentOnly, refuse } from '../http/errors.ts';
import { addDays } from '../lib/clock.ts';
import { newCode } from '../lib/codes.ts';
import { newId } from '../lib/ids.ts';
import type { Base } from './base.ts';
import type { FamilyNews } from './family-news.ts';
import type { Notices } from './notices.ts';
import type { PlayerRow, Players } from './players.ts';
import type { PlayerSession } from './sessions.ts';

const CODE_MS = 10 * MINUTE;
const RAISE_MS = DAY;

/** Settings that decide about real money. They are the same for the whole family. */
export interface FamilyMoney {
  purchases: 'on' | 'off';
  monthlyCapCents: number;
}
export interface FamilyRow extends FamilyMoney {
  id: string;
  /** A higher cap that waits for its 24 hours. */
  raise: { cents: number; at: number } | null;
}

interface Member {
  playerId: string;
  familyId: string;
}

/** For sessions.ts as well, which the family itself needs. */
export async function isVerified({ config }: Base, db: Queryable, playerId: string): Promise<boolean> {
  const [row] = await db.query<{ verified: boolean }>(
    'SELECT verified_at IS NOT NULL AS verified FROM accounts WHERE player_id = $1',
    [playerId],
  );
  return !!row && (row.verified || config.emailVerification === 'optional');
}

const nameContext = (familyId: string): string => `family:${familyId}`;

export class Families {
  private readonly base: Base;
  private readonly players: Players;
  private readonly familyNews: FamilyNews;
  private readonly notices: Notices;

  constructor(base: Base, players: Players, familyNews: FamilyNews, notices: Notices) {
    this.base = base;
    this.players = players;
    this.familyNews = familyNews;
    this.notices = notices;
  }

  // ---------------------------------------------------------------- the family itself

  async create(t: Tx, name: string): Promise<string> {
    const id = newId();
    const now = this.base.clock.now();
    await t.query('INSERT INTO families (id, name_enc, created_at, last_day, cap_cents) VALUES ($1, $2, $3, $4, $5)', [
      id,
      this.base.vault.seal(name, nameContext(id)),
      now,
      dayKey({ now, tz: 0 }),
      BALANCE.limits.monthlyCapCents,
    ]);
    return id;
  }

  /** Locks the family. Everything that counts members or money starts with this. */
  lock(t: Tx, id: string): Promise<FamilyRow> {
    return this.load(t, id, 'FOR UPDATE');
  }

  /** Without a lock, only for showing it. */
  read(db: Queryable, id: string): Promise<FamilyRow> {
    return this.load(db, id, '');
  }

  private async load(db: Queryable, id: string, lock: 'FOR UPDATE' | ''): Promise<FamilyRow> {
    const family = await this.find(db, id, lock);
    if (!family) throw refuse('notFound');
    return family;
  }

  private async find(db: Queryable, id: string, lock: 'FOR UPDATE' | ''): Promise<FamilyRow | null> {
    const [row] = await db.query<{
      purchases: boolean;
      cap_cents: number;
      next_cap_cents: number | null;
      next_cap_at: number | null;
    }>(`SELECT purchases, cap_cents, next_cap_cents, next_cap_at FROM families WHERE id = $1 ${lock}`, [id]);
    if (!row) return null;
    const raise =
      row.next_cap_cents !== null && row.next_cap_at !== null
        ? { cents: row.next_cap_cents, at: row.next_cap_at }
        : null;
    const due = raise !== null && raise.at <= this.base.clock.now();
    return {
      id,
      purchases: row.purchases ? 'on' : 'off',
      monthlyCapCents: due ? raise.cents : row.cap_cents,
      raise: due ? null : raise,
    };
  }

  async info(db: Queryable, familyId: string, reader: MemberRole = 'kid'): Promise<FamilyInfo> {
    const [family] = await db.query<{ name_enc: string }>('SELECT name_enc FROM families WHERE id = $1', [familyId]);
    if (!family) throw refuse('notFound');
    return {
      id: familyId,
      name: this.base.vault.open(family.name_enc, nameContext(familyId)),
      members: await this.members(db, familyId, reader),
    };
  }

  /**
   * Who is paused, and when somebody was here last, is for grown-ups: whoever forgets to say who reads it gets the answer for
   * a child.
   */
  async members(db: Queryable, familyId: string, reader: MemberRole = 'kid'): Promise<MemberInfo[]> {
    const rows = await db.query<{
      id: string;
      role: MemberRole;
      nickname: string;
      age_band: AgeBand;
      avatar: AvatarLook;
      level: number;
      last_day: string | null;
      suspended: boolean;
    }>(
      `SELECT id, role, nickname, age_band, avatar, level, last_day, suspended
       FROM players WHERE family_id = $1 ORDER BY role, created_at, id`,
      [familyId],
    );
    return rows.map((r) => ({
      playerId: r.id,
      role: r.role,
      nickname: r.nickname,
      ageBand: r.age_band,
      avatar: r.avatar,
      level: r.level,
      ...(r.last_day && reader === 'adult' ? { lastDay: r.last_day } : {}),
      ...(r.suspended && reader === 'adult' ? { suspended: true } : {}),
    }));
  }

  async rename(session: PlayerSession, name: string): Promise<FamilyInfo> {
    return this.base.db.tx(async (t) => {
      await this.hold(t, session.familyId);
      await this.needAwake(t, session.playerId);
      await t.query('UPDATE families SET name_enc = $2 WHERE id = $1', [
        session.familyId,
        this.base.vault.seal(name, nameContext(session.familyId)),
      ]);
      await this.notices.send(t, { topic: 'family', family: session.familyId });
      return this.info(t, session.familyId, session.role);
    });
  }

  // ---------------------------------------------------------------- members and codes

  /**
   * The family before its accounts, its players and its codes: whoever goes the other way round waits in a circle with a
   * pause or a deletion. No stronger than this, because the seeds of a new day need the row while they hold a player
   * (seeds.ts).
   */
  async hold(t: Tx, familyId: string): Promise<void> {
    await t.query('SELECT 1 FROM families WHERE id = $1 FOR NO KEY UPDATE', [familyId]);
  }

  /** The same for the family of this player. */
  async holdOf(t: Tx, playerId: string): Promise<void> {
    await t.query('SELECT 1 FROM families WHERE id = (SELECT family_id FROM players WHERE id = $1) FOR NO KEY UPDATE', [
      playerId,
    ]);
  }

  /**
   * For a grown-up who is paused: does somebody else decide about the children meanwhile? That is another grown-up who is
   * not paused and has confirmed the address, because without that nothing about a child can be done. After a pause because
   * somebody could be in danger it is always our support, also when nobody else is left: whoever wants to get away from
   * this grown-up leaves the family, and that must not hand over the children. It does not matter who of the family has
   * this reason: one of them may have been paused for something else before. And when a stranger got in, he may have come
   * with an own mailbox: as long as there are two grown-ups, neither decides, although both are paused.
   */
  async hasOtherGrownUp(db: Queryable, { playerId, familyId }: Member): Promise<boolean> {
    const rows = await db.query(
      `WITH reasons AS (SELECT paused_why AS why FROM players WHERE family_id = $1 AND suspended)
       SELECT 1 FROM reasons WHERE why = 'danger'
       UNION ALL
       SELECT 1 FROM players o JOIN accounts a ON a.player_id = o.id
       WHERE o.family_id = $1 AND o.id <> $2 AND (a.verified_at IS NOT NULL OR $3)
         AND (NOT o.suspended OR EXISTS (SELECT 1 FROM reasons WHERE why = 'takenOver')) LIMIT 1`,
      [familyId, playerId, this.base.config.emailVerification === 'optional'],
    );
    return rows.length > 0;
  }

  /** Before a child goes, whichever way this grown-up came in: a pause must not have a back door in the mailbox. */
  async needSay(db: Queryable, member: Member): Promise<void> {
    const [paused] = await db.query('SELECT 1 FROM players WHERE id = $1 AND suspended', [member.playerId]);
    if (paused && (await this.hasOtherGrownUp(db, member))) throw refuse('suspended');
  }

  /** Has this grown-up confirmed the address? A child has no address. */
  isVerified(db: Queryable, playerId: string): Promise<boolean> {
    return isVerified(this.base, db, playerId);
  }

  /** Everything that belongs to others of the family, purchases and the live map need a grown-up whose address was confirmed. */
  async needVerified(db: Queryable, playerId: string): Promise<void> {
    if (!(await this.isVerified(db, playerId))) throw refuse('emailUnverified');
  }

  /**
   * Behind the lock of the family. The session is as old as the request, and a pause of this very moment was quicker: it
   * has deleted all codes and counted who is there, so nothing that this grown-up decides may come after it.
   */
  private async needAwake(t: Tx, playerId: string): Promise<void> {
    const [row] = await t.query<{ suspended: boolean }>('SELECT suspended FROM players WHERE id = $1', [playerId]);
    if (!row) throw refuse('session');
    if (row.suspended) throw refuse('suspended');
  }

  /** Throws when there is no free place for another member with this role. */
  async needRoom(t: Tx, familyId: string, role: MemberRole): Promise<void> {
    const [row] = await t.query<{ n: number }>('SELECT count(*) AS n FROM players WHERE family_id = $1 AND role = $2', [
      familyId,
      role,
    ]);
    if (row!.n >= FAMILY_CHAIRS[role]) throw refuse('familyFull');
  }

  async addKid(session: PlayerSession, kid: CreateKidRequest): Promise<MemberInfo> {
    if (!isNickname(kid.nickname)) throw refuse('invalid', 'nickname: choose one of the offered names');
    return this.base.db.tx(async (t) => {
      const family = await this.lock(t, session.familyId);
      await this.needAwake(t, session.playerId);
      await this.needVerified(t, session.playerId);
      await this.needRoom(t, session.familyId, 'kid');
      const [parent] = await t.query<{ locale: string }>(
        "SELECT state -> 'profile' ->> 'locale' AS locale FROM players WHERE id = $1",
        [session.playerId],
      );
      const { nickname, ageBand, avatar, consentVersion } = kid;
      const row = await this.players.create(t, {
        familyId: session.familyId,
        role: 'kid',
        profile: { nickname, ageBand, avatar, locale: parent!.locale },
      });
      this.mirrorMoney(row, family);
      await this.players.save(t, row);
      await t.query('INSERT INTO consents (player_id, version, given_by, at) VALUES ($1, $2, $3, $4)', [
        row.id,
        consentVersion,
        session.playerId,
        this.base.clock.now(),
      ]);
      await this.notices.send(t, { topic: 'family', family: session.familyId });
      t.afterCommit(() => this.familyNews.look(session.familyId));
      return { playerId: row.id, role: 'kid', nickname, ageBand, avatar, level: row.state.level };
    });
  }

  /** A grown-up corrects the name, the figure or the age group. The rules of the new age follow, and nothing gets looser by itself. */
  async changeKid(session: PlayerSession, kidId: string, patch: ChangeKidRequest): Promise<MemberInfo> {
    return this.base.db.tx(async (t) => {
      await this.lock(t, session.familyId);
      const rows = await this.players.lockFamily(t, session.familyId);
      const kid = rows.find((r) => r.id === kidId);
      await this.needAwake(t, session.playerId);
      if (!kid) throw refuse('notFound');
      if (kid.role !== 'kid') throw refuse('invalid', 'Grown-ups change their own profile');
      await this.needVerified(t, session.playerId);
      this.players.give(kid, { type: 'profile.update', patch });
      await this.players.save(t, kid, { tell: true });
      await this.notices.send(t, { topic: 'family', family: session.familyId });
      const members = await this.members(t, session.familyId, session.role);
      return members.find((m) => m.playerId === kidId)!;
    });
  }

  /** Code that a child's phone types to become this child. Replaces an earlier code. */
  async pairCode(session: PlayerSession, kidId: string): Promise<PairCode> {
    return this.base.db.tx(async (t) => {
      await this.lock(t, session.familyId);
      await this.needAwake(t, session.playerId);
      await this.needVerified(t, session.playerId);
      const [kid] = await t.query<{ role: MemberRole }>('SELECT role FROM players WHERE id = $1 AND family_id = $2', [
        kidId,
        session.familyId,
      ]);
      if (!kid) throw refuse('notFound');
      if (kid.role !== 'kid') throw refuse('invalid', 'Grown-ups log in with their own address');
      await t.query('DELETE FROM pair_codes WHERE player_id = $1', [kidId]);
      return this.newCode(t, 'kid', session.familyId, kidId);
    });
  }

  /** Code for the registration of a second grown-up. Replaces an earlier one. */
  async invite(session: PlayerSession): Promise<PairCode> {
    return this.base.db.tx(async (t) => {
      await this.lock(t, session.familyId);
      await this.needAwake(t, session.playerId);
      await this.needVerified(t, session.playerId);
      await this.needRoom(t, session.familyId, 'adult');
      await t.query("DELETE FROM pair_codes WHERE family_id = $1 AND kind = 'adult'", [session.familyId]);
      return this.newCode(t, 'adult', session.familyId, null);
    });
  }

  private async newCode(t: Tx, kind: 'kid' | 'adult', familyId: string, playerId: string | null): Promise<PairCode> {
    const code = newCode();
    const expiresAt = this.base.clock.now() + CODE_MS;
    await t.query(
      'INSERT INTO pair_codes (code_hash, kind, family_id, player_id, expires_at) VALUES ($1, $2, $3, $4, $5)',
      [this.base.lookup.hash('pair', code), kind, familyId, playerId, expiresAt],
    );
    return { code, expiresAt };
  }

  // ---------------------------------------------------------------- safety settings

  async safety(session: PlayerSession, playerId: string): Promise<SafetySettings> {
    if (session.role !== 'adult' && playerId !== session.playerId) throw parentOnly();
    const [row] = await this.base.db.query<{ safety: SafetySettings }>(
      "SELECT state -> 'safety' AS safety FROM players WHERE id = $1 AND family_id = $2",
      [playerId, session.familyId],
    );
    if (!row) throw refuse('notFound');
    // the job writes a raise into the players a few minutes later, the family knows it from the first second
    const { purchases, monthlyCapCents } = await this.read(this.base.db, session.familyId);
    return { ...row.safety, purchases, monthlyCapCents };
  }

  /**
   * purchases and monthlyCapCents apply to everybody in the family. Less money counts at once, more after 24 hours,
   * so nobody can do it in the heat of the moment. The reply shows what is valid now.
   */
  async changeSafety(
    session: PlayerSession,
    playerId: string,
    patch: Partial<SafetySettings>,
  ): Promise<SafetySettings> {
    return this.base.db.tx(async (t) => {
      const family = await this.lock(t, session.familyId);
      await this.needAwake(t, session.playerId);
      const { purchases, monthlyCapCents, ...own } = patch;
      // the money belongs to everybody here: less of it is always fine, more is nothing for somebody whom nobody knows yet
      const opensMoney = purchases === 'on' && family.purchases === 'off';
      if (opensMoney || (monthlyCapCents ?? 0) > family.monthlyCapCents) await this.needVerified(t, session.playerId);
      if (purchases) family.purchases = purchases;
      if (monthlyCapCents !== undefined) {
        const cents = Math.min(BALANCE.limits.monthlyCeilingCents, Math.max(0, Math.round(monthlyCapCents)));
        family.raise = cents > family.monthlyCapCents ? { cents, at: this.base.clock.now() + RAISE_MS } : null;
        family.monthlyCapCents = Math.min(cents, family.monthlyCapCents);
      }
      await this.saveMoney(t, family);
      const rows = await this.players.lockFamily(t, session.familyId);
      const target = rows.find((r) => r.id === playerId);
      if (!target) throw refuse('notFound');
      const opensMap = own.modes?.gps && !target.state.safety.modes.gps;
      if (target.role === 'kid' || opensMap) await this.needVerified(t, session.playerId);
      if (Object.keys(own).length) this.players.give(target, { type: 'safety.update', patch: own });
      await this.saveMirrored(t, rows, family);
      return target.state.safety;
    });
  }

  /** Job: raises whose 24 hours are over. The limit itself already counts from the first second, see lock(). */
  async applyDueRaises(): Promise<string> {
    const { db, clock } = this.base;
    const due = await db.query<{ id: string }>('SELECT id FROM families WHERE next_cap_at <= $1 LIMIT 500', [
      clock.now(),
    ]);
    let raised = 0;
    for (const { id } of due) {
      await db.tx(async (t) => {
        const family = await this.find(t, id, 'FOR UPDATE');
        // it was deleted while the others had their turn
        if (!family) return;
        await this.saveMoney(t, family);
        await this.saveMirrored(t, await this.players.lockFamily(t, id), family);
        raised++;
      });
    }
    return `${raised} limits raised`;
  }

  private async saveMoney(t: Tx, f: FamilyRow): Promise<void> {
    await t.query(
      'UPDATE families SET purchases = $2, cap_cents = $3, next_cap_cents = $4, next_cap_at = $5 WHERE id = $1',
      [f.id, f.purchases === 'on', f.monthlyCapCents, f.raise?.cents ?? null, f.raise?.at ?? null],
    );
  }

  /** The phones show the settings from the state of each player. The table of the family is what counts. */
  mirrorMoney(row: PlayerRow, { purchases, monthlyCapCents }: FamilyMoney): void {
    const s = row.state.safety;
    if (s.purchases !== purchases || s.monthlyCapCents !== monthlyCapCents)
      this.players.give(row, { type: 'safety.update', patch: { purchases, monthlyCapCents } });
  }

  private async saveMirrored(t: Tx, rows: PlayerRow[], family: FamilyRow): Promise<void> {
    for (const row of rows) {
      this.mirrorMoney(row, family);
      if (!row.changed) continue;
      await this.players.save(t, row, { tell: true });
      await this.notices.send(t, { topic: 'safety', players: [row.id] });
    }
  }

  // ---------------------------------------------------------------- report

  /** What everybody did on the last days, today included. Only sums, no times and no places. */
  async report(session: PlayerSession, days: number): Promise<FamilyReport> {
    const { db, clock } = this.base;
    const [own] = await db.query<{ tz: number }>("SELECT (guard ->> 'tz')::INTEGER AS tz FROM players WHERE id = $1", [
      session.playerId,
    ]);
    const today = dayKey({ now: clock.now(), tz: own?.tz ?? 0 });
    const keys = Array.from({ length: days }, (_, i) => addDays(today, i + 1 - days));
    const rows = await db.query<{
      player_id: string;
      day: string;
      meters: number;
      active_ms: number;
      purified: number;
      talks: number;
    }>(
      `SELECT d.player_id, d.day, d.meters, d.active_ms, d.purified, d.talks
       FROM player_days d JOIN players p ON p.id = d.player_id WHERE p.family_id = $1 AND d.day >= $2`,
      [session.familyId, keys[0]],
    );
    const found = new Map(
      rows.map((r): [string, ReportDay] => [
        `${r.player_id} ${r.day}`,
        {
          dayKey: r.day,
          meters: r.meters,
          minutes: Math.round(r.active_ms / MINUTE),
          purified: r.purified,
          talks: r.talks,
        },
      ]),
    );
    const members = await this.members(db, session.familyId);
    return {
      days,
      members: members.map(({ playerId, nickname, role }) => ({
        playerId,
        nickname,
        role,
        days: keys.map(
          (key) => found.get(`${playerId} ${key}`) ?? { dayKey: key, meters: 0, minutes: 0, purified: 0, talks: 0 },
        ),
      })),
    };
  }
}
