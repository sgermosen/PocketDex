import type { LatLng, Vec2 } from '@game/core';
import { BALANCE, Rng, distance, unproject } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { WalkStep } from '../src/index.ts';
import { GpsWalker, StepWalker, StrollWalker, buildGlobeMap, emptyGlobeMap, walkable } from '../src/index.ts';
import { groundOf } from '../src/map/ground.ts';
import { makeTown, packsOf } from './town.ts';

const center: LatLng = { lat: 40.4168, lng: -3.7038 };
const globe = { center, radiusM: 800, salt: 'AAECAwQFBgcICQoLDA0ODw' };
const map = buildGlobeMap(globe, packsOf(makeTown(800), center, 800));
const ground = groundOf(map);

interface Track {
  /** Metres per second at a second. */
  speed: (second: number) => number;
  seconds: number;
  /** Standard deviation of the position error on each axis. */
  sigma: number;
  /** Seconds after which the error has forgotten itself. */
  tau: number;
  /** Does the phone measure its speed? */
  doppler?: boolean;
  every?: number;
  /** Turns of 90 degrees every minute instead of gentle bends. */
  corners?: boolean;
}

/** A synthetic phone with the slowly changing error of real satellites and some wild mistakes. */
function walkWithPhone(seed: number, o: Track): { truth: number; meters: number; ms: number; fast: number; steps: WalkStep[] } {
  const rng = new Rng(seed);
  const gauss = (): number => Math.sqrt(-2 * Math.log(rng.next() + 1e-12)) * Math.cos(2 * Math.PI * rng.next());
  const walker = new GpsWalker(map);
  const keep = Math.exp(-1 / o.tau);
  let [ex, ey, x, y, truth] = [o.sigma * gauss(), o.sigma * gauss(), 0, 0, 0];
  let direction = rng.range(0, 6.28);
  const steps: WalkStep[] = [];
  for (let t = 0; t < o.seconds; t++) {
    const v = o.speed(t);
    if (t % 60 === 0) direction += o.corners ? (rng.chance(0.5) ? 1 : -1) * (Math.PI / 2) : rng.range(-1, 1);
    x += v * Math.cos(direction);
    y += v * Math.sin(direction);
    truth += v;
    ex = keep * ex + Math.sqrt(1 - keep * keep) * o.sigma * gauss();
    ey = keep * ey + Math.sqrt(1 - keep * keep) * o.sigma * gauss();
    let accuracyM = o.sigma * 1.5 * rng.range(0.8, 1.25);
    let [wx, wy] = [0, 0];
    if (rng.chance(0.004)) {
      [wx, wy] = [120 * gauss(), 120 * gauss()];
      if (rng.chance(0.7)) accuracyM = 90;
    }
    if (t % (o.every ?? 1)) continue;
    const speed = o.doppler ? Math.max(0, v + 0.25 * gauss()) * (v ? 1 : 0.3) : undefined;
    const step = walker.push({ ...unproject(center, { x: x + ex + wx, y: y + ey + wy }), accuracyM, speed, t: t * 1000 });
    if (step) steps.push(step);
  }
  const sum = (of: (s: WalkStep) => number): number => steps.reduce((n, s) => n + of(s), 0);
  return { truth, meters: sum((s) => s.meters), ms: sum((s) => s.ms), fast: sum((s) => Number(s.tooFast)) / steps.length, steps };
}

