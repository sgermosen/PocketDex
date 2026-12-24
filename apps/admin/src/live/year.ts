/** Which festivals run on which days of a year. */
import type { EventDef } from '@game/core';
import { DAY, isEventActive } from '@game/core';
import { windowProblem } from './check.ts';

/** Days of the year counted from 0, both inclusive. */
export interface Stretch {
  first: number;
  last: number;
}
export interface YearRow {
  festival: EventDef;
  stretches: Stretch[];
}

export const daysInYear = (year: number): number => (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY;
export const dayInYear = (at: number, year: number): number => Math.floor((at - Date.UTC(year, 0, 1)) / DAY);
export const dateInYear = (day: number, year: number): number => Date.UTC(year, 0, 1) + day * DAY;
/** First day of each month, counted from 0. */
export const monthStarts = (year: number): number[] =>
  Array.from({ length: 12 }, (_, m) => dayInYear(Date.UTC(year, m, 1), year));

/** Asks the same function as the game, day by day, so that the preview can never disagree with it. */
export function stretchesOf(festival: EventDef, year: number): Stretch[] {
  if (windowProblem(festival.window)) return [];
  const stretches: Stretch[] = [];
  for (let day = 0; day < daysInYear(year); day++) {
    if (!isEventActive(festival, { now: dateInYear(day, year) + DAY / 2, tz: 0 })) continue;
    const open = stretches.at(-1);
    if (open && open.last === day - 1) open.last = day;
    else stretches.push({ first: day, last: day });
  }
  return stretches;
}

/** One row per festival that runs in this year, in the order in which they first start. */
export function planYear(festivals: readonly EventDef[], year: number): YearRow[] {
  const startOf = (row: YearRow): number => {
    // A festival that runs into the new year is listed where it starts, in December.
    const [first, second] = row.stretches;
    return first!.first === 0 && second ? second.first : first!.first;
  };
  return festivals
    .map((festival) => ({ festival, stretches: stretchesOf(festival, year) }))
    .filter((row) => row.stretches.length > 0)
    .sort((a, b) => startOf(a) - startOf(b));
}

export interface Overlap {
  a: EventDef;
  b: EventDef;
  days: number;
}

/** Pairs of festivals that share days. Allowed, but wild creatures are then split between them. */
export function overlapsOf(rows: readonly YearRow[]): Overlap[] {
  const daysOf = (row: YearRow): Set<number> =>
    new Set(row.stretches.flatMap((s) => Array.from({ length: s.last - s.first + 1 }, (_, i) => s.first + i)));
  const sets = rows.map(daysOf);
  return rows.flatMap((a, i) =>
    rows.slice(i + 1).flatMap((b, k): Overlap[] => {
      const days = [...sets[i]!].filter((d) => sets[i + 1 + k]!.has(d)).length;
      return days ? [{ a: a.festival, b: b.festival, days }] : [];
    }),
  );
}
