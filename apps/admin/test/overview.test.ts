/**
 * The first row of the overview and the cards behind it: what is good, what is not there yet, and what nobody may say
 * because only a few families were out. More minutes on the screen are never praised (docs/ENGAGEMENT.md, E14).
 */
import type { AdminMetrics } from '@game/core';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { DayTable } from '../src/charts/chart-card.tsx';
import { DayChart } from '../src/charts/day-chart.tsx';
import { Charter } from '../src/pages/overview/charter.tsx';
import type { Day } from '../src/pages/overview/numbers.ts';
import { average, columnsOf, splitDays } from '../src/pages/overview/numbers.ts';
import { OutingCards } from '../src/pages/overview/outings.tsx';
import { Together } from '../src/pages/overview/together.tsx';

// a page that nobody looks at has no width, and then no chart is drawn
vi.mock('../src/charts/use-width.ts', () => ({ useWidth: () => [null, 340] }));

const words = (markup: string): string =>
  markup
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\s\u00a0]+/g, ' ')
    .replaceAll('&#x27;', "'");
const count = (markup: string, part: string | RegExp): number => markup.split(part).length - 1;

describe('what we steer by', () => {
  const known: AdminMetrics['charter'] = {
    together: 0.68,
    campfire: 0.65,
    metersPerMinute: 52.41,
    metersPerMinuteBefore: 50.6,
    weekSix: { share: 0.574, families: 1621 },
  };
  const row = (change: Partial<typeof known> = {}): string =>
    renderToStaticMarkup(createElement(Charter, { charter: { ...known, ...change } }));

  it('says of each share from where on it is good, and whether it has got there', () => {
    const said = words(row());
    expect(said).toContain('Set out as two 68% Good: 60% or more');
    expect(said).toContain('Ended at the campfire 65% Not yet: good is 70% or more');
    expect(said).toContain('Week 6 against week 2 57% Good: 50% or more Kilometres of 1,621 families');
    // the same for whoever hears the bars instead of seeing them
    expect(row()).toContain('aria-label="Ended at the campfire: 65%. Good from 70%"');
  });

  it('calls a share good as soon as it reads like the goal, and not before', () => {
    expect(words(row({ campfire: 0.696 }))).toContain('70% Good: 70% or more');
    expect(words(row({ campfire: 0.694 }))).toContain('69% Not yet: good is 70% or more');
    expect(words(row({ weekSix: { share: 1.12, families: 9 } }))).toContain('112% Good: 50% or more');
  });

  it('is glad about more metres for each minute on the screen, and not about fewer', () => {
    const pace = (now: number, before: number | null) => row({ metersPerMinute: now, metersPerMinuteBefore: before });
    expect(words(pace(52.41, 50.6))).toContain('52.4 m 4% more from 50.6 m');
    expect(pace(52.41, 50.6)).toContain('data-up="true"');
    expect(words(pace(8.46, 12.2))).toContain('8.5 m 31% less from 12.2 m');
    expect(pace(8.46, 12.2)).toContain('data-up="false"');
    expect(words(pace(148.4, 148.1))).toContain('148 m Like before (148 m)');
    expect(words(pace(52.41, null))).toContain('52.4 m Nothing earlier to compare with');
  });

  it('says that there are too few families, and why, instead of a number about one of them', () => {
    const none = row({
      together: null,
      campfire: null,
      metersPerMinute: null,
      metersPerMinuteBefore: null,
      weekSix: null,
    });
    expect(count(none, 'Too few families to say')).toBe(4);
    expect(none).not.toMatch(/\d%|role="img"|data-up|data-good/);
    expect(words(none)).toContain('A number needs at least 5 families.');
    // one of them alone needs the same explanation, and nobody else needs any
    expect(words(row({ weekSix: null }))).toContain('A number needs at least 5 families.');
    expect(words(row())).not.toContain('A number needs');
  });

  it('shows no house without a light when nobody knows how many there are', () => {
    const card = (share: number | null) => renderToStaticMarkup(createElement(Together, { share }));
    expect(card(0.68)).toContain('7 of 10 houses have light in the window');
    expect(card(0)).toContain('0 of 10 houses have light in the window');
    expect(words(card(null))).toContain('Too few families to say');
    expect(card(null)).not.toContain('<svg');
  });
});

