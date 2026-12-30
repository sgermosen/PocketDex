/**
 * Commands that the server has not confirmed yet. Neighbouring walks and ticks become one command, as long as that
 * makes no difference to anybody: an afternoon outside would otherwise be thousands of them.
 */
import type { Command, GameContent, PlayerState, QueuedCommand, RealmId } from '@game/core';
import { claimsIn, execute, MINUTE } from '@game/core';
import type { Ahead } from '../../services/shared/clock.ts';
import { LONGEST_TICK, NOBODY_KNOWS, putRight, timeOf } from './put-right.ts';
import { samePlayer } from './same.ts';

export interface Entry extends QueuedCommand {
  /** Has been part of a request: the server may already know it, so it must stay as it is. */
  sent?: boolean;
}

type Walk = Extract<Command, { type: 'walk' }>;
type Tick = Extract<Command, { type: 'tick' }>;

const LONGEST_WALK = 10 * MINUTE;
/** One command that means both, or null. */
export function joined(first: Command, second: Command): Walk | Tick | null {
  if (first.type === 'walk' && second.type === 'walk') {
    if (first.mode !== second.mode || first.ring !== second.ring || first.ms + second.ms > LONGEST_WALK) return null;
    // rounded, or the sum would carry a tail of digits that nobody has walked
    const meters = Math.round((first.meters + second.meters) * 1000) / 1000;
    return { ...second, meters, ms: first.ms + second.ms };
  }
  if (first.type === 'tick' && second.type === 'tick') {
    const activeMs = first.activeMs + second.activeMs;
    return activeMs <= LONGEST_TICK ? { type: 'tick', activeMs } : null;
  }
  return null;
}

/** Metres towards the next Light depend on how a walk is cut while the lantern is full. Nobody can see that. */
const alike = (a: PlayerState, b: PlayerState): boolean =>
  a.light.current === b.light.current && samePlayer({ ...a, light: b.light }, b);

/** Steps count for the globe where they were made, and whoever was met there lives nowhere else. */
const belongsToTheGlobe = ({ cmd }: QueuedCommand): boolean => cmd.type === 'walk' || cmd.type === 'purify.start';

const shown = ({ shownAt }: QueuedCommand) => (shownAt === undefined ? {} : { shownAt });
const plain = (e: QueuedCommand): QueuedCommand => ({ id: e.id, at: e.at, tz: e.tz, cmd: e.cmd, ...shown(e) });

export class CommandQueue {
  private entries: Entry[];
  /** The player before the last entry, needed to run it again together with the next one. */
  private beforeLast: PlayerState | null = null;
  /** Whoever was met on the map is forgotten when their half hour is over, or when a clock that jumps only says so. */
  private forgotten: PlayerState['claims'] = {};

  /** after: the last thing that the server has heard of, or may have, happened then. */
  constructor(
    entries: readonly QueuedCommand[] = [],
    public after = 0,
  ) {
    this.entries = entries.map(plain);
  }

  get length(): number {
    return this.entries.length;
  }
  get last(): Entry | undefined {
    return this.entries.at(-1);
  }

  /** The time of the first one that is waiting. */
  get since(): number | undefined {
    return this.entries[0]?.at;
  }

  /** So late it is at least after all of this. */
  get soonest(): number {
    return this.entries.reduce((time, entry) => (entry.at <= this.after ? time : time + timeOf(entry)), this.after);
  }

  /** Whom the family has met on the map, as far as a clock that jumps may have made the phone forget it. */
  get claims(): PlayerState['claims'] {
    return { ...this.forgotten, ...Object.fromEntries(this.entries.flatMap(({ cmd }) => claimsIn(cmd))) };
  }

  /** Exactly what the server gets, in the order in which it happened. */
  plain(): QueuedCommand[] {
    return this.entries.map(plain);
  }

