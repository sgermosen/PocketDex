import type { Vec2 } from '@game/core';
import { distance, Rng, unproject } from '@game/core';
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
/** As the app asks for positions: at most every two seconds. */
const IN_THE_APP = { every: 2, filterM: 0 };
/** A phone that keeps quiet until it has moved by three metres. */
const QUIET = { every: 2, filterM: 3 };

const at = (x: number, y: number, t: number, more: { accuracyM?: number; speed?: number } = {}) => ({
  ...unproject(center, { x, y }),
  accuracyM: 6,
  t: t * 1000,
  ...more,
});

describe('GpsWalker', () => {
  it('an hour on a table counts less than 100 m, and the figure stays calm', () => {
    for (const noise of [...NOISE, { sigma: 12, tau: 60 }, { sigma: 20, tau: 90 }]) {
      for (const doppler of [true, false]) {
        for (const phone of [IN_THE_APP, QUIET]) {
          const runs = many(12, { ...noise, ...phone, doppler, seconds: 3600, speed: () => 0 });
          for (const r of runs) expect(r.meters).toBeLessThan(60);
          expect(runs.reduce((n, r) => n + r.meters, 0) / runs.length).toBeLessThan(doppler ? 1 : 5);
          if (!doppler) continue;
          const moved = runs[0]!.steps.reduce((n, s, i, all) => n + (i ? distance(s.pos, all[i - 1]!.pos) : 0), 0);
          expect(moved).toBeLessThan(100);
        }
      }
    }
  });

  it('is not fooled by positions that hop between radio masts, however exact the phone says they are', () => {
    for (const reach of [15, 30, 80]) {
      for (const accuracyM of [6, 12, 33]) {
        for (const { filterM } of [IN_THE_APP, QUIET]) {
          let sum = 0;
          for (let run = 0; run < 12; run++) {
            const rng = new Rng(run * 31 + 7);
            const walker = new GpsWalker(map);
            const masts = Array.from({ length: 3 }, () => ({
              x: rng.range(-reach, reach),
              y: rng.range(-reach, reach),
            }));
            let mast = masts[0]!;
            let next = 0;
            let told: Vec2 = { x: Number.POSITIVE_INFINITY, y: 0 };
            for (let t = 0; t < 3600; t += 2) {
              if (t >= next) [mast, next] = [rng.pick(masts), t + rng.range(4, 300)];
              const p = { x: mast.x + rng.range(-2, 2), y: mast.y + rng.range(-2, 2) };
              if (distance(p, told) < filterM) continue;
              told = p;
              sum += walker.push(at(p.x, p.y, t, { accuracyM }))?.meters ?? 0;
            }
          }
          expect(sum / 12).toBeLessThan(25);
        }
      }
    }
  });

  it('measures a walk as the app hears of it, and with one position every 20 seconds', () => {
    for (const noise of NOISE) {
      for (const phone of [IN_THE_APP, QUIET, { every: 20 }]) {
        const run = { ...noise, ...phone, seconds: 1800, speed: () => 1.1 };
        const measured = share(many(12, { ...run, doppler: true }));
        expect(measured).toBeGreaterThan(0.92);
        expect(measured).toBeLessThan(1.02);
        const guessed = share(many(12, run));
        expect(guessed).toBeGreaterThan(0.92);
        expect(guessed).toBeLessThan(1.1);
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

  it('goes on when somebody sets the clock of the phone back, also after a ride', () => {
    for (const speed of [1.2, 9]) {
      const walker = new GpsWalker(map);
      for (let t = 0; t < 120; t += 2) walker.push(at(t * speed - 500, 0, 7200 + t, { speed }));
      let meters = 0;
      let answers = 0;
      let last: WalkStep | null = null;
      for (let t = 0; t < 300; t += 2) {
        const step = walker.push(at(t * 1.2 - 300, 50, t, { speed: 1.2 }));
        if (step) [last, meters, answers] = [step, meters + step.meters, answers + 1];
      }
      expect(answers).toBeGreaterThan(145);
      expect(last!.tooFast).toBe(false);
      expect(meters).toBeGreaterThan(speed < 2 ? 330 : 200);
      expect(meters).toBeLessThan(361);
    }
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
