import { BALANCE, MINUTE } from '@game/core';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/services/index.ts', () => ({ services: {} }));
vi.mock('../src/state/index.ts', () => ({ useDevice: () => null }));
const { duskAt, duskOfDay } = await import('../src/state/dusk.ts');
const { wayOf } = await import('../src/state/way.ts');

const SUNSET = Date.parse('2027-01-18T17:16Z');
const before = (minutes: number): number => SUNSET - minutes * MINUTE;

describe('the real daylight', () => {
  it('ends in three steps', () => {
    const { duskMinutes } = BALANCE.limits;
    expect(duskOfDay(SUNSET, before(300))).toBe('light');
    expect(duskOfDay(SUNSET, before(duskMinutes))).toBe('light');
    expect(duskOfDay(SUNSET, before(duskMinutes) + 1)).toBe('soon');
    expect(duskOfDay(SUNSET, SUNSET - 1)).toBe('soon');
    expect(duskOfDay(SUNSET, SUNSET)).toBe('dark');
    expect(duskOfDay(SUNSET, before(-200))).toBe('dark');
  });

  it('is asked at the door for the whole walk and the way home', () => {
    expect(duskOfDay(SUNSET, before(35), 25 + BALANCE.limits.wayHomeMinutes)).toBe('soon');
    expect(duskOfDay(SUNSET, before(45), 25 + BALANCE.limits.wayHomeMinutes)).toBe('light');
  });

  it('never ends when the sun stays up or down all day', () => {
    expect(duskOfDay(null, SUNSET)).toBe('light');
    const tromso = { center: { lat: 69.65, lng: 18.96 } };
    expect(duskAt(tromso, { now: Date.parse('2026-12-21T11:00Z'), tz: 60 })).toBe('light');
    expect(duskAt(tromso, { now: Date.parse('2027-06-21T22:00Z'), tz: 120 })).toBe('light');
  });

  it('knows the dark that is not the evening: before the morning, after midnight, in a winter without sun', () => {
    const dublin = { center: { lat: 53.35, lng: -6.26 } };
    const at = (time: string) => duskAt(dublin, { now: Date.parse(`2027-01-18T${time}Z`), tz: 0 });
    // the quiet hours of the children end at seven, the sun comes up at half past eight
    expect(['00:10', '07:05', '08:20', '12:00'].map(at)).toEqual(['dark', 'dark', 'light', 'light']);
    const tromso = { center: { lat: 69.65, lng: 18.96 } };
    expect(duskAt(tromso, { now: Date.parse('2026-12-21T16:00Z'), tz: 60 })).toBe('dark');
  });

  it('belongs to the place of the globe, and to nothing else', () => {
    const madrid = { center: { lat: 40.4168, lng: -3.7038 } };
    const at = (time: string): { now: number; tz: number } => ({
      now: Date.parse(`2027-01-18T${time}Z`) - 3_600_000,
      tz: 60,
    });
    expect(['15:00', '18:00', '18:20', '23:59'].map((time) => duskAt(madrid, at(time)))).toEqual([
      'light',
      'soon',
      'dark',
      'dark',
    ]);
    expect(duskAt(madrid, { now: at('23:59').now + 2 * MINUTE, tz: 60 })).toBe('dark');
    for (const time of ['15:00', '18:00', '23:59']) expect(duskAt(null, at(time))).toBe('light');
  });
});

describe('how this family walks', () => {
  it('is what was chosen last, unless a grown-up has switched it off; never the live map by itself', () => {
    type Player = Parameters<typeof wayOf>[0];
    const way = (chosen: number | null, modes: Partial<Player['safety']['modes']> = {}) =>
      wayOf({
        flags: chosen === null ? {} : { 'ui:mode': chosen },
        safety: { modes: { steps: true, gps: true, stroll: true, ...modes } } as Player['safety'],
      });
    expect(way(null)).toBe('steps');
    expect([0, 1, 2].map((chosen) => way(chosen)).sort()).toEqual(['gps', 'steps', 'stroll']);
    expect(way(null, { steps: false })).toBe('stroll');
    expect(way(null, { steps: false, stroll: false })).toBe('steps');
  });
});
