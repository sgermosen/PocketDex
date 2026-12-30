/** Numbers, money, distances and dates look the same on every page. */
import { DAY, HOUR, MINUTE } from '@game/core';
import { describe, expect, it } from 'vitest';
import {
  averaged,
  bytes,
  date,
  dateTime,
  dayOf,
  dayOfShort,
  dayOfWeek,
  decimal,
  distance,
  duration,
  fromNow,
  kilometres,
  minuteOfDay,
  money,
  moneyShort,
  monthDay,
  number,
  percent,
  plural,
  price,
  short,
  shortId,
  signed,
} from '../src/lib/format.ts';

const spaces = (text: string): string => text.replaceAll('\u00a0', ' ');

describe('numbers', () => {
  it('have separators and at most two digits behind the point', () => {
    expect(number(1234567.8)).toBe('1,234,568');
    expect([1, 1.25, 1.255, 0.5].map(decimal)).toEqual(['1', '1.25', '1.26', '0.5']);
  });

  it('keep a digit while they are small averages, because "0 a day" would be nothing at all', () => {
    expect([0, 0.13, 4, 4.29, 9.96, 43.2, 1_545.4].map(averaged)).toEqual([
      '0',
      '0.1',
      '4',
      '4.3',
      '10',
      '43',
      '1,545',
    ]);
  });

  it('are short on an axis only when they are long', () => {
    expect([0, 850, 9999, 12_900, 4_200_000].map(short)).toEqual(['0', '850', '9,999', '12.9K', '4.2M']);
  });

  it('show their sign with a real minus', () => {
    expect([5, 0, -1200].map(signed)).toEqual(['+5', '0', '−1,200']);
  });

  it('agree with their noun', () => {
    expect([0, 1, 2, 1500].map((n) => plural(n, 'button'))).toEqual([
      '0 buttons',
      '1 button',
      '2 buttons',
      '1,500 buttons',
    ]);
    expect(plural(2, 'child', 'children')).toBe('2 children');
  });

  it('become shares with as many digits as asked for', () => {
    expect(percent(0.456)).toBe('46%');
    expect(percent(0.4567, 1)).toBe('45.7%');
    expect(percent(0)).toBe('0%');
  });
});

describe('money', () => {
  it('comes in cents and always shows them in lists', () => {
    expect([0, 5, 499, 129_900].map(money)).toEqual(['$0.00', '$0.05', '$4.99', '$1,299.00']);
  });

  it('leaves the cents out where they say nothing', () => {
    expect([0, 500, 499, 1_234_567].map(moneyShort)).toEqual(['$0', '$5', '$4.99', '$12,346']);
  });

  it('is never mixed up with buttons', () => {
    expect(price({ currency: 'real', cents: 499 })).toBe('$4.99');
    expect(price({ currency: 'buttons', amount: 1500 })).toBe('1,500 buttons');
  });
});

describe('distances and sizes', () => {
  it('change to kilometres at a thousand metres', () => {
    expect([0, 850, 999, 1000, 1250, 12_345].map(distance)).toEqual([
      '0 m',
      '850 m',
      '999 m',
      '1 km',
      '1.25 km',
      '12.35 km',
    ]);
    expect([0.4, 99.94, 100.4, 12_345.6].map(kilometres)).toEqual(['0.4 km', '99.9 km', '100 km', '12,346 km']);
  });

  it('show about three digits for files, also right before the next unit', () => {
    expect([0, 640, 999, 999.6, 76_000, 412_000, 999_499, 999_500, 1_264_000, 2.5e9].map(bytes)).toEqual([
      '0 B',
      '640 B',
      '999 B',
      '1.0 KB',
      '76.0 KB',
      '412 KB',
      '999 KB',
      '1.0 MB',
      '1.3 MB',
      '2.5 GB',
    ]);
  });
});

describe('times', () => {
  it('are written as a person says them', () => {
    expect([0, 59, 60, 3599, 3600, 47 * 3600 + 120, 48 * 3600].map(duration)).toEqual([
      '0 s',
      '59 s',
      '1 min',
      '59 min',
      '1 h 0 min',
      '47 h 2 min',
      '2 days',
    ]);
    expect([0, 420, 1200, 1439].map(minuteOfDay)).toEqual(['00:00', '07:00', '20:00', '23:59']);
  });

  it('say how long ago something was', () => {
    const now = Date.UTC(2026, 8, 16, 12);
    const ago = (ms: number): string => fromNow(now - ms, now);
    expect([0, 40_000, -40_000].map(ago)).toEqual(['just now', 'just now', 'just now']);
    expect([50_000, MINUTE, 59 * MINUTE, HOUR, 23 * HOUR, DAY, 29 * DAY, 60 * DAY].map(ago)).toEqual([
      '50 seconds ago',
      '1 minute ago',
      '59 minutes ago',
      '1 hour ago',
      '23 hours ago',
      '1 day ago',
      '29 days ago',
      '2 months ago',
    ]);
    expect([-5 * MINUTE, -3 * DAY].map(ago)).toEqual(['in 5 minutes', 'in 3 days']);
    expect(ago(800 * DAY)).toBe(date(now - 800 * DAY));
  });
});

describe('dates', () => {
  // Noon here, whatever the time zone of the machine is.
  const at = new Date(2026, 11, 24, 18, 5).getTime();

  it('use the clock of this desk for moments', () => {
    expect(spaces(date(at))).toBe('24 Dec 2026');
    expect(spaces(dateTime(at))).toBe('24 Dec 2026, 18:05');
  });

  it('break only between the date and the time', () => {
    expect(dateTime(at).split(' ')).toHaveLength(2);
    expect(date(at)).not.toContain(' ');
    expect(dayOf('2026-12-24')).not.toContain(' ');
  });

  it('never shift the day of a player', () => {
    expect(spaces(dayOf('2026-01-01'))).toBe('1 Jan 2026');
    expect(dayOfShort('2026-12-31')).toBe('31 Dec');
    expect(dayOfWeek('2026-12-24')).toBe('Thu 24 Dec');
    expect([monthDay('01-01'), monthDay('02-29'), monthDay('12-31')]).toEqual(['1 Jan', '29 Feb', '31 Dec']);
  });
});

it('long ids are shortened, short ones stay', () => {
  expect(shortId('4d1f9e02-8d4c-4a5e-9f3a-0b1c2d3e4f50')).toBe('4d1f9e02…');
  expect(shortId('firefly-jar')).toBe('firefly-jar');
});