const many = (n: number, o: Track): Array<ReturnType<typeof walkWithPhone>> => Array.from({ length: n }, (_, i) => walkWithPhone(i * 97 + 5, o));
const share = (runs: Array<{ truth: number; meters: number }>): number => runs.reduce((n, r) => n + r.meters, 0) / runs.reduce((n, r) => n + r.truth, 0);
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
      expect(Math.abs(share(many(16, { ...noise, doppler: true, seconds: 1800, speed: () => 0.6 })) - 1)).toBeLessThan(0.05);
      expect(Math.abs(share(many(16, { ...noise, doppler: true, seconds: 1800, speed: (t) => (t % 180 < 90 ? 1 : 0) })) - 1)).toBeLessThan(0.09);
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
      const run = walkWithPhone(1, { sigma: 3, tau: 60, doppler: true, seconds: 400, speed: (t) => (t < 60 ? fast : t < 65 ? 0 : 1) });
      return run.steps.findIndex((s, i) => i > 60 && !s.tooFast) - 60;
    };
    expect(until(4.2)).toBeLessThan(15);
    expect(until(12)).toBeGreaterThan(40);
    expect(until(12)).toBeLessThan(90);
  });

  const at = (x: number, y: number, t: number, more: { accuracyM?: number; speed?: number } = {}) => ({ ...unproject(center, { x, y }), accuracyM: 6, t: t * 1000, ...more });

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
    for (const [gap, least, most] of [[20, 20, 70], [90, 75, 101]] as const) {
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

describe('StepWalker', () => {
  const stride = BALANCE.movement.strideM;
  const walk = (walker: StepWalker, n: number, headingDeg: (i: number) => number, perSecond = 2): WalkStep[] =>
    Array.from({ length: n }, (_, i) => walker.push({ steps: perSecond, headingDeg: headingDeg(i), t: (i + 1) * 1000 })!);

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
    expect(totals.map((steps, i) => walker.push({ steps, headingDeg: 0, t: i * 2000 })!.meters)).toEqual([0, 2, 0, 3, 3, 1]);
    expect(walker.push({ steps: 9, headingDeg: 0, t: 1 })).toBeNull();
  });

  it('counts nothing for a phone that is shaken like mad', () => {
    const steps = walk(new StepWalker(map, { x: 0, y: 0 }, { ageBand: 'adult' }), 60, () => 0, 9);
    expect(steps.reduce((n, s) => n + s.meters, 0)).toBe(0);
    expect(steps[59]!.tooFast).toBe(true);
  });

  it('follows the compass and does not shake with it', () => {
    const rng = new Rng(4);
    const meadow = emptyGlobeMap();
    const steps = walk(new StepWalker(meadow, { x: -20, y: 100 }, { ageBand: 'adult' }), 120, () => 90 + rng.range(-25, 25));
    const last = steps[119]!;
    expect(last.pos.x).toBeGreaterThan(130);
    const turns = steps.slice(1).map((s, i) => Math.abs(((s.headingDeg - steps[i]!.headingDeg + 540) % 360) - 180));
    expect(turns.reduce((a, b) => a + b, 0) / turns.length).toBeLessThan(9);
  });

  it('never enters a house, the river or the world outside, wherever the family really walks', () => {
    const rng = new Rng(11);
    for (let run = 0; run < 10; run++) {
      const start = map.places[rng.int(0, map.places.length - 1)]!.pos;
      const base = rng.range(0, 360);
      const walker = new StepWalker(map, start, { ageBand: 'kid' });
      let wet = 0;
      let stuck = 0;
      let last = start;
      for (let i = 1; i < 2500; i++) {
        const { pos, outside } = walker.push({ steps: 2, headingDeg: base + rng.range(-15, 15), t: i * 1000 })!;
        expect(outside).toBe(false);
        expect(Math.hypot(pos.x, pos.y)).toBeLessThanOrEqual(800);
        if (!walkable(map, pos)) wet++;
        if (i > 1 && distance(pos, last) < 0.3) stuck++;
        last = pos;
      }
      // slipping out of a closed courtyard may take a few seconds
      expect(wet).toBeLessThan(60);
      expect(stuck).toBeLessThan(10);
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

describe('StrollWalker', () => {
  const run = (walker: StrollWalker): WalkStep[] => {
    const steps: WalkStep[] = [];
    for (let s = walker.tick(100); s && steps.length < 60_000; s = walker.tick(100)) steps.push(s);
    return steps;
  };

  it('strolls to every place at a calm speed, on dry ground, not through houses', () => {
    const rng = new Rng(8);
    const walker = new StrollWalker(map, { x: 0, y: 0 });
    expect(walker.tick(100)).toBeNull();
    for (let i = 0; i < 25; i++) {
      const target = map.places[rng.int(0, map.places.length - 1)]!.pos;
      walker.goTo(target);
      const route = walker.route;
      const steps = run(walker);
      if (!steps.length) continue;
      expect(route.length).toBeGreaterThanOrEqual(4);
      expect(distance(steps[steps.length - 1]!.pos, target)).toBeLessThan(2);
      let inside = 0;
      for (const [k, s] of steps.entries()) {
        expect(s.meters).toBeLessThanOrEqual(0.2201);
        expect(s.ms).toBe(s.meters ? 100 : 0);
        if (!walkable(map, s.pos)) inside++;
        if (k) expect(distance(s.pos, steps[k - 1]!.pos)).toBeLessThan(0.23);
      }
      expect(inside / steps.length).toBeLessThan(0.03);
    }
    expect(walker.route).toEqual([]);
  });

  it('uses the pavement, not the road for cars', () => {
    const walker = new StrollWalker(map, map.places.find((p) => p.pos.x < -300 && p.pos.y > 200)!.pos);
    walker.goTo(map.places.find((p) => p.pos.x > 300 && p.pos.y > 250)!.pos);
    const steps = run(walker);
    const onRoad = steps.filter((s) => ground.onRoad(s.pos.x, s.pos.y, -1.2)).length;
    expect(steps.length).toBeGreaterThan(2000);
    // crossings only
    expect(onRoad / steps.length).toBeLessThan(0.15);
  });

  it('takes the bridge', () => {
    const walker = new StrollWalker(map, { x: 0, y: -80 });
    walker.goTo({ x: 60, y: -260 });
    for (const s of run(walker)) if (ground.water.inside(s.pos.x, s.pos.y)) expect(ground.onRoad(s.pos.x, s.pos.y, 0.6, () => true)).toBe(true);
  });

  it('is not irritated by a tap on a house, in the river, outside or on the figure itself', () => {
    const walker = new StrollWalker(map, { x: 0, y: 0 });
    for (const target of [{ x: 5000, y: 0 }, { x: 0, y: -165 }, { x: map.buildings[40]!.p[0]! + 3, y: map.buildings[40]!.p[1]! + 3 }]) {
      walker.goTo(target);
      const steps = run(walker);
      expect(walkable(map, steps[steps.length - 1]!.pos)).toBe(true);
    }
    const here = new StrollWalker(map, { x: 0, y: 0 });
    here.goTo({ x: 0.5, y: 0.5 });
    expect(here.tick(100)).toBeNull();
  });

  it('changes its mind at once and can be stopped', () => {
    const walker = new StrollWalker(map, { x: 0, y: 0 });
    walker.goTo({ x: 300, y: 0 });
    for (let i = 0; i < 200; i++) walker.tick(100);
    walker.goTo({ x: -200, y: 0 });
    const steps = run(walker);
    expect(steps[steps.length - 1]!.pos.x).toBeLessThan(-190);
    walker.goTo({ x: 300, y: 0 });
    walker.stop();
    expect(walker.tick(100)).toBeNull();
  });

  it('finds ways fast', () => {
    const walker = new StrollWalker(map, { x: -400, y: 300 });
    const start = Date.now();
    for (let i = 0; i < 10; i++) walker.goTo({ x: 400, y: -300 + i });
    expect((Date.now() - start) / 10).toBeLessThan(60);
  });

  it('walks straight across the meadow', () => {
    const meadow = emptyGlobeMap();
    const walker = new StrollWalker(meadow, { x: 0, y: 0 });
    walker.goTo({ x: 25, y: 10 });
    expect(walker.route).toHaveLength(4);
    const steps = run(walker);
    expect(steps.reduce((n, s) => n + s.meters, 0)).toBeCloseTo(Math.hypot(25, 10), 0);
  });
});
