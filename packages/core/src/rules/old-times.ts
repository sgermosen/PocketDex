/**
 * A saved game keeps its dates, but nobody needs to know for ever at what hour a child was playing.
 *
 * The last walk stays as it is, however long ago that was: when it began, who stood there, which helpers were running. A
 * phone that had no network may bring the rest of it months later, and nobody whom the child has met is lost then.
 */
import { original, produce } from 'immer';
import { BALANCE } from '../balance.ts';
import { isWaiting } from '../engine.ts';
import { newDay } from '../player.ts';
import type { PlayerState } from '../state.ts';
import type { Clock } from '../time.ts';
import { clockOfDay, DAY, dayKey } from '../time.ts';

/** Nothing that can be counted gets this far, so a larger number is a time. */
const TIMES = 1e12;

const exactFrom = (now: number): number => now - BALANCE.limits.exactTimesDays * DAY;

/** Whatever is over and tells an hour keeps its day. `s` is the draft of a command. */
export function forgetHours(s: PlayerState, { now, tz }: Clock): void {
  const before = exactFrom(now);
  // noon to the millisecond is the mark of a date that was rounded before, in whatever time zone that was
  const isExact = (time: number | undefined): time is number =>
    time !== undefined && time > TIMES && time < before && time % DAY !== DAY / 2;
  const noon = (time: number): number => clockOfDay(dayKey({ now: time, tz })).now;

  // most of the time nothing is that old, so look at the plain state first: it is much faster than a draft
  const plain = original(s)!;
  for (const { uid, metAt } of Object.values(plain.creatures))
    if (isExact(metAt)) s.creatures[uid]!.metAt = noon(metAt);
  for (const [id, { firstAt }] of Object.entries(plain.album))
    if (isExact(firstAt)) s.album[id]!.firstAt = noon(firstAt);
  for (const [id, { clearedAt }] of Object.entries(plain.realms))
    if (isExact(clearedAt)) s.realms[id]!.clearedAt = noon(clearedAt);
  for (const [key, value] of Object.entries(plain.flags)) if (isExact(value)) s.flags[key] = noon(value);

  if (isExact(s.createdAt)) s.createdAt = noon(s.createdAt);
  for (const { seed } of s.pots) if (seed && isExact(seed.plantedAt)) seed.plantedAt = noon(seed.plantedAt);
  // at the campfire `left` counts, and `until` only tells when that was
  for (const x of [...s.boosts, s.chime, s.finder])
    if (x?.left !== undefined && isExact(x.until)) x.until = noon(x.until);
  // whoever waits does so for years: the end of that time tells when it began
  const isOldWait = (end: number): boolean => isExact(end - BALANCE.spawn.waitDays * DAY);
  for (const t of s.trails) if (isOldWait(t.expiresAt)) t.expiresAt = noon(t.expiresAt);
  for (const p of s.personal.filter(isWaiting)) {
    if (isExact(p.bornAt)) p.bornAt = noon(p.bornAt);
    if (isOldWait(p.expiresAt)) p.expiresAt = noon(p.expiresAt);
  }
}

/**
 * The same for whoever stays away, and what the next visit would clear away by itself: the rules look after a saved game
 * only while somebody plays with it. The same object when there is nothing to forget.
 */
export const withoutOldTimes = (state: PlayerState, clock: Clock): PlayerState =>
  produce(state, (s) => {
    forgetHours(s, clock);
    // which cells of the map were used: that counts for minutes, or for the hours that a well sleeps
    for (const [key, until] of Object.entries(s.claims)) if (until <= clock.now) delete s.claims[key];
    if (!s.day.dayKey || s.day.dayKey >= dayKey({ now: exactFrom(clock.now), tz: clock.tz })) return;
    // the numbers of a day, as in the report for the parents
    const { uses: _, ...numbers } = newDay(s.day.dayKey);
    Object.assign(s.day, { ...numbers, pass: s.day.pass });
    for (const key of Object.keys(s.day.uses)) delete s.day.uses[key];
  });
