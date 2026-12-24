/** The preview of the year. It asks the game itself which days belong to a festival. */
import { rawContent } from '@game/content';
import type { EventDef } from '@game/core';
import { DAY, isEventActive } from '@game/core';
import { describe, expect, it } from 'vitest';
import { dateInYear, dayInYear, daysInYear, monthStarts, overlapsOf, planYear, stretchesOf } from '../src/live/year.ts';
import { festivalWith } from './support/live.ts';

const during = (window: EventDef['window'], id = 'kite-week'): EventDef => festivalWith({ id, window });
const dayOf = (day: number, year = 2027): string => new Date(dateInYear(day, year)).toISOString().slice(0, 10);

describe('days of a year', () => {
  it('are counted from zero', () => {
    expect([daysInYear(2027), daysInYear(2028)]).toEqual([365, 366]);
    expect(dayInYear(Date.UTC(2028, 11, 31, 23), 2028)).toBe(365);
    expect(dayOf(0)).toBe('2027-01-01');
    expect(monthStarts(2027).map((d) => dayOf(d).slice(8))).toEqual(Array(12).fill('01'));
    expect(monthStarts(2028)[2]).toBe(60);
  });
});

describe('the days of a festival', () => {
  it('are one stretch, both ends included', () => {
    const [stretch, ...others] = stretchesOf(during({ start: '06-01', end: '06-14' }), 2027);
    expect([dayOf(stretch!.first), dayOf(stretch!.last)]).toEqual(['2027-06-01', '2027-06-14']);
    expect(others).toEqual([]);
  });

  it('are two stretches when it runs into the new year', () => {
    const stretches = stretchesOf(during({ start: '12-20', end: '01-06' }), 2027);
    expect(stretches.map((s) => [dayOf(s.first), dayOf(s.last)])).toEqual([
      ['2027-01-01', '2027-01-06'],
      ['2027-12-20', '2027-12-31'],
    ]);
  });

  it('are only in their own year when it comes once', () => {
    const once = during({ from: '2027-12-30', to: '2028-01-02' });
    expect([2026, 2027, 2028, 2029].map((year) => stretchesOf(once, year).length)).toEqual([0, 1, 1, 0]);
  });

  it('do not exist while the form is not complete', () => {
    expect(stretchesOf(during({ start: '', end: '06-14' }), 2027)).toEqual([]);
    expect(stretchesOf(during({ from: '2027-06-14', to: '2027-06-01' }), 2027)).toEqual([]);
  });

  it('are the days on which the game itself opens it', () => {
    for (const festival of rawContent.events) {
      const planned = new Set(
        stretchesOf(festival, 2028).flatMap((s) => Array.from({ length: s.last - s.first + 1 }, (_, i) => s.first + i)),
      );
      for (let day = 0; day < 366; day++)
        expect(planned.has(day)).toBe(isEventActive(festival, { now: dateInYear(day, 2028) + DAY / 3, tz: 0 }));
    }
  });
});

describe('the plan', () => {
  const winter = during({ start: '12-20', end: '01-06' }, 'winter');
  const spring = during({ start: '03-10', end: '03-20' }, 'spring');
  const kites = during({ start: '03-18', end: '03-25' }, 'kites');
  const past = during({ from: '2020-01-01', to: '2020-01-02' }, 'past');

  it('lists festivals by their start, the one over the new year in December', () => {
    const rows = planYear([winter, kites, past, spring], 2027);
    expect(rows.map((r) => r.festival.id)).toEqual(['spring', 'kites', 'winter']);
  });

  it('finds festivals that share days', () => {
    const overlaps = overlapsOf(planYear([winter, kites, spring], 2027));
    expect(overlaps.map((o) => [o.a.id, o.b.id, o.days])).toEqual([['spring', 'kites', 3]]);
  });

  it('has a row for every festival of the game', () => {
    const yearly = rawContent.events.filter((e) => 'start' in e.window);
    expect(planYear(rawContent.events, 2027).length).toBeGreaterThanOrEqual(yearly.length);
  });
});
