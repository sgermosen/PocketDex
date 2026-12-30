/** The little bit of arithmetic that charts need. */

/**
 * Round steps (1, 2, 2.5, 5 x 10^n) from zero to at least `max`. Of all that give up to `most` steps it takes the
 * ones that waste the least room above the highest value.
 */
export function niceTicks(max: number, most = 5, whole = true): number[] {
  if (!(max > 0)) return [0, 1];
  const power = 10 ** Math.floor(Math.log10(max / most));
  const choices = [1, 2, 2.5, 5, 10, 20]
    .map((m) => m * power)
    .filter((step) => !whole || Number.isInteger(step))
    .map((step) => ({ step, count: Math.ceil(max / step - 1e-9) }))
    .filter((c) => c.count <= most)
    .sort((a, b) => a.step * a.count - b.step * b.count || b.count - a.count);
  const { step, count } = choices[0] ?? { step: 1, count: Math.ceil(max) };
  return Array.from({ length: count + 1 }, (_, i) => Number((i * step).toPrecision(12)));
}

/** Which of `count` places along an axis get a label, so that labels keep `space` pixels between them. The last one always does. */
export function labelledPlaces(count: number, width: number, space = 64): number[] {
  if (count <= 0) return [];
  const step = Math.max(1, Math.ceil(count / Math.max(1, Math.floor(width / space))));
  const places: number[] = [];
  for (let i = count - 1; i >= 0; i -= step) places.unshift(i);
  return places;
}

export interface DayValues {
  /** First day of the group. */
  day: string;
  /** Number of days that were added up. */
  length: number;
  value: number | null;
}

/**
 * Adds daily values up in groups of `size` days, counted from the end, so that the newest group is complete. When one of
 * its days is not known, the group is not known either: the sum would look like a quiet week.
 */
export function groupDays(
  days: readonly string[],
  values: ReadonlyArray<number | null>,
  size: number,
): DayValues[] {
  const groups: DayValues[] = [];
  for (let end = days.length; end > 0; end -= size) {
    const start = Math.max(0, end - size);
    const value = values.slice(start, end).reduce((sum, v) => (sum === null || v === null ? null : sum + v), 0);
    if (end - start === size) groups.unshift({ day: days[start]!, length: size, value });
  }
  return groups;
}

export const sum = (values: readonly number[]): number => values.reduce((total, v) => total + v, 0);

/** Shares of a whole, rounded to percent with `digits` behind the point so that they still add up to one. */
export function evenShares(values: readonly number[], digits = 0): number[] {
  const total = sum(values);
  if (!(total > 0)) return values.map(() => 0);
  const units = 100 * 10 ** digits;
  const exact = values.map((v) => (v / total) * units);
  const shares = exact.map(Math.floor);
  const byRemainder = exact
    .map((v, i) => ({ i, remainder: v - Math.floor(v) }))
    .sort((a, b) => b.remainder - a.remainder);
  for (const { i } of byRemainder.slice(0, Math.round(units - sum(shares)))) shares[i]!++;
  return shares.map((s) => s / units);
}

/** Change from `before` to `now` as a share, or undefined when there is nothing to compare with. */
export const change = (now: number, before: number): number | undefined =>
  before > 0 ? (now - before) / before : undefined;
