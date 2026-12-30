/** The arithmetic behind the charts and the key numbers of the overview. */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { DayChartProps } from '../src/charts/day-chart.tsx';
import { DayChart } from '../src/charts/day-chart.tsx';
import { change, evenShares, groupsOf, labelledPlaces, niceTicks, sum } from '../src/charts/scale.ts';
import type { Day, Reading } from '../src/pages/overview/numbers.ts';
import { columnsOf, dayPlaces, figureOf, splitDays } from '../src/pages/overview/numbers.ts';

describe('the axis', () => {
  it('has round steps, starts at zero and covers the highest value', () => {
    for (const max of [1, 3, 7, 9.99, 10, 42, 99, 101, 1234, 98_765, 5_000_001]) {
      const ticks = niceTicks(max);
      const step = ticks[1]! - ticks[0]!;
      expect(ticks[0]).toBe(0);
      expect(ticks.at(-1)).toBeGreaterThanOrEqual(max);
      expect(ticks.at(-2)).toBeLessThan(max);
      expect(ticks.length).toBeLessThanOrEqual(6);
      expect(ticks.every((tick, i) => Math.abs(tick - i * step) < 1e-6)).toBe(true);
      expect(Number.isInteger(step)).toBe(true);
    }
  });

  it('wastes little room', () => {
    for (let max = 1; max < 3000; max += 7) expect(niceTicks(max).at(-1)! / Math.max(max, 4)).toBeLessThanOrEqual(1.5);
  });

  it('allows fractions where they make sense', () => {
    expect(niceTicks(0.9, 5, false)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
  });

  it('exists even without any value', () => {
    expect(niceTicks(0)).toEqual([0, 1]);
    expect(niceTicks(Number.NaN)).toEqual([0, 1]);
  });

  it('labels as many days as fit, and always the last one', () => {
    expect(labelledPlaces(7, 1000)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    for (const [count, width] of [
      [30, 600],
      [90, 320],
      [13, 100],
      [5, 10],
    ] as const) {
      const places = labelledPlaces(count, width);
      expect(places.at(-1)).toBe(count - 1);
      expect(places.length).toBeLessThanOrEqual(Math.max(1, Math.floor(width / 64)));
    }
    expect(labelledPlaces(0, 500)).toEqual([]);
  });
});

describe('sums', () => {
  it('put days together from the end and leave out a week that is not complete', () => {
    const days = ['1', '2', '3', '4', '5', '6', '7', '8'];
    expect(groupsOf(days, 3)).toEqual([
      ['3', '4', '5'],
      ['6', '7', '8'],
    ]);
    expect(groupsOf(days, 1)).toEqual(days.map((day) => [day]));
    expect(groupsOf([], 7)).toEqual([]);
  });

  it('make shares that still add up to one after rounding', () => {
    expect(evenShares([1, 1, 1])).toEqual([0.34, 0.33, 0.33]);
    expect(evenShares([0, 0])).toEqual([0, 0]);
    expect(evenShares([5])).toEqual([1]);
    for (const values of [
      [3, 5, 7, 11],
      [1, 999],
      [1, 1, 1, 1, 1, 1, 1],
      [12.5, 0, 87.5],
    ]) {
      expect(sum(evenShares(values))).toBeCloseTo(1, 10);
      expect(sum(evenShares(values, 1))).toBeCloseTo(1, 10);
    }
  });

  it('compare with the time before only when there was one', () => {
    expect(change(150, 100)).toBe(0.5);
    expect(change(50, 100)).toBe(-0.5);
    expect(change(50, 0)).toBeUndefined();
  });
});

describe('the overview', () => {
  const dayOf = (i: number): string => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
  const daysWith = (count: number): Day[] =>
    Array.from({ length: count }, (_, i) => ({
      dayKey: dayOf(i),
      activePlayers: 10 + i,
      activeFamilies: 5 + i,
      newFamilies: i % 3,
      kilometres: 100,
      screenMinutes: 900,
      ended: 20,
      campfires: 14,
      outingsTogether: 12,
      purified: 40,
      talks: 3,
      trades: 1,
      revenueCents: 499,
    }));
  const players: Reading = (day) => day.activePlayers;
  const walked: Reading = (day) => day.kilometres;
  const revenue: Reading = (day) => day.revenueCents;

  it('leaves the running day out, because it is not over yet', () => {
    const all = daysWith(61);
    const period = splitDays(all, 30, all[60]!.dayKey);
    expect(period.days.map((d) => d.dayKey)).toEqual(all.slice(30, 60).map((d) => d.dayKey));
    expect(period.before.map((d) => d.dayKey)).toEqual(all.slice(0, 30).map((d) => d.dayKey));
    expect(period.today).toBe(all[60]);
  });

  it('compares only with a complete period before', () => {
    const all = daysWith(45);
    const period = splitDays(all, 30, 'z');
    expect(period.days).toHaveLength(30);
    expect(period.before).toEqual([]);
    expect(period.today).toBeUndefined();
    expect(figureOf(period, revenue, 'sum')).toMatchObject({ value: 30 * 499, before: null, change: undefined });
  });

  it('adds up what happened and averages who was there', () => {
    const period = splitDays(daysWith(4), 2, 'z');
    expect(figureOf(period, revenue, 'sum')).toMatchObject({ value: 998, before: 998, change: 0 });
    expect(figureOf(period, players, 'average')).toMatchObject({ value: 12.5, before: 10.5, values: [12, 13] });
  });

  it('a day that says nothing is no day without kilometres', () => {
    const days = daysWith(6).map((day, i) => ({ ...day, kilometres: [10, null, 30, null, 50, null][i]! }));
    expect(figureOf(splitDays(days, 3, 'z'), walked, 'average')).toEqual({
      value: 50,
      before: 20,
      change: 1.5,
      values: [50],
    });
    expect(figureOf(splitDays(days, 1, 'z'), walked, 'average')).toMatchObject({
      value: null,
      before: 50,
      change: undefined,
    });
    expect(figureOf(splitDays(days, 2, days[5]!.dayKey), walked, 'average')).toMatchObject({ value: 50, before: 30 });
    expect(figureOf(splitDays(days.slice(3), 1, days[5]!.dayKey), walked, 'average')).toMatchObject({ before: null });
  });

  it('works on the first day of the game', () => {
    const period = splitDays([], 30, '2026-01-01');
    const nothing = { value: 0, before: null, change: undefined, values: [] };
    expect(figureOf(period, players, 'average')).toEqual(nothing);
    expect(figureOf(period, walked, 'average')).toEqual(nothing);
    expect(figureOf(period, revenue, 'sum')).toEqual(nothing);
    expect(columnsOf([], walked, () => '')).toEqual({ places: [], values: [], weekly: false });
  });

  it('draws whole weeks when there would be too many days, each as high as a day of it', () => {
    const week = (from: string, to: string): string => `${from} to ${to}`;
    expect(columnsOf(daysWith(45), walked, week)).toMatchObject({ weekly: false, places: { length: 45 } });
    const weekly = columnsOf(daysWith(90), players, week);
    expect(weekly.weekly).toBe(true);
    // 90 days are twelve weeks and six days: the first six are left out, and the seventh has 16 players
    expect(weekly.values).toEqual(Array.from({ length: 12 }, (_, i) => 19 + 7 * i));
    expect(weekly.places.at(-1)).toEqual({ short: '25 Mar', long: '25 Mar to 31 Mar' });
    expect(dayPlaces(daysWith(1))).toEqual([{ short: '1 Jan', long: 'Thu 1 Jan' }]);
  });
});

it('a chart without a day says why, because on the day of the launch all of them are empty', () => {
  const chart = (values: number[]): string => {
    const places = values.map((v) => ({ short: `${v}`, long: `${v}` }));
    const props: DayChartProps = {
      label: 'Walked',
      kind: 'columns',
      series: [{ label: 'km', color: 'red', values }],
      places,
      format: String,
    };
    return renderToStaticMarkup(createElement(DayChart, props));
  };
  expect(chart([])).toContain('The first whole day is not over yet.');
  expect(chart([7])).not.toContain('not over yet');
});
