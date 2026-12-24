import type { Vec2 } from '@game/core';
import { distance, unproject } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { WalkStep } from '../src/index.ts';
import { GpsWalker } from '../src/index.ts';
import { patient } from './clock.ts';
import { center, map } from './home.ts';
import type { Track } from './phone.ts';
import { walkWithPhone } from './phone.ts';

patient();

const many = (n: number, o: Track): Array<ReturnType<typeof walkWithPhone>> =>
  Array.from({ length: n }, (_, i) => walkWithPhone(i * 97 + 5, o));
const share = (runs: Array<{ truth: number; meters: number }>): number =>
  runs.reduce((n, r) => n + r.meters, 0) / runs.reduce((n, r) => n + r.truth, 0);
const NOISE = [
  { sigma: 3, tau: 60 },
  { sigma: 5, tau: 40 },
  { sigma: 8, tau: 30 },
];

describe('GpsWalker', () => {
  it('an hour on a table counts less than 100 m, and the figure stays calm', () => {
    for (const noise of [...NOISE, { sigma: 12, tau: 60 }, { sigma: 20, tau: 90 }]) {
      for (const doppler of [true, false]) {
        const runs = many(12, { ...noise, doppler, seconds: 3600, speed: () => 0, every: 2 });
        for (const r of runs) expect(r.meters).toBeLessThan(100);
        expect(runs.reduce((n, r) => n + r.meters, 0) / runs.length).toBeLessThan(doppler ? 1 : 10);
        if (!doppler) continue;
        const moved = runs[0]!.steps.reduce((n, s, i, all) => n + (i ? distance(s.pos, all[i - 1]!.pos) : 0), 0);
        expect(moved).toBeLessThan(80);
      }
    }
  });

  it('measures a walk of half an hour to about 5 %', () => {
    for (const noise of NOISE) {
      for (const corners of [false, true]) {
        const measured = share(many(16, { ...noise, corners, doppler: true, seconds: 1800, speed: () => 1.1 }));
        expect(measured).toBeGreaterThan(0.96);
        expect(measured).toBeLessThan(1.02);
        const guessed = share(many(16, { ...noise, corners, seconds: 1800, speed: () => 1.1 }));
        expect(guessed).toBeGreaterThan(0.93);
        expect(guessed).toBeLessThan(1.09);
      }
    }
  });

  it('is fair to small legs: slow, with a stop every 90 seconds', () => {
    for (const noise of NOISE) {
      expect(Math.abs(share(many(16, { ...noise, doppler: true, seconds: 1800, speed: () => 0.6 })) - 1)).toBeLessThan(
        0.05,
      );
      expect(
        Math.abs(share(many(16, { ...noise, doppler: true, seconds: 1800, speed: (t) => (t % 180 < 90 ? 1 : 0) })) - 1),
      ).toBeLessThan(0.09);
      expect(Math.abs(share(many(16, { ...noise, seconds: 1800, speed: () => 0.6 })) - 1)).toBeLessThan(0.12);
    }
  });

  it('counts nothing in a car, on a train or on a fast bicycle', () => {
    for (const speed of [() => 9, () => 30, () => 4.6, (t: number) => (t % 75 < 45 ? 8 : 0)]) {
      for (const r of many(6, { ...NOISE[1]!, doppler: true, seconds: 900, speed })) {
        expect(r.meters).toBeLessThan(40);
        expect(r.fast).toBeGreaterThan(0.95);
      }
    }
  });

  it('is calm again soon after a sprint, and only later after a vehicle', () => {
    const until = (fast: number): number => {
      const run = walkWithPhone(1, {
        sigma: 3,
        tau: 60,
        doppler: true,
        seconds: 400,
        speed: (t) => (t < 60 ? fast : t < 65 ? 0 : 1),
      });
      return run.steps.findIndex((s, i) => i > 60 && !s.tooFast) - 60;
    };
    expect(until(4.2)).toBeLessThan(15);
    expect(until(12)).toBeGreaterThan(40);
    expect(until(12)).toBeLessThan(90);
  });

  const at = (x: number, y: number, t: number, more: { accuracyM?: number; speed?: number } = {}) => ({
    ...unproject(center, { x, y }),
    accuracyM: 6,
    t: t * 1000,
    ...more,
  });

  it('an exact line gives exact metres and matching time', () => {
    const walker = new GpsWalker(map);
    const steps: WalkStep[] = [];
    for (let t = 0; t <= 600; t += 2) steps.push(walker.push(at(t * 1.2 - 360, 0, t, { speed: 1.2 }))!);
    const meters = steps.reduce((n, s) => n + s.meters, 0);
    const ms = steps.reduce((n, s) => n + s.ms, 0);
    expect(meters).toBeGreaterThan(700);
    expect(meters).toBeLessThanOrEqual(721);
    expect(meters / (ms / 1000)).toBeCloseTo(1.2, 1);
    for (const s of steps) expect(s.ms > 0).toBe(s.meters > 0);
    const last = steps[steps.length - 1]!;
    expect(distance(last.pos, { x: 360, y: 0 })).toBeLessThan(6);
    expect(Math.abs(last.headingDeg - 90)).toBeLessThan(5);
  });

  it('ignores bad fixes and a single jump', () => {
    const walker = new GpsWalker(map);
    walker.push(at(0, 0, 0));
    expect(walker.push(at(0, 0, 1, { accuracyM: 80 }))).toBeNull();
    expect(walker.push({ lat: Number.NaN, lng: 0, accuracyM: 5, t: 2000 })).toBeNull();
    expect(walker.push(at(0, 0, 0))).toBeNull();
    for (let t = 2; t < 20; t++) walker.push(at(0, 0, t));
    expect(walker.push(at(300, 200, 20))).toBeNull();
    const after = walker.push(at(1, 0, 21))!;
    expect(distance(after.pos, { x: 0, y: 0 })).toBeLessThan(3);
    expect(after.meters).toBe(0);
  });

  it('a tunnel gives no metres, but the walk goes on behind it', () => {
    // 500 m in 20 seconds was a train: calm for a while before it counts again
    for (const [gap, least, most] of [
      [20, 20, 70],
      [90, 75, 101],
    ] as const) {
      const walker = new GpsWalker(map);
      let meters = 0;
      for (let t = 0; t < 100; t++) meters += walker.push(at(t, 0, t, { speed: 1 }))!.meters;
      const before = meters;
      let where: Vec2 = { x: 0, y: 0 };
      for (let t = 0; t < 100; t++) {
        const s = walker.push(at(600 + t, 200, 100 + gap + t, { speed: 1 }));
        meters += s?.meters ?? 0;
        if (s) where = s.pos;
      }
      expect(before).toBeGreaterThan(80);
      expect(meters - before).toBeGreaterThan(least);
      expect(meters - before).toBeLessThan(most);
      expect(distance(where, { x: 699, y: 200 })).toBeLessThan(8);
    }
  });

  it('tells when the player leaves the globe; the metres still count', () => {
    const walker = new GpsWalker(map);
    let meters = 0;
    const outside: boolean[] = [];
    for (let t = 0; t < 300; t++) {
      const s = walker.push(at(700 + t, 0, t, { speed: 1 }))!;
      meters += s.meters;
      outside.push(s.outside);
      expect(s.ring).toBe(2);
    }
    expect(outside[50]).toBe(false);
    expect(outside[299]).toBe(true);
    expect(outside.filter((v, i) => i && v !== outside[i - 1]).length).toBe(1);
    expect(meters).toBeGreaterThan(280);
  });
});
