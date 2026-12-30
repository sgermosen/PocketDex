/**
 * The first walk of a family without a map goes through the invented meadow. Beside its ways, close to home, stands what this globe is made
 * of: every few steps a little group, now on the left, now on the right. The same groups on every phone.
 */
import type { PropSpec, Vec2 } from '@game/core';
import { hash32, Rng } from '@game/core';
import { hypot } from '../geometry/lines.ts';
import type { Ground } from '../map/ground.ts';
import { ROAD_HALF_M } from '../map/ground.ts';
import { placesNear } from '../map/places.ts';
import { heightOn } from '../map/relief.ts';
import type { PropPlacement } from '../types.ts';
import { TREE_SHARE } from './garden.ts';
import { spotsIn } from './scatter.ts';

/** So far from home the ways are decorated. */
const REACH_M = 200;
const EVERY_M: [least: number, most: number] = [12, 18];
/** The large thing of a group: a tree of this globe, or something that otherwise stands only at the edge of the world. */
const LARGE_M = 3;
/** Nobody wants a castle in front of the way. */
const LARGEST_M = 5.2;
/** Half of the width of a thing, as a share of its height. */
const HALF_WIDTH = 0.55;
/** From the border of the way to a thing. */
const BESIDE_M = 1.3;
const FARTHEST_M = 9;
/** Close to home something stands opposite of every group as well: whoever looks across the way has turned their back to the group. */
const BOTH_SIDES_M = 95;
/** Large things alone in the middle distance, so that nobody ever looks at bare ground. */
const BEHIND_M: [least: number, most: number] = [13, 30];
const BEHIND_SHARE = 0.95;
const BEHIND_APART_M = 9;
/** Creatures, wells and children need room. */
const PLACE_FREE_M = 4.5;
const TREE_FREE_M = 2.2;
/** Two of a kind side by side look like a shop. */
const TWINS_APART_M = 18;
/** Something is in the way: a few steps on, a few steps back, or over to the other side. */
const TRIES = [
  [0, 1],
  [3, 1],
  [-3, 1],
  [0, -1],
  [3, -1],
  [-3, -1],
] as const;

interface Stop extends Vec2 {
  /** Direction of the way. */
  ux: number;
  uy: number;
  /** 1 = left of the way, -1 = right. */
  side: number;
  seed: number;
}

/** Everything has its turn before something comes again, and whoever has a twin close by lets others go first. */
function bagOf(specs: readonly PropSpec[], hasTwin: (id: string, at: Vec2) => boolean) {
  let bag: PropSpec[] = [];
  return (rng: Rng, at: Vec2): PropSpec | undefined => {
    const first = (): number => bag.findLastIndex((s) => !hasTwin(s.id, at));
    // the next round begins a little early when only twins are left
    if (first() < 0) bag = [...rng.shuffle([...specs]), ...bag];
    const next = first();
    return next < 0 ? bag.pop() : bag.splice(next, 1)[0];
  };
}

