/** What the diaries of many families say together. */
import type { Played } from './family-worker.ts';

export const sum = (list: ReadonlyArray<number | undefined>): number => list.reduce<number>((n, x) => n + (x ?? 0), 0);

/** The value below which `share` of the list lies. Not a number when the list is empty. */
export function quantile(list: readonly number[], share: number): number {
  const sorted = [...list].sort((a, b) => a - b);
  const at = (sorted.length - 1) * share;
  const [low, high] = [sorted[Math.floor(at)], sorted[Math.ceil(at)]];
  if (low === undefined || high === undefined) return Number.NaN;
  // "never" minus "never" is not a number
  return low === high ? low : low + (high - low) * (at - Math.floor(at));
}
export const median = (list: readonly number[]): number => quantile(list, 0.5);

/** Numbers for people. What never happened is "never". */
export const show = (n: number, digits = 0): string => (Number.isFinite(n) ? n.toFixed(digits) : 'never');
export const share = (n: number): string => `${show(n * 100)} %`;
/** The middle one, and where eight of ten are. */
export const spread = (list: readonly number[]): string =>
  `${show(median(list))}  (${show(quantile(list, 0.1))}-${show(quantile(list, 0.9))})`;

/** Outings on real feet. Rainy afternoons and visits are something else. */
export const walks = (families: readonly Played[]) =>
  families.flatMap((f) => f.diary.outings.filter((o) => o.kind === 'walk'));

/** Day on which a globe was finished. Infinity while it is not. */
export const dayOf = (families: readonly Played[], globe: string): number[] =>
  families.map((f) => f.diary.globes[globe] ?? Number.POSITIVE_INFINITY);

/**
 * Share of the income that is left for wishes after levels, treats and helpers. Without the first week, in which
 * everything is new, and only whole weeks.
 */
export function buttonsLeft(families: readonly Played[], days: number, from = 8): number {
  const to = days - (days % 7) + 1;
  const total = (part: 'earned' | 'upkeep'): number => sum(families.flatMap((f) => f.diary[part].slice(from, to)));
  return 1 - total('upkeep') / total('earned');
}

const helpedUntil = (families: readonly Played[], day: number): number =>
  sum(families.flatMap((f) => f.diary.outings.filter((o) => o.day <= day).map((o) => o.helped)));

/** How much more a paying group has met by this day than a free one. 0.1 = 10 % more. */
export const metMore = (paying: readonly Played[], free: readonly Played[], day: number): number =>
  helpedUntil(paying, day) / helpedUntil(free, day) - 1;

const strengthOn = (families: readonly Played[], day: number): number =>
  sum(families.map((f) => f.diary.strength[day]));
export const stronger = (paying: readonly Played[], free: readonly Played[], day: number): number =>
  strengthOn(paying, day) / strengthOn(free, day) - 1;

/** With a sign, so that nobody has to guess who is ahead. */
export const percent = (share: number): string => `${share > 0 ? '+' : ''}${(share * 100).toFixed(1)} %`;

/** Share of the Cheer-Offs that were won at the first try. One that was tried and never won counts as lost. */
export function firstTry(families: readonly Played[]): number {
  const all = families.flatMap(({ diary }) =>
    Object.entries(diary.tries).map(([stage, n]) => n === 1 && !!diary.won[stage]),
  );
  return all.filter(Boolean).length / all.length;
}

export interface Hardest {
  stage: string;
  value: number;
}
const hardest = (list: Iterable<readonly [string, number]>): Hardest =>
  [...list].reduce<Hardest>((most, [stage, value]) => (value > most.value ? { stage, value } : most), {
    stage: '-',
    value: 0,
  });

/** The Cheer-Off that took somebody longest. */
export const mostTries = (families: readonly Played[]): Hardest =>
  hardest(families.flatMap(({ diary }) => Object.entries(diary.tries)));

/** The stage that keeps the middle child longest, in outings. A diary has them in the order in which they were done. */
export function longestStage(families: readonly Played[]): Hardest {
  const took = new Map<string, number[]>();
  for (const { diary } of families) {
    let before = 0;
    for (const [stage, outing] of Object.entries(diary.stages)) {
      took.set(stage, [...(took.get(stage) ?? []), outing - before]);
      before = outing;
    }
  }
  return hardest([...took].map(([stage, list]) => [stage, median(list)] as const));
}
