/**
 * Commands that the server has not confirmed yet. Neighbouring walks and ticks become one command, as long as that
 * makes no difference to anybody: an afternoon outside would otherwise be thousands of them.
 */
import type { Command, GameContent, PlayerState, QueuedCommand } from '@game/core';
import { claimOf, DAY, execute, HOUR, MINUTE } from '@game/core';
import type { Ahead } from '../../services/shared/clock.ts';
import { samePlayer } from './same.ts';

export interface Entry extends QueuedCommand {
  /** Has been part of a request: the server may already know it, so it must stay as it is. */
  sent?: boolean;
}

type Walk = Extract<Command, { type: 'walk' }>;
type Tick = Extract<Command, { type: 'tick' }>;

/** The rules never count more than this per tick, so longer ones would lose time. */
const LONGEST_TICK = 2 * MINUTE;
const LONGEST_WALK = 10 * MINUTE;
const A_BREATH = 1_000;
/** Whoever is mistaken by more than this has turned the day and not the hour. */
const WRONG_DAY = 6 * HOUR;
const NOBODY_KNOWS: Ahead = { ms: 0, isSure: false };
/**
 * So much time lies before a command at least: the minutes that it says have passed. The server believes no more play than there was time.
 * A longer tick only says that the app has slept or that its clock has jumped.
 */
function timeOf({ cmd }: QueuedCommand): number {
  if (cmd.type === 'walk') return A_BREATH + cmd.ms;
  return A_BREATH + (cmd.type === 'tick' && cmd.activeMs <= LONGEST_TICK ? cmd.activeMs : 0);
}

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

const shown = ({ shownAt }: QueuedCommand) => (shownAt === undefined ? {} : { shownAt });
const plain = (e: QueuedCommand): QueuedCommand => ({ id: e.id, at: e.at, tz: e.tz, cmd: e.cmd, ...shown(e) });

export class CommandQueue {
  private entries: Entry[];
  /** The player before the last entry, needed to run it again together with the next one. */
  private beforeLast: PlayerState | null = null;

