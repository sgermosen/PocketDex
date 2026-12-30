import type { LatLng } from '@game/core';
import { distance, HOUR, project } from '@game/core';
import { beforeEach, describe, expect, it } from 'vitest';
import type { GpsFix } from '../src/contracts/services.ts';
import { diary } from '../src/services/harness/diary.ts';
import type { Simulation } from '../src/services/harness/simulation.ts';
import { createSimulation } from '../src/services/harness/simulation.ts';

/** The pretend phone proves everything else, so it has to be right itself. */
describe('the pretend phone', () => {
  const REAL = Date.parse('2026-03-09T02:10:00Z');
  let phone: Simulation;
  const between = (a: LatLng, b: LatLng): number => distance({ x: 0, y: 0 }, project(a, b));
  const localTime = (): string => new Date(phone.clock.now() + phone.clock.tz() * 60_000).toISOString();

  beforeEach(() => {
    phone = createSimulation(() => REAL);
  });

  it('wakes up in the afternoon, whenever the tests run', () => {
    for (let hour = 0; hour < 24; hour++) {
      phone = createSimulation(() => REAL + hour * HOUR);
      expect(localTime(), `${hour} hours later`).toMatch(/T1[45]:/);
      expect(Math.abs(phone.clock.tz()), `${hour} hours later`).toBeLessThanOrEqual(12 * 60);
    }
  });

  it('moves clock, steps, compass and position together', async () => {
    const steps: number[] = [];
    const fixes: GpsFix[] = [];
    let heading = -1;
    phone.stride(0.5);
    phone.steps.watch((s) => steps.push(s.steps));
    phone.location.watch((fix) => fixes.push(fix));
    phone.compass.watch((h) => {
      heading = h;
    });
    const before = phone.clock.now();
    const home = phone.whereabouts();
    await phone.walk(130, 90);
    expect(steps.reduce((sum, n) => sum + n, 0)).toBe(260);
    expect(heading).toBe(90);
    // 1.3 metres a second
    expect(Math.round((phone.clock.now() - before) / 1000)).toBeCloseTo(100, -1);
    expect(between(home, phone.whereabouts())).toBeCloseTo(130, 0);
    expect(phone.whereabouts().lat).toBeCloseTo(home.lat, 9);
    expect(fixes.at(-1)).toMatchObject({ speed: 0 });
  });

  it('can be stopped', async () => {
    const home = phone.whereabouts();
    const walk = phone.walk(100_000);
    await new Promise((done) => setTimeout(done, 5));
    phone.stop();
    await walk;
    expect(between(home, phone.whereabouts())).toBeLessThan(100_000);
  });

  it('travels through time, and only forwards when it is told an hour', () => {
    phone.setTime('19:30');
    expect(localTime()).toContain('T19:30');
    const evening = phone.clock.now();
    phone.setTime('08:00');
    expect(localTime()).toContain('T08:00');
    expect(phone.clock.now()).toBeGreaterThan(evening);
    phone.setTime('2026-10-31T17:00');
    expect(localTime()).toContain('2026-10-31T17:00');
    phone.setTime('2027-08-02T10:00+02:00');
    expect(localTime()).toContain('2027-08-02T10:00');
    expect(new Date(phone.clock.now()).toISOString()).toContain('2027-08-02T08:00');
    expect(() => phone.setTime('tomorrow')).toThrow(/Not a time/);
  });

  it('asks for permissions like a real one', async () => {
    phone.setPermission('steps', 'unasked');
    expect(await phone.steps.status()).toBe('unasked');
    expect(await phone.steps.request()).toBe('granted');
    phone.setPermission('steps', 'denied');
    expect(await phone.steps.request()).toBe('denied');
    // Android after a first "no"
    phone.setPermission('steps', 'unasked', 'unasked');
    expect(await phone.steps.request()).toBe('unasked');
    expect(await phone.steps.status()).toBe('unasked');
    // who has answered for good is not asked, so only the two others were questions
    expect(diary.asked.splice(0)).toEqual(['steps', 'steps']);
  });
});