  /**
   * Adds a command that has just led from `before` to `after`. Returns the player to go on with: after joining two
   * commands this is the result of the joined one, so that phone and server calculate the same to the last digit.
   */
  add(entry: QueuedCommand, before: PlayerState, after: PlayerState, content: GameContent): PlayerState {
    const { last, beforeLast } = this;
    if (!last) this.after = before.updatedAt;
    if (before.claims !== after.claims)
      for (const [key, until] of Object.entries(before.claims))
        if (after.claims[key] === undefined) this.forgotten[key] = until;
    const cmd =
      last && !last.sent && beforeLast && last.tz === entry.tz && last.shownAt === undefined
        ? joined(last.cmd, entry.cmd)
        : null;
    if (last && beforeLast && cmd) {
      const result = execute(beforeLast, cmd, { now: entry.at, tz: entry.tz, content });
      if (result.ok && alike(result.state, after)) {
        last.cmd = cmd;
        last.at = entry.at;
        return result.state;
      }
    }
    this.entries.push({ ...entry });
    this.beforeLast = before;
    return after;
  }

  /**
   * The clock of this phone was ahead and has been corrected: nothing that is waiting can have happened later than now,
   * and the server refuses what comes from the future. How: see put-right.ts. Returns whether anything was changed.
   */
  noLaterThan(now: number, aheadBy: Ahead = NOBODY_KNOWS): boolean {
    // a time that has not come yet is no time to hold on to
    const heard = this.after <= now ? this.after : 0;
    // what has been sent may have arrived, and then the server has written down its time
    const fixed = this.entries.findLastIndex((entry) => entry.at <= heard) + 1;
    return putRight(this.entries.slice(fixed), heard, now, aheadBy);
  }

  /**
   * All of this was played on the globe `here`, while another phone of the same player has travelled to a different one. So the server comes
   * back first, or it would look for our friends in the wrong place. Whoever has travelled on this phone has said so already.
   */
  startOn(here: RealmId, { realm, encounter }: Pick<PlayerState, 'realm' | 'encounter'>, id: () => string): void {
    const [first] = this.entries;
    if (!first || realm === here || !this.entries.some(belongsToTheGlobe)) return;
    if (this.entries.some(({ cmd }) => cmd.type === 'realm.select')) return;
    const before = (cmd: Command): Entry => ({ id: id(), at: first.at, tz: first.tz, cmd });
    // nobody can travel in the middle of a meeting, and this one belongs to the other phone
    if (encounter)
      this.entries.unshift(before({ type: 'purify.leave' }), before({ type: 'realm.select', realm: here }));
    else this.entries.unshift(before({ type: 'realm.select', realm: here }));
  }

  /** The next commands for the server. From now on they stay as they are. */
  take(max: number): QueuedCommand[] {
    const batch = this.entries.slice(0, max);
    for (const entry of batch) {
      entry.sent = true;
      this.after = Math.max(this.after, entry.at);
    }
    return batch.map(plain);
  }

  /** The server has answered these, whatever the answer was. */
  settle(ids: Iterable<string>): void {
    const done = new Set(ids);
    this.after = this.entries.reduce((time, e) => (done.has(e.id) ? Math.max(time, e.at) : time), this.after);
    this.entries = this.entries.filter((e) => !done.has(e.id));
    if (this.entries.length) return;
    this.beforeLast = null;
    this.forgotten = {};
  }

  /**
   * Runs everything that is still waiting on another player state: the server has sent its own version. What is not
   * possible there any more disappears, because the server would refuse it as well. who: what the server knows about
   * this session, a grown-up (parent) with a confirmed address.
   */
  replay(state: PlayerState, content: GameContent, who: { parent: boolean; confirmed: boolean }): PlayerState {
    let player = state;
    this.beforeLast = null;
    this.entries = this.entries.filter((e) => {
      const result = execute(player, e.cmd, { now: e.at, tz: e.tz, content, ...shown(e), ...who });
      if (!result.ok) return false;
      this.beforeLast = player;
      player = result.state;
      return true;
    });
    return player;
  }

  clear(): void {
    this.entries = [];
    this.beforeLast = null;
    this.forgotten = {};
  }
}
