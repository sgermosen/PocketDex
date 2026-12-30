/**
 * Players in the database. The only place that writes a PlayerState, always in one transaction together with the
 * revision, the ledger and the numbers of the day:
 *
 *   await db.tx(async (t) => {
 *     const rows = await players.lock(t, [a, b]);          // always in the same order, so nobody waits in a circle
 *     players.give(rows.get(a)!, { type: 'sys.grant', grants, reason: 'gift' });   // throws when the rules say no
 *     await players.save(t, rows.get(a)!, { tell: true });
 *   });
 *
 * Lock a family row (families.lock) before players, never after them.
 */
import type {
  Command,
  GameContent,
  GameEvent,
  MemberInfo,
  MemberRole,
  PlayerResponse,
  PlayerState,
  Profile,
  Result,
} from '@game/core';
import { dayKey, execute, migrate, newPlayer, SCHEMA_VERSION, withoutOldTimes } from '@game/core';
import type { Queryable, Tx } from '../db/index.ts';
import { json } from '../db/index.ts';
import { refuse, refuseGame } from '../http/errors.ts';
import { newCode } from '../lib/codes.ts';
import { newId } from '../lib/ids.ts';
import type { Base } from './base.ts';
import { DayBook } from './day-book.ts';
import type { Guard } from './guard.ts';
import { newGuard } from './guard.ts';
import { Booking, writeLedger } from './ledger.ts';
import type { LiveStore } from './live.ts';
import type { Notices } from './notices.ts';
import { familySeeds, seedDays } from './seeds.ts';

export type SystemCommand = Extract<Command, { type: `sys.${string}` }>;

export interface PlayerRow {
  readonly id: string;
  readonly familyId: string;
  readonly role: MemberRole;
  readonly friendCode: string;
  readonly importedAt: number | null;
  readonly suspended: boolean;
  /** Live version that the phone has last heard of. */
  liveVersion: number;
  state: PlayerState;
  rev: number;
  guard: Guard;
  /** The state is not the one of the last revision any more. */
  changed: boolean;
  /** See partOf(), as it was read or saved. */
  familyPart: string;
  readonly booking: Booking;
  readonly days: DayBook;
}

interface Stored {
  id: string;
  family_id: string;
  role: MemberRole;
  friend_code: string;
  imported_at: number | null;
  suspended: boolean;
  live_version: number;
  state: PlayerState;
  rev: number;
  guard: Guard;
}
const COLUMNS = 'id, family_id, role, friend_code, imported_at, suspended, live_version, state, rev, guard';

/** What somebody did for the quest of the family. When it is another one than before, the others may have to know. */
const partOf = ({ quests: { family, familyNumber, familyWeek } }: PlayerState): string =>
  JSON.stringify([familyNumber, familyWeek, family.map((q) => [q.id, q.progress])]);

export class Players {
  private readonly base: Base;
  private readonly live: LiveStore;
  private readonly notices: Notices;
  /** Somebody did something for the quest of the family, wherever that came from. Called after the commit. */
  readonly familySteps: Array<(familyId: string) => void> = [];

  constructor(base: Base, live: LiveStore, notices: Notices) {
    this.base = base;
    this.live = live;
    this.notices = notices;
  }

  // ---------------------------------------------------------------- read

  /** Locks the rows until the transaction ends. Ids that do not exist are missing in the map. */
  async lock(t: Tx, ids: readonly string[]): Promise<Map<string, PlayerRow>> {
    const rows = await t.query<Stored>(
      `SELECT ${COLUMNS} FROM players WHERE id = ANY($1::UUID[]) ORDER BY id FOR UPDATE`,
      [ids],
    );
    return new Map(rows.map((r) => [r.id, this.open(r)]));
  }

  async lockOne(t: Tx, id: string): Promise<PlayerRow> {
    const row = (await this.lock(t, [id])).get(id);
    if (!row) throw refuse('notFound');
    return row;
  }

  async lockFamily(t: Tx, familyId: string): Promise<PlayerRow[]> {
    const rows = await t.query<Stored>(`SELECT ${COLUMNS} FROM players WHERE family_id = $1 ORDER BY id FOR UPDATE`, [
      familyId,
    ]);
    return rows.map((r) => this.open(r));
  }

  /** Without a lock, only for reading. */
  async read(db: Queryable, id: string): Promise<PlayerRow> {
    const [row] = await db.query<Stored>(`SELECT ${COLUMNS} FROM players WHERE id = $1`, [id]);
    if (!row) throw refuse('notFound');
    return this.open(row);
  }

  private open(r: Stored): PlayerRow {
    const { content } = this.live;
    // globes that were released since the last visit
    const outdated =
      r.state.schema !== SCHEMA_VERSION ||
      !content.realmById.has(r.state.realm) ||
      content.realms.some((x) => !r.state.realms[x.id]);
    const state = outdated ? migrate(r.state, content) : r.state;
    return {
      id: r.id,
      familyId: r.family_id,
      role: r.role,
      friendCode: r.friend_code,
      importedAt: r.imported_at,
      suspended: r.suspended,
      liveVersion: r.live_version,
      state,
      rev: r.rev,
      guard: r.guard,
      changed: outdated,
      familyPart: partOf(state),
      booking: new Booking(),
      days: new DayBook(),
    };
  }

  /** Reply for a phone that starts or has to begin again from the state of the server. */
  view(row: PlayerRow): PlayerResponse {
    return { rev: row.rev, state: row.state, live: this.live.config };
  }