/** Every step is a small piece of work, so that the caller can pause in between. */
export function* waysideSteps(ground: Ground, specs: readonly PropSpec[]): Generator<void, PropPlacement[]> {
  const out: PropPlacement[] = [];
  if (!ground.openLand) return out;
  const dry = specs.filter((s) => s.weight > 0 && (s.on === 'green' || s.on === 'pavement' || s.on === 'edge'));
  const isLarge = (s: PropSpec): boolean => s.on === 'edge' || (s.on === 'green' && s.size[1] > LARGE_M);
  const hasTwin = (id: string, at: Vec2): boolean =>
    out.some((o) => o.id === id && hypot(o.pos.x - at.x, o.pos.y - at.y) < TWINS_APART_M);
  const [large, small] = [
    bagOf(dry.filter(isLarge), hasTwin),
    bagOf(
      dry.filter((s) => !isLarge(s)),
      hasTwin,
    ),
  ];

  const put = (spec: PropSpec, size: number, pos: Vec2, way: Vec2, rng: Rng, apart = 0): boolean => {
    const half = size * HALF_WIDTH;
    if (!isFree(ground, pos, half)) return false;
    if (out.some((o) => hypot(o.pos.x - pos.x, o.pos.y - pos.y) < Math.max(apart, o.size * HALF_WIDTH + half)))
      return false;
    // the front looks to whoever comes along, never quite the same way
    const yaw = (Math.atan2(way.x - pos.x, pos.y - way.y) * 180) / Math.PI + rng.range(-28, 28);
    out.push({
      id: spec.id,
      pos,
      y: heightOn(ground, pos.x, pos.y),
      yaw: Math.round((yaw + 360) % 360),
      size: Math.round(size * 100) / 100,
    });
    return true;
  };

  const seed = hash32(ground.map.globe.salt, 'wayside');
  const stops = [...stopsOn(ground, seed)].sort((a, b) => hypot(a.x, a.y) - hypot(b.x, b.y) || a.seed - b.seed);
  for (const stop of stops) {
    yield;
    const rng = new Rng(stop.seed);
    /** A large thing beside the way. Where it stands now, or null. */
    const stand = (side: number): { size: number; off: number; step: number; side: number } | null => {
      const spec = large(rng, beside(stop, 0, 7 * side));
      if (!spec) return null;
      const size = Math.min(LARGEST_M, rng.range(spec.size[0], spec.size[1]));
      const off = Math.min(FARTHEST_M, ROAD_HALF_M.path + BESIDE_M + size * HALF_WIDTH + rng.range(0.4, 2));
      const found = TRIES.find(([step, turn]) => put(spec, size, beside(stop, step, off * side * turn), stop, rng));
      return found ? { size, off, step: found[0], side: side * found[1] } : null;
    };
    const main = stand(stop.side);
    if (!main) continue;
    for (let n = rng.int(1, 2); n > 0; n--) {
      const spec = small(rng, stop);
      if (!spec) break;
      const high = rng.range(spec.size[0], spec.size[1]);
      // small things stand at the border of the way or around the large one
      const near =
        spec.on === 'pavement' ? ROAD_HALF_M.path + BESIDE_M + rng.range(0, 0.6) : main.off + rng.range(-1, 1.4);
      const away = (main.size + high) * HALF_WIDTH + rng.range(0.3, 1.2);
      for (const to of rng.shuffle([-1, 1, -1.7, 1.7]))
        if (put(spec, high, beside(stop, main.step + to * away, near * main.side), stop, rng)) break;
    }
    if (hypot(stop.x, stop.y) < BOTH_SIDES_M) stand(-main.side);
  }
  for (const stop of stops) {
    yield;
    const rng = new Rng(hash32(stop.seed, 'behind'));
    for (const side of [stop.side, -stop.side]) {
      const spec = rng.chance(BEHIND_SHARE) ? large(rng, beside(stop, 0, 21 * side)) : undefined;
      if (!spec) continue;
      const size = Math.min(LARGEST_M, rng.range(spec.size[0], spec.size[1]));
      for (let tries = 0; tries < 4; tries++)
        if (put(spec, size, beside(stop, rng.range(-7, 7), rng.range(...BEHIND_M) * side), stop, rng, BEHIND_APART_M))
          break;
    }
  }
  return out;
}

const beside = ({ x, y, ux, uy }: Stop, ahead: number, off: number): Vec2 => ({
  x: x + ux * ahead - uy * off,
  y: y + uy * ahead + ux * off,
});

function* stopsOn({ map }: Ground, seed: number): Generator<Stop> {
  for (const [r, { c, p }] of map.roads.entries()) {
    if (c !== 'path') continue;
    const rng = new Rng(hash32(seed, r));
    let side = rng.chance(0.5) ? 1 : -1;
    let next = rng.range(5, 9);
    let done = 0;
    for (let i = 2; i < p.length; i += 2) {
      const [ax, ay] = [p[i - 2]!, p[i - 1]!];
      const [dx, dy] = [p[i]! - ax, p[i + 1]! - ay];
      const l = hypot(dx, dy);
      for (; next <= done + l; next += rng.range(...EVERY_M)) {
        const t = (next - done) / l;
        const [x, y] = [ax + dx * t, ay + dy * t];
        side = -side;
        const stop = { x, y, ux: dx / l, uy: dy / l, side, seed: rng.int(0, 2 ** 31) };
        if (hypot(x, y) < REACH_M) yield stop;
      }
      done += l;
    }
  }
}

function isFree(ground: Ground, { x, y }: Vec2, half: number): boolean {
  const { parks, water } = ground;
  if (water.inside(x, y) || water.borderDistance(x, y, half + 1.5) < half + 1.5) return false;
  // nothing hangs over the slope of a cushion
  if (parks.borderDistance(x, y, 1.5) < 1.5) return false;
  if (ground.onRoad(x, y, Math.max(0.7, half * 0.8), () => true)) return false;
  if (placesNear(ground.map, { x, y }, PLACE_FREE_M + half * 0.6).length) return false;
  const reach = TREE_FREE_M + half * 0.6;
  for (const site of ['green', 'pavement'] as const)
    for (const s of spotsIn(ground, x - reach, y - reach, reach * 2, site))
      if (s.roll < TREE_SHARE[site] && hypot(s.x - x, s.y - y) < reach) return false;
  return true;
}