  /** after: the last thing that the server knows of happened then, so whatever waits here came later. */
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
    return this.entries.reduce((time, entry) => time + timeOf(entry), this.after);
  }

  /** Whom the family has met on the map since the server has heard of them. */
  get claims(): PlayerState['claims'] {
    return Object.fromEntries(
      this.entries.flatMap(({ cmd }) =>
        cmd.type === 'purify.start' && cmd.from.kind === 'wild' ? [claimOf(cmd.from)] : [],
      ),
    );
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
   * and the server refuses what comes from the future. The time between two commands stays as it was, or a whole walk would
   * have happened in one moment, and the server does not believe that either. aheadBy: by how much the clock was wrong, when that is
   * known: whoever has played before supper and finds the network after it has not played in the quiet hours.
   *
   * Somebody may have turned the clock more than once. Then this was right for the last part of the walk only, and the parts before it would
   * lie before everything that the server knows of. So each part looks for its own time: see errorOf().
   *
   * A moved command remembers what the clock showed. The rules find those who were met there by it (Engine.seen), and count everything
   * else in the true time. Returns whether anything was changed.
   */
  noLaterThan(now: number, aheadBy: Ahead = NOBODY_KNOWS): boolean {
    const { entries } = this;
    // a time that has not come yet is no time to hold on to
    const floor = this.after <= now ? this.after : 0;
    let next = now;
    let guess = aheadBy;
    let changed = false;
    for (let last = entries.length - 1; last >= 0; ) {
      const { at } = entries[last]!;
      if (at <= next) {
        // made with the right time, or before a pause that is longer than the clock was wrong
        next = at;
        guess = NOBODY_KNOWS;
        last--;
        continue;
      }
      const { ms, first } = this.errorOf(last, next, floor, guess);
      for (const entry of entries.slice(first, last + 1)) {
        entry.shownAt ??= entry.at;
        entry.at -= ms;
      }
      if (!first && entries[0]!.at < floor) this.closeUp(floor, last);
      changed = true;
      next = entries[first]!.at;
      guess = NOBODY_KNOWS;
      last = first - 1;
    }
    if (changed) this.onlyTimeThatWas();
    return changed;
  }

  /**
   * By how much was the clock wrong when the command `last` was made, and since which command? It happened before `next`. When nobody knows,
   * whole days come first: whoever turns the day leaves the hour alone, and a walk of the afternoon does not end up in the quiet hours.
   */
  private errorOf(last: number, next: number, floor: number, guess: Ahead): { ms: number; first: number } {
    const { entries } = this;
    const least = entries[last]!.at - next;
    const known = Math.max(guess.ms, least);
    const days = (ms: number): number[] => (ms > WRONG_DAY ? [Math.ceil(ms / DAY) * DAY] : []);
    for (const ms of guess.isSure ? [known] : [...days(known), known]) {
      const first = this.beginOf(last, ms, floor);
      if (first !== null) return { ms, first };
    }
    // the clock was turned in the longest pause, or once more after all of this
    const pause = this.pauseIn(last, known, floor);
    if (pause) return { ms: known, first: pause };
    for (const ms of [...days(least), least]) {
      const first = this.beginOf(last, ms, floor);
      if (first !== null) return { ms, first };
    }
    return { ms: least, first: this.pauseIn(last, least, floor) };
  }

  /** The first command of the walk that ends with `last` and was so much earlier. null = it would begin before something that the server knows. */
  private beginOf(last: number, ms: number, floor: number): number | null {
    const { entries } = this;
    for (let i = last; i > 0; i--) if (entries[i - 1]!.at <= entries[i]!.at - ms) return i;
    return entries[0]!.at - ms >= floor ? 0 : null;
  }

  /** The command after the longest pause, if there is time enough before it for everything else. 0 = there is none. */
  private pauseIn(last: number, ms: number, floor: number): number {
    const { entries } = this;
    let earliest = floor + timeOf(entries[0]!);
    let longest = 0;
    let after = 0;
    for (let i = 1; i <= last; i++) {
      const needs = timeOf(entries[i]!);
      earliest += needs;
      const pause = entries[i]!.at - entries[i - 1]!.at - needs;
      if (pause <= longest || entries[i]!.at - ms < earliest) continue;
      longest = pause;
      after = i;
    }
    return after;
  }

  /** There is not enough time for all pauses: the longest ones become shorter, until nothing lies before the last thing that the server knows of. */
  private closeUp(floor: number, last: number): void {
    const { entries } = this;
    for (let missing = floor - entries[0]!.at; missing > 0; missing = floor - entries[0]!.at) {
      let pause = 0;
      let longest = 0;
      for (let i = 1; i <= last; i++) {
        const spare = entries[i]!.at - entries[i - 1]!.at - timeOf(entries[i]!);
        if (spare <= longest) continue;
        longest = spare;
        pause = i;
      }
      // one thing has happened right after the other: there is no more room
      if (!pause) return;
      for (const entry of entries.slice(0, pause)) entry.at += Math.min(missing, longest);
    }
  }

  /** The pause in which somebody has turned the clock was shorter than it seemed, and nobody has played in a time that never was. */
  private onlyTimeThatWas(): void {
    this.entries.forEach((entry, i) => {
      const { cmd, at, shownAt } = entry;
      const before = this.entries[i - 1];
      if (cmd.type !== 'tick' || shownAt === undefined || !before) return;
      const passed = Math.max(0, at - before.at);
      if (cmd.activeMs > passed) entry.cmd = { ...cmd, activeMs: passed };
    });
  }

  /** The next commands for the server. From now on they stay as they are. */
  take(max: number): QueuedCommand[] {
    const batch = this.entries.slice(0, max);
    for (const entry of batch) entry.sent = true;
    return batch.map(plain);
  }

  /** The server has answered these, whatever the answer was. */
  settle(ids: Iterable<string>): void {
    const done = new Set(ids);
    this.after = this.entries.reduce((time, e) => (done.has(e.id) ? Math.max(time, e.at) : time), this.after);
    this.entries = this.entries.filter((e) => !done.has(e.id));
    if (!this.entries.length) this.beforeLast = null;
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
  }
}