describe('the outings of each day', () => {
  const day = (i: number, change: Partial<Day> = {}): Day => ({
    dayKey: new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10),
    activePlayers: 20,
    activeFamilies: 9,
    newFamilies: 1,
    kilometres: 40,
    screenMinutes: 900,
    ended: 20,
    campfires: 14,
    outingsTogether: 12,
    purified: 40,
    talks: 3,
    trades: 1,
    revenueCents: 499,
    ...change,
  });
  const unknown = { screenMinutes: null, ended: null, campfires: null, outingsTogether: null };
  const cards = (days: Day[]): string[] => {
    const period = splitDays(days, days.length, 'z');
    return renderToStaticMarkup(createElement(OutingCards, { period })).split(/(?=<section)/);
  };

  it('show how many were as we want them, and the others in grey', () => {
    const [ended, began] = cards([day(0), day(1, { ended: 30, campfires: 20, outingsTogether: 30 })]);
    expect(words(ended!)).toContain('How outings ended at the campfire by themselves 17 of 25 a day on average');
    expect(words(began!)).toContain('How outings began as two alone 21 of 25 a day on average');
    expect([count(ended!, '<path class="chart-column"'), count(began!, '<path class="chart-column"')]).toEqual([4, 3]);
    expect(ended).toContain('fill:var(--chart-quiet)');
  });

  it('the minutes on the screen are grey, and nothing praises that there are more of them', () => {
    const minutes = cards([day(0), day(1, { screenMinutes: 9_000 })])[2]!;
    expect(words(minutes)).toContain('Minutes on the screen Good only when the way grows as well. 4,950 a day');
    expect(minutes).toContain('fill:var(--chart-quiet)');
    expect(minutes).not.toMatch(/--chart-1|--good|data-up|more/);
  });

  it('a day on which only a few families were out stays empty, and does not count as a quiet one', () => {
    const all = cards([day(0), day(1, unknown), day(2)]);
    expect(all).toHaveLength(3);
    for (const card of all) expect(words(card)).toContain('Days with too few families are left out.');
    expect(words(all[0]!)).toContain('14 of 20 a day on average');
    expect(count(all[2]!, '<path class="chart-column"')).toBe(2);
    expect(words(cards([day(0), day(1)])[0]!)).not.toContain('left out');
  });

  it('nobody hears anything when it was like that all the time', () => {
    const all = cards([day(0, unknown), day(1, unknown)]);
    for (const card of all) expect(words(card)).toContain('Too few families to say');
    expect(all.join()).not.toMatch(/<svg class="chart|chart-column|average/);
  });

  it('a week is what a day of it was like, and a day that nobody may talk about does not make it a quiet one', () => {
    const quiet = (i: number): boolean => i === 12 || i >= 56;
    const days = Array.from({ length: 63 }, (_, i) => day(i, quiet(i) ? unknown : { ended: i < 7 ? 30 : 20 }));
    const ended = (group: readonly Day[]) => average(group, (d) => d.ended);
    expect(columnsOf(days, ended, () => '')).toMatchObject({
      weekly: true,
      values: [30, 20, 20, 20, 20, 20, 20, 20, null],
    });
    const [card] = cards(days);
    expect(words(card!)).toContain('Days with too few families are left out.');
    expect(card!.replaceAll('\u00a0', ' ')).toContain('aria-valuetext="26 Feb to 4 Mar, a day: too few families"');
  });

  it('days from before anybody counted are zeros', () => {
    const old = day(0, { screenMinutes: 0, ended: 0, campfires: 0, outingsTogether: 0 });
    expect(words(cards([old])[0]!)).toContain('0 of 0 a day on average');
  });
});

describe('a chart of several parts', () => {
  const places = ['Mon', 'Tue', 'Wed'].map((long) => ({ short: long, long }));
  const chart = (kind: 'columns' | 'lines', ...values: Array<Array<number | null>>): string =>
    renderToStaticMarkup(
      createElement(DayChart, {
        label: 'Outings',
        kind,
        places,
        format: String,
        empty: 'nobody knows',
        series: values.map((v, i) => ({ label: `part ${i}`, color: 'red', values: v })),
      }),
    );
  /** Where each column begins and where it ends, in pixels from above. */
  const columns = (markup: string) =>
    [...markup.matchAll(/d="M\S+ (\S+)V(\S+)q0 -?(\S+)/g)].map(([, base, end, round]) => ({
      base: Number(base),
      top: Number(end) - Number(round),
    }));

  it('stands on each other, and the whole is as high as the sum', () => {
    const [below, above] = columns(chart('columns', [10, null, null], [30, null, null]));
    const [whole] = columns(chart('columns', [40, null, null]));
    expect(below!.base).toBe(whole!.base);
    expect(above!.top).toBe(whole!.top);
    // a gap between the two, so that nobody needs colours to see where one ends
    expect(below!.top - above!.base).toBe(2);
  });

  it('leaves out a part that is zero, and a place about which nothing is known', () => {
    expect(columns(chart('columns', [10, 0, null], [0, 0, null]))).toHaveLength(1);
    // the reader hears the last place, which is not known
    expect(chart('columns', [10, 0, null], [0, 0, null])).toContain('aria-valuetext="Wed: nobody knows"');
    expect(chart('columns', [null, null, 4], [null, null, 2])).toContain('aria-valuetext="Wed: 4 part 0, 2 part 1"');
  });

  it('a line stops before an empty place and begins again behind it', () => {
    const line = /<path class="chart-line" d="([^"]*)"/.exec(chart('lines', [5, null, 5]))![1]!;
    expect(line.match(/[ML]/g)).toEqual(['M', 'M']);
    expect(/<path class="chart-line" d="([^"]*)"/.exec(chart('lines', [5, 6, 5]))![1]!.match(/[ML]/g)).toEqual([
      'M',
      'L',
      'L',
    ]);
  });

  it('says the same in its table', () => {
    const table = renderToStaticMarkup(
      createElement(DayTable, {
        label: 'Outings',
        first: 'Day',
        places,
        format: String,
        empty: 'nobody knows',
        series: [
          { label: 'at the campfire', color: 'red', values: [3, null, 0] },
          { label: 'by themselves', color: 'red', values: [1, null, 2] },
        ],
      }),
    );
    expect(words(table)).toContain('Wed 0 2 Tue nobody knows Mon 3 1');
  });
});
