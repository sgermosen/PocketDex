import { BALANCE, distance, Rng } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { WalkStep } from '../src/index.ts';
import { emptyGlobeMap, StepWalker, walkable } from '../src/index.ts';
import { patient } from './clock.ts';
import { map } from './home.ts';

patient();

describe('StepWalker', () => {
  const stride = BALANCE.movement.strideM;
  const walk = (walker: StepWalker, n: number, headingDeg: (i: number) => number, perSecond = 2): WalkStep[] =>
    Array.from(
      { length: n },
      (_, i) => walker.push({ steps: perSecond, headingDeg: headingDeg(i), t: (i + 1) * 1000 })!,
    );

  it('steps times step length of the age', () => {
    for (const ageBand of ['little', 'kid', 'tween', 'adult'] as const) {
      const steps = walk(new StepWalker(map, { x: 0, y: 0 }, { ageBand }), 61, () => 30);
      expect(steps.reduce((n, s) => n + s.meters, 0)).toBeCloseTo(120 * stride[ageBand], 6);
      expect(steps.reduce((n, s) => n + s.ms, 0)).toBe(60_000);
    }
    const own = walk(new StepWalker(map, { x: 0, y: 0 }, { strideM: 0.5 }), 11, () => 0);
    expect(own.reduce((n, s) => n + s.meters, 0)).toBeCloseTo(10, 6);
  });

  it('understands a running total and a pedometer that starts again', () => {
    const walker = new StepWalker(map, { x: 0, y: 0 }, { strideM: 1, total: true });
    const totals = [5000, 5002, 5002, 5005, 3, 4];
    expect(totals.map((steps, i) => walker.push({ steps, headingDeg: 0, t: i * 2000 })!.meters)).toEqual([
      0, 2, 0, 3, 3, 1,
    ]);
    expect(walker.push({ steps: 9, headingDeg: 0, t: 1 })).toBeNull();
  });

  it('goes on when somebody sets the clock of the phone back', () => {
    for (const total of [false, true]) {
      const walker = new StepWalker(map, { x: 0, y: 0 }, { strideM: 1, total });
      const push = (i: number, t: number) => walker.push({ steps: total ? i * 2 : 2, headingDeg: 0, t: t * 1000 });
      for (let i = 0; i < 30; i++) push(i, 7200 + i);
      const after = Array.from({ length: 40 }, (_, i) => push(30 + i, i));
      expect(after.slice(0, 2)).toEqual([null, null]);
      expect(after.slice(2).reduce((n, s) => n + s!.meters, 0)).toBe(74);
      expect(after[39]!.tooFast).toBe(false);
    }
  });

  it('counts nothing for a phone that is shaken like mad', () => {
    const steps = walk(new StepWalker(map, { x: 0, y: 0 }, { ageBand: 'adult' }), 60, () => 0, 9);
    expect(steps.reduce((n, s) => n + s.meters, 0)).toBe(0);
    expect(steps[59]!.tooFast).toBe(true);
  });

  it('counts every metre when a busy phone hands over the steps of several seconds at once, and never more time than has passed', () => {
    for (const ageBand of ['little', 'kid', 'adult'] as const)
      for (const [seconds, early] of [
        [3, 0],
        [4, 1],
        [7, 3],
        [12, 2],
      ] as const) {
        const walker = new StepWalker(map, { x: 0, y: 0 }, { ageBand });
        const got: WalkStep[] = [];
        const push = (steps: number, t: number) => got.push(walker.push({ steps, headingDeg: 30, t: t * 1000 })!);
        push(0, 0);
        let made = 0;
        for (let t = 0; t < 120; t += seconds + 5) {
          // the phone draws, and the first beat afterwards comes before the steps do
          push(early, t + seconds);
          push(seconds * 2 + 2 - early, t + seconds + 1);
          for (let i = 2; i <= 5; i++) push(2, t + seconds + i);
          made += (seconds + 5) * 2;
          expect(got.reduce((n, s) => n + s.ms, 0)).toBeLessThanOrEqual((t + seconds + 5) * 1000);
        }
        const what = `${ageBand}, ${early} of ${seconds} seconds early`;
        expect(
          got.reduce((n, s) => n + s.meters, 0),
          what,
        ).toBeCloseTo(made * stride[ageBand], 6);
        expect(got.some((s) => s.tooFast)).toBe(false);
      }
  });

  it('counts the steps of the first sample when it knows since when they were counted', () => {
    const first = { steps: 5, headingDeg: 200, t: 14_000 };
    const knows = new StepWalker(map, { x: 0, y: 0 }, { strideM: 0.6, since: 10_000 }).push(first)!;
    expect(knows.meters).toBeCloseTo(3, 6);
    expect(knows.ms).toBe(4_000);
    // it looks where the family looks from the first moment on
    const still = new StepWalker(map, { x: 0, y: 0 }, { since: 10_000 }).push({ ...first, steps: 0 })!;
    expect(still.headingDeg).toBeCloseTo(200, 6);
    expect(new StepWalker(map, { x: 0, y: 0 }).push(first)!.meters).toBe(0);
  });

  it('saves up no time for a phone that is shaken after a rest', () => {
    const walker = new StepWalker(map, { x: 0, y: 0 }, { ageBand: 'adult' });
    const push = (steps: number, t: number) => walker.push({ steps, headingDeg: 0, t: t * 1000 })!;
    for (let t = 0; t <= 600; t++) push(0, t);
    const shaken = Array.from({ length: 60 }, (_, i) => push(9, 601 + i));
    // what could have been walked in the last twenty seconds, however long the rest was
    expect(shaken.reduce((n, s) => n + s.meters, 0)).toBeLessThan(90);
    expect(shaken[59]!.tooFast).toBe(true);
  });

  it('follows the compass and does not shake with it', () => {
    const rng = new Rng(4);
    const meadow = emptyGlobeMap();
    const steps = walk(
      new StepWalker(meadow, { x: -20, y: 100 }, { ageBand: 'adult' }),
      120,
      () => 90 + rng.range(-25, 25),
    );
    const last = steps[119]!;
    expect(last.pos.x).toBeGreaterThan(130);
    const turns = steps.slice(1).map((s, i) => Math.abs(((s.headingDeg - steps[i]!.headingDeg + 540) % 360) - 180));
    expect(turns.reduce((a, b) => a + b, 0) / turns.length).toBeLessThan(9);
  });

  it('never enters a house, the river or the world outside, wherever the family really walks', () => {
    const rng = new Rng(11);
    let inside = 0;
    for (let run = 0; run < 10; run++) {
      const start = map.places[rng.int(0, map.places.length - 1)]!.pos;
      const base = rng.range(0, 360);
      const walker = new StepWalker(map, start, { ageBand: 'kid' });
      let [wet, stuck, far] = [0, 0, 0];
      let last = start;
      for (let i = 1; i < 2500; i++) {
        const { pos, outside } = walker.push({ steps: 2, headingDeg: base + rng.range(-15, 15), t: i * 1000 })!;
        far = Math.max(far, outside ? Number.POSITIVE_INFINITY : Math.hypot(pos.x, pos.y));
        if (!walkable(map, pos)) wet++;
        if (i > 1 && distance(pos, last) < 0.3) stuck++;
        last = pos;
      }
      expect(far).toBeLessThanOrEqual(800);
      expect(stuck).toBeLessThan(10);
      inside += wet;
    }
    // seven hours: once or twice it may slip out of a closed courtyard, that takes some seconds
    expect(inside).toBeLessThan(40);
  });

  it('does not cut the corners of a house, however short its steps are', () => {
    const house = { ...emptyGlobeMap(), water: [], places: [], roads: [], parks: [] };
    house.buildings = [{ h: 6, p: [-20, -20, 20, -20, 20, 20, -20, 20] }];
    for (const strideM of [0.1, 0.35, 0.7, 1.3]) {
      for (const [y, wish] of [
        [0, 90],
        [9, 96],
        [-13, 80],
        [18, 92],
      ] as const) {
        const walker = new StepWalker(house, { x: -45, y }, { strideM });
        const steps = walk(walker, Math.ceil(110 / strideM), () => wish, 1);
        expect(steps.every((s) => walkable(house, s.pos))).toBe(true);
        expect(steps[steps.length - 1]!.pos.x).toBeGreaterThan(20);
      }
    }
  });

  it('turns round softly at the edge', () => {
    const walker = new StepWalker(emptyGlobeMap(), { x: 700, y: 0 }, { ageBand: 'adult' });
    const steps = walk(walker, 400, () => 90, 2);
    const turns = steps.slice(1).map((s, i) => Math.abs(((s.headingDeg - steps[i]!.headingDeg + 540) % 360) - 180));
    expect(Math.max(...turns.slice(2))).toBeLessThan(45);
    expect(Math.max(...steps.map((s) => Math.hypot(s.pos.x, s.pos.y)))).toBeLessThan(800);
    expect(Math.min(...steps.map((s) => s.pos.x))).toBeLessThan(450);
  });

  it('comes out of a closed courtyard', () => {
    const wall = [-30, -30, 30, -30, 30, 30, -30, 30];
    const yard = [-24, -24, -24, 24, 24, 24, 24, -24];
    const block = (p: number[]) => ({ h: 9, p });
    const court = { ...emptyGlobeMap(), water: [], places: [], roads: [], parks: [] };
    // four long houses around an empty square
    court.buildings = [
      block([wall[0]!, wall[1]!, wall[2]!, wall[3]!, wall[2]!, yard[1]!, wall[0]!, yard[1]!]),
      block([-30, 24, 30, 24, 30, 30, -30, 30]),
      block([-30, -25, -24, -25, -24, 25, -30, 25]),
      block([24, -25, 30, -25, 30, 25, 24, 25]),
    ];
    const steps = walk(new StepWalker(court, { x: 0, y: 0 }, { ageBand: 'adult' }), 200, () => 45);
    expect(Math.hypot(steps[199]!.pos.x, steps[199]!.pos.y)).toBeGreaterThan(60);
  });
});