  /** State of one player with the seeds of the days around today. */
  async load(playerId: string): Promise<PlayerResponse> {
    return this.base.db.tx(async (t) => {
      const row = await this.lockOne(t, playerId);
      await this.refreshSeeds(t, row);
      if (row.changed || row.liveVersion !== this.live.version) {
        row.liveVersion = this.live.version;
        await this.save(t, row);
      }
      return this.view(row);
    });
  }

  // ---------------------------------------------------------------- change

  async create(t: Tx, spec: { familyId: string; role: MemberRole; profile: Partial<Profile> }): Promise<PlayerRow> {
    const now = this.base.clock.now();
    const id = newId();
    const state = newPlayer(this.live.content, { id, now, profile: spec.profile });
    const booking = new Booking();
    booking.replace(
      {
        ...state,
        wallet: { buttons: 0, thread: 0 },
        pots: [],
        bag: {},
        creatures: {},
        seedBox: [],
        wardrobe: { owned: [], equipped: {} },
      },
      state,
      'opening',
    );
    const guard = newGuard(now);
    for (let tries = 1; ; tries++) {
      const friendCode = newCode();
      const { count } = await t.query(
        `INSERT INTO players (id, family_id, role, friend_code, state, guard, live_version, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (friend_code) DO NOTHING`,
        [id, spec.familyId, spec.role, friendCode, json(state), json(guard), this.live.version, now],
      );
      if (count === 1) {
        await writeLedger(t, id, now, booking.take());
        const row = {
          id,
          family_id: spec.familyId,
          role: spec.role,
          friend_code: friendCode,
          imported_at: null,
          suspended: false,
          live_version: this.live.version,
          state,
          rev: 1,
          guard,
        };
        return this.open(row);
      }
      if (tries >= 5) throw new Error('No free friend code found');
    }
  }

  /** Runs one command through the rules and keeps what happened for save(). Never throws for a rule that says no. */
  apply(
    row: PlayerRow,
    cmd: Command,
    when: {
      now?: number;
      tz?: number;
      shownAt?: number | undefined;
      parent?: boolean;
      confirmed?: boolean;
      content?: GameContent;
    } = {},
  ): Result {
    const now = when.now ?? Math.max(this.base.clock.now(), row.guard.at);
    const content = when.content ?? this.live.content;
    const result = execute(row.state, cmd, {
      now,
      tz: when.tz ?? row.guard.tz,
      content,
      ...(when.shownAt === undefined ? {} : { shownAt: when.shownAt }),
      parent: when.parent ?? false,
      confirmed: when.confirmed ?? false,
    });
    if (!result.ok) return result;
    row.booking.record(row.state, result.state, cmd, result.events);
    row.days.record(row.state, result.state, result.events);
    row.state = result.state;
    row.changed = true;
    return result;
  }

  /**
   * A command of the server itself: gift, trade, purchase, refund, and what a grown-up decides for a child. The caller knows who asks.
   * Throws when the rules say no.
   */
  give(
    row: PlayerRow,
    cmd: SystemCommand | Extract<Command, { type: 'safety.update' | 'profile.update' }>,
  ): GameEvent[] {
    const result = this.apply(row, cmd, { parent: true, confirmed: true });
    if (!result.ok) throw refuseGame(result.error, result.message);
    return result.events;
  }

  /** Changes the state only when the seed of a day is missing. */
  async refreshSeeds(t: Tx, row: PlayerRow): Promise<void> {
    const now = Math.max(this.base.clock.now(), row.guard.at);
    const days = seedDays(dayKey({ now, tz: row.guard.tz }));
    if (days.every((d) => row.state.seeds[d] !== undefined)) return;
    this.give(row, { type: 'sys.seeds', seeds: await familySeeds(t, row.familyId, days) });
  }

  /** For whoever stays away, see jobs/old-hours.ts. The next visit takes over what is here. false: there was nothing to forget. */
  async forgetOldTimes(t: Tx, id: string): Promise<boolean> {
    const row = (await this.lock(t, [id])).get(id);
    if (!row) return false;
    const state = withoutOldTimes(row.state, { now: this.base.clock.now(), tz: row.guard.tz });
    if (state === row.state) return false;
    Object.assign(row, { state, changed: true });
    await this.save(t, row);
    return true;
  }

  /** tell: another request changed this player, so its phones should ask for the new state. */
  async save(t: Tx, row: PlayerRow, { tell = false }: { tell?: boolean } = {}): Promise<void> {
    if (row.changed) row.rev++;
    await t.query(
      `UPDATE players SET guard = $2, live_version = $3${row.changed ? ', state = $4, rev = $5, last_day = GREATEST(last_day, $6::DATE)' : ''} WHERE id = $1`,
      [
        row.id,
        json(row.guard),
        row.liveVersion,
        ...(row.changed ? [json(row.state), row.rev, row.state.day.dayKey || null] : []),
      ],
    );
    if (!row.changed) return;
    row.changed = false;
    const part = partOf(row.state);
    if (part !== row.familyPart)
      t.afterCommit(() => {
        for (const tell of this.familySteps) tell(row.familyId);
      });
    row.familyPart = part;
    await writeLedger(t, row.id, this.base.clock.now(), row.booking.take());
    await row.days.write(t, row.id);
    if (tell) await this.notices.send(t, { topic: 'state', players: [row.id] });
  }
}

/** Short description for lists. */
export const memberInfo = (r: {
  id: string;
  role: MemberRole;
  state: PlayerState;
  lastDay: string | null;
}): MemberInfo => ({
  playerId: r.id,
  role: r.role,
  nickname: r.state.profile.nickname,
  ageBand: r.state.profile.ageBand,
  avatar: r.state.profile.avatar,
  level: r.state.level,
  ...(r.lastDay ? { lastDay: r.lastDay } : {}),
});
