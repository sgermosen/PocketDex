/** Turns the daily numbers of the server into what the overview shows. */
import type { AdminMetrics } from '@game/core';
import { change, groupsOf, sum } from '../../charts/scale.ts';
import { dayOfShort, dayOfWeek } from '../../lib/format.ts';

export type Day = AdminMetrics['days'][number];
/** Takes a number from a day. `null`: only a few families were out, so the server does not say what they did. */
export type Reading = (day: Day) => number | null;

export interface Period {
  /** Complete days of the chosen period, oldest first. */
  days: Day[];
  /** The same number of days before, or empty when the game is not old enough. */
  before: Day[];
  /** The running day, which would look like a collapse next to complete ones. */
  today: Day | undefined;
}

export function splitDays(all: readonly Day[], length: number, todayKey: string): Period {
  const complete = all.filter((d) => d.dayKey < todayKey);
  const days = complete.slice(-length);
  const before = complete.slice(-2 * length, -length);
  return { days, before: before.length === length ? before : [], today: all.find((d) => d.dayKey === todayKey) };
}

const known = (days: readonly Day[], read: Reading): number[] => days.map(read).filter((value) => value !== null);

/** Per day, over all those that say something. `null` when none of them does. */
export function average(days: readonly Day[], read: Reading): number | null {
  const values = known(days, read);
  if (values.length) return sum(values) / values.length;
  return days.length ? null : 0;
}

export interface Figure {
  value: number | null;
  /** The same for the period before. `null` as well when there are not enough days. */
  before: number | null;
  change: number | undefined;
  values: number[];
}

/** `sum` only for what every day says: with a day missing in it, it would be wrong. */
export function figureOf({ days, before }: Period, read: Reading, how: 'sum' | 'average'): Figure {
  const of = (list: readonly Day[]): number | null => (how === 'sum' ? sum(known(list, read)) : average(list, read));
  const [now, old] = [of(days), before.length ? of(before) : null];
  return {
    value: now,
    before: old,
    change: now === null || old === null ? undefined : change(now, old),
    values: known(days, read),
  };
}

export interface Place {
  short: string;
  long: string;
}

export const dayPlaces = (days: readonly Day[]): Place[] =>
  days.map((d) => ({ short: dayOfShort(d.dayKey), long: dayOfWeek(d.dayKey) }));

/**
 * A column for each day, or for each week when there would be too many of them. The one of a week is as high as a day of it was
 * on average: as a sum it would look like a quiet week when some of its days say nothing.
 */
export function columnsOf(
  days: readonly Day[],
  read: Reading,
  weekText: (from: string, to: string) => string,
): { places: Place[]; values: Array<number | null>; weekly: boolean } {
  const weekly = days.length > 45;
  const groups = groupsOf(days, weekly ? 7 : 1);
  const placeOf = (week: readonly Day[]): Place => {
    const [from, to] = [dayOfShort(week[0]!.dayKey), dayOfShort(week.at(-1)!.dayKey)];
    return { short: from, long: weekText(from, to) };
  };
  return {
    places: weekly ? groups.map(placeOf) : dayPlaces(days),
    values: groups.map((group) => average(group, read)),
    weekly,
  };
}
