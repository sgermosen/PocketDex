import { distance, Rng } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { WalkStep } from '../src/index.ts';
import { emptyGlobeMap, StrollWalker, walkable } from '../src/index.ts';
import { groundOf } from '../src/map/ground.ts';
import { patient, timed } from './clock.ts';
import { map } from './home.ts';

patient();

const ground = groundOf(map);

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
      expect(Math.max(...steps.map((s) => s.meters))).toBeLessThanOrEqual(0.2201);
      expect(steps.filter((s) => s.ms !== (s.meters ? 100 : 0))).toEqual([]);
      expect(Math.max(...steps.slice(1).map((s, k) => distance(s.pos, steps[k]!.pos)))).toBeLessThan(0.23);
      expect(steps.filter((s) => !walkable(map, s.pos)).length / steps.length).toBeLessThan(0.03);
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
    for (const s of run(walker))
      if (ground.water.inside(s.pos.x, s.pos.y)) expect(ground.onRoad(s.pos.x, s.pos.y, 0.6, () => true)).toBe(true);
  });

  it('is not irritated by a tap on a house, in the river, outside or on the figure itself', () => {
    const walker = new StrollWalker(map, { x: 0, y: 0 });
    for (const target of [
      { x: 5000, y: 0 },
      { x: 0, y: -165 },
      { x: map.buildings[40]!.p[0]! + 3, y: map.buildings[40]!.p[1]! + 3 },
    ]) {
      walker.goTo(target);
      const steps = run(walker);
      expect(walkable(map, steps[steps.length - 1]!.pos)).toBe(true);
    }
    const here = new StrollWalker(map, { x: 0, y: 0 });
    here.goTo({ x: 0.5, y: 0.5 });
    expect(here.tick(100)).toBeNull();
  });

  it('goes round a house without any road, and gives up at a moat without a bridge', () => {
    const circle = (r: number): number[] =>
      Array.from({ length: 48 }, (_, i) => r * (i % 2 ? Math.sin : Math.cos)((Math.floor(i / 2) / 24) * Math.PI * 2));
    const inner = circle(60);
    const hole = Array.from({ length: 24 }, (_, i) => [inner[46 - i * 2]!, inner[47 - i * 2]!]).flat();
    const wild = {
      ...map,
      roads: [],
      parks: [],
      water: [],
      buildings: [{ h: 6, p: [-120, -20, -80, -20, -80, 20, -120, 20] }],
    };
    const around = new StrollWalker(wild, { x: -200, y: 0 });
    around.goTo({ x: 0, y: 0 });
    const way = run(around);
    expect(distance(way[way.length - 1]!.pos, { x: 0, y: 0 })).toBeLessThan(2);
    expect(way.every((s) => walkable(wild, s.pos))).toBe(true);
    const moated = new StrollWalker({ ...wild, water: [circle(75), hole] }, { x: 200, y: 0 });
    moated.goTo({ x: 0, y: 0 });
    const steps = run(moated);
    const end = steps[steps.length - 1]!;
    expect(distance(end.pos, { x: 0, y: 0 })).toBeGreaterThan(74);
    expect(steps.reduce((n, s) => n + s.meters, 0)).toBeLessThan(300);
    expect(moated.route).toEqual([]);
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
    const ms = timed(() => {
      for (let i = 0; i < 10; i++) walker.goTo({ x: 400, y: -300 + i });
    });
    expect(ms / 10).toBeLessThan(60);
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
