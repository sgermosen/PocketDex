/** Turns the daily numbers of the server into what the overview shows. */
import type { AdminMetrics } from '@game/core';
import { change, groupsOf, sum } from '../../charts/scale.ts';
import { dayOfShort, dayOfWeek } from '../../lib/format.ts';

export type Day = AdminMetrics['days'][number];
/** `null` on a day on which only a few families were out. */
type GuardedNumber = 'screenMinutes' | 'ended' | 'campfires' | 'outingsTogether';
export type DayNumber = Exclude<keyof Day, 'dayKey' | GuardedNumber>;
/** What a chart takes from a day. */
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

export interface Figure {
  /** Sum of the period, or the daily average for numbers of people, who come again. */
  value: number;
  /** The same for the period before. Undefined when there are not enough days. */
  before: number | undefined;
  change: number | undefined;
  values: number[];
}

export function figureOf(period: Period, key: DayNumber, how: 'sum' | 'average'): Figure {
  const values = period.days.map((d) => d[key]);
  const old = period.before.map((d) => d[key]);
  const of = (list: readonly number[]): number => (list.length ? sum(list) / (how === 'sum' ? 1 : list.length) : 0);
  return { value: of(values), before: old.length ? of(old) : undefined, change: change(of(values), of(old)), values };
}

/** For a day, over all those about which something may be said. */
export function average(days: readonly Day[], read: Reading): number | null {
  const known = days.map(read).filter((value) => value !== null);
  return known.length ? sum(known) / known.length : null;
}

export interface Place {
  short: string;
  long: string;
}

export const dayPlaces = (days: readonly Day[]): Place[] =>
  days.map((d) => ({ short: dayOfShort(d.dayKey), long: dayOfWeek(d.dayKey) }));

/** Columns for single days, or for whole weeks when there would be too many of them. */
export function columnsOf(
  days: readonly Day[],
  /** What adds up, or what else to make of the days of one column. */
  read: DayNumber | ((days: readonly Day[]) => number | null),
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
    values: groups.map(typeof read === 'string' ? (group) => sum(group.map((d) => d[read])) : read),
    weekly,
  };
}
