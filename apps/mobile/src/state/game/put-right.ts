/**
 * The clock of a phone was ahead while a family was out of reach, and now the phone knows better: when has everything really happened?
 *
 * The time between two commands stays as it was, or a whole walk would have happened in one moment, and the server does not believe that.
 * Often it is known by how much the clock was wrong, and then the walk goes back by exactly that much: whoever has played before supper and
 * finds the network after it has not played in the quiet hours. But a clock may have been turned more than once. Then this is true for the last
 * part of the walk only, and the parts before it would lie before everything that the server has heard of. So each part looks for its own time.
 *
 * A moved command remembers what the clock showed (shownAt). The rules find those who were met there by it (Engine.seen in the rules), and
 * count everything else in the true time.
 */
import type { QueuedCommand } from '@game/core';
import { DAY, HOUR, MINUTE } from '@game/core';
import type { Ahead } from '../../services/shared/clock.ts';

/** The rules never count more than this per tick, so longer ones would lose time. */
export const LONGEST_TICK = 2 * MINUTE;
export const NOBODY_KNOWS: Ahead = { ms: 0, isSure: false };
/** Whoever is mistaken by more than this has turned the day and not the hour. */
const WRONG_DAY = 6 * HOUR;
const A_BREATH = 1_000;

/**
 * So much time lies before a command at least: the minutes that it says have passed. The server believes no more play than there was time.
 * A longer tick only says that the app has slept or that its clock has jumped.
 */
export function timeOf({ cmd }: QueuedCommand): number {
  if (cmd.type === 'walk') return A_BREATH + cmd.ms;
  return A_BREATH + (cmd.type === 'tick' && cmd.activeMs <= LONGEST_TICK ? cmd.activeMs : 0);
}

const wholeDays = (ms: number): number[] => (ms > WRONG_DAY ? [Math.ceil(ms / DAY) * DAY] : []);

/** Changes `queue`. Everything in it happened after `heard` and not later than `now`. Returns whether anything was changed. */
export function putRight(queue: QueuedCommand[], heard: number, now: number, aheadBy: Ahead): boolean {
  let next = now;
  let guess = aheadBy;
  let changed = false;
  for (let last = queue.length - 1; last >= 0; ) {
    const { at } = queue[last]!;
    if (at <= next) {
      // made with the right time, or before a pause that is longer than the clock was wrong
      next = at;
      last--;
    } else {
      const { ms, first } = errorOf(queue, last, next, heard, guess);
      for (const entry of queue.slice(first, last + 1)) {
        entry.shownAt ??= entry.at;
        entry.at -= ms;
      }
      if (!first && queue[0]!.at < heard) closeUp(queue, last, heard);
      changed = true;
      next = queue[first]!.at;
      last = first - 1;
    }
    guess = NOBODY_KNOWS;
  }
  if (changed) queue.forEach(onlyTimeThatWas);
  return changed;
}

/**
 * By how much was the clock wrong when the command `last` was made, and since which command? It happened before `next`. When nobody knows,
 * whole days come first: whoever turns the day leaves the hour alone, and a walk of the afternoon does not end up in the quiet hours.
 */
function errorOf(
  queue: QueuedCommand[],
  last: number,
  next: number,
  heard: number,
  guess: Ahead,
): { ms: number; first: number } {
  const least = queue[last]!.at - next;
  const known = Math.max(guess.ms, least);
  for (const ms of guess.isSure ? [known] : [...wholeDays(known), known]) {
    const first = beginOf(queue, last, ms, heard);
    if (first !== null) return { ms, first };
  }
  // the clock was turned in the longest pause, or once more after all of this
  const turnedBefore = afterPause(queue, last, known, heard);
  if (turnedBefore) return { ms: known, first: turnedBefore };
  for (const ms of [...wholeDays(least), least]) {
    const first = beginOf(queue, last, ms, heard);
    if (first !== null) return { ms, first };
  }
  return { ms: least, first: afterPause(queue, last, least, heard) };
}

/** The first command of the walk that ends with `last` and was so much earlier. null = it would begin before something that the server knows. */
function beginOf(queue: QueuedCommand[], last: number, ms: number, heard: number): number | null {
  for (let i = last; i > 0; i--) if (queue[i - 1]!.at <= queue[i]!.at - ms) return i;
  return queue[0]!.at - ms >= heard ? 0 : null;
}

/** The command after the longest pause, if there is time enough before it for everything else. 0 = there is none. */
function afterPause(queue: QueuedCommand[], last: number, ms: number, heard: number): number {
  let earliest = heard + timeOf(queue[0]!);
  let longest = 0;
  let after = 0;
  for (let i = 1; i <= last; i++) {
    const needs = timeOf(queue[i]!);
    earliest += needs;
    const pause = queue[i]!.at - queue[i - 1]!.at - needs;
    if (pause <= longest || queue[i]!.at - ms < earliest) continue;
    longest = pause;
    after = i;
  }
  return after;
}

/** There is not enough time for all pauses: the longest ones become shorter, until nothing lies before the last thing that the server knows of. */
function closeUp(queue: QueuedCommand[], last: number, heard: number): void {
  for (let missing = heard - queue[0]!.at; missing > 0; missing = heard - queue[0]!.at) {
    let pause = 0;
    let longest = 0;
    for (let i = 1; i <= last; i++) {
      const spare = queue[i]!.at - queue[i - 1]!.at - timeOf(queue[i]!);
      if (spare <= longest) continue;
      longest = spare;
      pause = i;
    }
    // one thing has happened right after the other: there is no more room
    if (!pause) return;
    for (const entry of queue.slice(0, pause)) entry.at += Math.min(missing, longest);
  }
}

/** The pause in which somebody has turned the clock was shorter than it seemed, and nobody has played in a time that never was. */
function onlyTimeThatWas(entry: QueuedCommand, i: number, queue: QueuedCommand[]): void {
  const before = queue[i - 1];
  if (entry.cmd.type !== 'tick' || entry.shownAt === undefined || !before) return;
  const passed = Math.max(0, entry.at - before.at);
  if (entry.cmd.activeMs > passed) entry.cmd = { ...entry.cmd, activeMs: passed };
}
