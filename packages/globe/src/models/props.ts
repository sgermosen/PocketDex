/**
 * The decoration of a globe: every phone of the family gets the same places. Things stand in little groups, a bench and a lamp beside a tree,
 * because an even sprinkle tells no story and leaves every street empty.
 */

import type { PropSpec, Vec2 } from '@game/core';
import { hash32, Rng } from '@game/core';
import { hypot } from '../geometry/lines.ts';
import { centreOf, signedArea } from '../geometry/rings.ts';
import type { Ground } from '../map/ground.ts';
import { groundOf, ROAD_HALF_M } from '../map/ground.ts';
import { heightOn, WATER_Z, WELL_PLAZA_M } from '../map/relief.ts';
import type { GlobeMap, PropPlacement } from '../types.ts';
import { TREE_SHARE } from './garden.ts';
import { Crowd, HALF_WIDTH, isTreeWithin } from './groups.ts';
import { roofTopOf } from './house.ts';
import { CHUNK_M } from './plan.ts';
import { KERB_M, mayStand, spotsIn } from './scatter.ts';
import { siteOf } from './town.ts';
import { waysideSteps } from './wayside.ts';

type Where = PropSpec['on'];
type OnLand = 'green' | 'pavement';

/** A town of 800 m gets about 1000. The scene shows only the ones around the player, and small ones only from close by (`nearby.ts` of the app). */
const MOST_PER_KM2 = 500;
/** The invented meadow has no streets and no houses that hide anything. */
const MOST_IN_MEADOW = 330;
/** Share of the free spots with a group. */
const SHARE: Record<OnLand, number> = { green: 0.2, pavement: 0.24 };
/** Share of the spots with a tree that has a group around it. */
const AROUND_TREE: Record<OnLand, number> = { green: 0.1, pavement: 0.14 };
/** Half of the room that a tree beside a way needs: its trunk, and air below the crown. */
const TREE_HALF_M = 1.3;
/** Things of a group nearly touch. */
const TOGETHER_M: [least: number, most: number] = [0.4, 1.3];
const MEMBERS: Record<Where, [least: number, most: number]> = {
  green: [2, 3],
  pavement: [2, 2],
  water: [1, 2],
  roof: [1, 1],
  edge: [1, 1],
};
/** The smaller, the sooner it has its turn. There is room for a roof or a pond only here and there, and beside a way everybody comes by. */
const TURN: Record<Where, number> = { edge: 0, water: 0.02, roof: 0.02, pavement: 0.4, green: 1 };
/** Free space between two groups, in addition to the size of their things. */
const APART_M = 6;
/** So close to one of its kind a thing is chosen this much more rarely. Never at all would make whatever is meant to be common as rare as the rest. */
const TWINS_APART_M = 24;
const TWIN_SHARE = 0.25;
const TREE_FREE_M = 1.2;
const WATER_CELL_M = 34;
/** Boats stay so far away from the shore. */
const AFLOAT_M = 4;

/** Share of the houses with something on their roof, how far apart, and on how large a house at least. */
const ROOF_SHARE = 0.3;
const ROOFS_APART_M = 42;
const ROOF_M2 = 60;
/** Whatever stands on a ridge reaches a little into the roof, as a chimney does. In shares of its height. */
const SUNK = 0.14;

/** Things on the edge stand on the raised rim, all of them behind the misty wall: from the wall to the front of the thing. */
const BEHIND_EDGE_M: [least: number, most: number] = [0.8, 2.8];
const EDGE_Z = 2.1;
const EDGE_EVERY_M = 34;

interface Candidate extends Vec2 {
  on: Where;
  z: number;
  seed: number;
  /** Direction to turn the front to, in degrees. */
  yaw?: number;
  /** A tree stands in the middle, and the group around it. */
  tree?: boolean;
}

const mostOn = ({ radiusM, openLand }: Ground): number =>
  Math.round((Math.PI * radiusM * radiusM * (openLand ? MOST_IN_MEADOW : MOST_PER_KM2)) / 1e6);

/** Every step is a small piece of work, so that the caller can pause in between. */
export function* propSteps(
  map: GlobeMap,
  specs: readonly PropSpec[],
  limit?: number,
): Generator<void, PropPlacement[]> {
  const ground = groundOf(map);
  const most = limit ?? mostOn(ground);
  const byPlace = new Map<Where, PropSpec[]>();
  for (const s of specs) if (s.weight > 0) byPlace.set(s.on, [...(byPlace.get(s.on) ?? []), s]);
  const candidates: Candidate[] = [];
  for (const on of byPlace.keys()) {
    if (on === 'green' || on === 'pavement') candidates.push(...(yield* spots(ground, on)));
    else candidates.push(...(on === 'water' ? afloat(ground) : on === 'roof' ? yield* roofs(ground) : edge(ground)));
    yield;
  }

  // The seed decides who comes first, so that a full globe loses groups evenly: most of them where no walk leads
  const turn = ({ on, seed }: Candidate): number => seed * TURN[on];
  candidates.sort((a, b) => turn(a) - turn(b) || a.x - b.x || a.y - b.y);
  yield;
  const down = new Crowd(yield* waysideSteps(ground, specs));
  const up = new Crowd();
  const out = [...down.all];
  let tried = 0;
  for (const c of candidates) {
    // the ways of a small invented meadow alone may need all the room, and its edge would be bare
    if (out.length >= most && c.on !== 'edge') break;
    if (++tried % 40 === 0) yield;
    const crowd = c.on === 'roof' ? up : down;
    for (const prop of groupAt(ground, c, byPlace.get(c.on)!, crowd)) {
      crowd.add(prop);
      if (out.length < most || c.on === 'edge') out.push(prop);
    }
  }
  return out;
}

export function propPlacements(map: GlobeMap, specs: readonly PropSpec[], most?: number): PropPlacement[] {
  const steps = propSteps(map, specs, most);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

/** Yaw 0 looks to the south (+z); compass direction of the front in map axes. */
const yawTo = (dx: number, dy: number): number => ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;

/** The things that stand together here, the first one in the middle. Nothing, when others stand too close. */
function groupAt(ground: Ground, c: Candidate, specs: readonly PropSpec[], crowd: Crowd): PropPlacement[] {
  const rng = new Rng(c.seed);
  const group: PropPlacement[] = [];
  const apart = c.on === 'roof' ? ROOFS_APART_M : APART_M;
  /** Everybody else keeps away, but the things of a group only do not stand inside each other. */
  const isFree = (pos: Vec2, size: number): boolean =>
    !crowd.some(pos, apart + size + 8, (o, away) => away < apart + (o.size + size) / 2) &&
    group.every((o) => hypot(o.pos.x - pos.x, o.pos.y - pos.y) >= (o.size + size) * HALF_WIDTH + TOGETHER_M[0]);
  const choose = (at: Vec2): PropSpec => {
    const others = specs.filter((s) => !group.some((o) => o.id === s.id));
    const pool = others.length ? others : specs;
    const twin = ({ id }: PropSpec): boolean => crowd.some(at, TWINS_APART_M, (o) => o.id === id);
    return rng.weighted(pool.map((s) => [s, twin(s) ? s.weight * TWIN_SHARE : s.weight] as const));
  };
  const put = (spec: PropSpec, size: number, pos: Vec2, z: number, yaw: number): void => {
    group.push({ id: spec.id, pos, y: z, yaw: Math.round(yaw) % 360, size: Math.round(size * 100) / 100 });
  };

  const members = rng.int(...MEMBERS[c.on]);
  if (!c.tree) {
    const spec = choose(c);
    const size = rng.range(spec.size[0], spec.size[1]);
    const [pos, z] = c.on === 'edge' ? [outwards(ground, c, size, rng), c.z] : [{ x: c.x, y: c.y }, c.z];
    if (!isFree(pos, size) || (isOnLand(c.on) && isInTree(ground, pos, size))) return [];
    put(spec, size, pos, c.on === 'roof' ? z - size * SUNK : z, c.yaw ?? facing(ground, pos, rng));
  }
  if (c.on === 'roof' || c.on === 'edge') return group;

  const middle = { x: c.x, y: c.y, half: c.tree ? TREE_HALF_M : group[0]!.size * HALF_WIDTH };
  const turn = rng.range(0, 6.28);
  // beside a street the next one stands on this side or on that one, on a lawn all around
  for (let k = 0; group.length < members && k < (c.on === 'pavement' ? 4 : 9); k++) {
    const spec = choose(middle);
    const size = rng.range(spec.size[0], spec.size[1]);
    const away = middle.half + size * HALF_WIDTH + rng.range(...TOGETHER_M);
    const pos =
      c.on === 'pavement'
        ? alongKerb(ground, middle, k % 2 ? -away : away)
        : { x: middle.x + Math.cos(turn + k * 2.4) * away, y: middle.y + Math.sin(turn + k * 2.4) * away };
    if (!pos || !isFree(pos, size) || !canStand(ground, pos, c.on, size)) continue;
    const z = c.on === 'water' ? WATER_Z : heightOn(ground, pos.x, pos.y);
    put(spec, size, pos, z, c.on === 'pavement' ? toStreet(ground, pos) : facing(ground, pos, rng));
  }
  // a tree with a single thing is no group, but better than nothing
  return group;
}

const isOnLand = (on: Where): on is OnLand => on === 'green' || on === 'pavement';
const isInTree = (ground: Ground, pos: Vec2, size: number): boolean =>
  isTreeWithin(ground, pos, TREE_FREE_M + size * 0.3);

/** Is the ground right for one more thing of a group? The first one stands on a spot that was looked at already. */
function canStand(ground: Ground, pos: Vec2, on: OnLand | 'water', size: number): boolean {
  if (on === 'water') return floats(ground, pos.x, pos.y);
  return mayStand(ground, pos.x, pos.y, on) && !isInTree(ground, pos, size);
}

const besideStreet = (ground: Ground, { x, y }: Vec2) =>
  ground.nearestRoad(x, y, 12, (c) => ground.openLand || c !== 'path');

/** So many metres further along the same street, on the same side. */
function alongKerb(ground: Ground, from: Vec2, metres: number): Vec2 | null {
  const road = besideStreet(ground, from);
  if (!road) return null;
  const next = besideStreet(ground, { x: from.x + road.ux * metres, y: from.y + road.uy * metres });
  if (!next || next.c !== road.c) return null;
  const [dx, dy] = [from.x + road.ux * metres - next.x, from.y + road.uy * metres - next.y];
  const side = dx * -next.uy + dy * next.ux < 0 ? -1 : 1;
  const off = (ROAD_HALF_M[next.c] + KERB_M) * side;
  return { x: next.x - next.uy * off, y: next.y + next.ux * off };
}

function toStreet(ground: Ground, pos: Vec2): number {
  const road = besideStreet(ground, pos);
  return road ? yawTo(road.x - pos.x, road.y - pos.y) : 0;
}

/** The front looks to whoever comes along, never quite the same way. */
function facing(ground: Ground, pos: Vec2, rng: Rng): number {
  const way = ground.nearestRoad(pos.x, pos.y, 45);
  return way ? (yawTo(way.x - pos.x, way.y - pos.y) + rng.range(-40, 40) + 360) % 360 : rng.range(0, 360);
}

function* spots(ground: Ground, on: OnLand): Generator<void, Candidate[]> {
  const out: Candidate[] = [];
  const n = Math.ceil((ground.radiusM - CHUNK_M / 2) / CHUNK_M);
  for (let row = -n; row <= n; row++) {
    for (let column = -n; column <= n; column++) {
      for (const s of spotsIn(ground, column * CHUNK_M - CHUNK_M / 2, row * CHUNK_M - CHUNK_M / 2, CHUNK_M, on)) {
        const tree = s.roll < AROUND_TREE[on];
        if (!tree && (s.roll < TREE_SHARE[on] || s.roll > TREE_SHARE[on] + SHARE[on])) continue;
        const turn = s.street ? { yaw: yawTo(s.street.x - s.x, s.street.y - s.y) } : {};
        out.push({ x: s.x, y: s.y, on, z: heightOn(ground, s.x, s.y), seed: s.seed, tree, ...turn });
      }
      yield;
    }
  }
  return out;
}

const floats = (ground: Ground, x: number, y: number): boolean =>
  hypot(x, y) <= ground.radiusM - 14 &&
  ground.water.inside(x, y) &&
  ground.water.borderDistance(x, y, AFLOAT_M) >= AFLOAT_M &&
  !ground.onRoad(x, y, 4, () => true);

function afloat(ground: Ground): Candidate[] {
  const out: Candidate[] = [];
  const seed = hash32(ground.map.globe.salt, 'afloat');
  const n = Math.ceil(ground.radiusM / WATER_CELL_M);
  for (let j = -n; j < n; j++) {
    for (let i = -n; i < n; i++) {
      const rng = new Rng(hash32(seed, i, j));
      const [x, y] = [(i + rng.range(0.1, 0.9)) * WATER_CELL_M, (j + rng.range(0.1, 0.9)) * WATER_CELL_M];
      if (floats(ground, x, y)) out.push({ x, y, on: 'water', z: WATER_Z, seed: rng.int(0, 2 ** 31) });
    }
  }
  return out;
}

/** In the middle of a roof that everybody sees from the street. */
function* roofs(ground: Ground): Generator<void, Candidate[]> {
  const out: Candidate[] = [];
  const seed = hash32(ground.map.globe.salt, 'roof');
  for (const [i, { p, h }] of ground.map.buildings.entries()) {
    if (i % 100 === 99) yield;
    const rng = new Rng(hash32(seed, i));
    if (!rng.chance(ROOF_SHARE) || Math.abs(signedArea(p)) < ROOF_M2 || stepsBack(ground, p)) continue;
    const site = siteOf(ground, p, h, centreOf(p));
    const top = roofTopOf(site);
    if (!top || hypot(top.x, top.y) > ground.radiusM - 10) continue;
    out.push({ ...top, on: 'roof', seed: rng.int(0, 2 ** 31), yaw: yawTo(...alongRidge(site)) });
  }
  return out;
}

/** Across the ridge, to the side of the street. */
function alongRidge({ box, toStreet: [x, y] }: ReturnType<typeof siteOf>): [number, number] {
  const side = -box.uy * x + box.ux * y < 0 ? -1 : 1;
  return [-box.uy * side, box.ux * side];
}

/** A house so close to a way is drawn smaller than it is, or not at all: nobody knows here how high its roof will be. */
function stepsBack(ground: Ground, p: readonly number[]): boolean {
  for (let i = 0; i < p.length; i += 2) {
    const [x, y] = [p[i]!, p[i + 1]!];
    const [mx, my] = [(x + p[(i + 2) % p.length]!) / 2, (y + p[(i + 3) % p.length]!) / 2];
    if (ground.onRoad(x, y, 1.6, () => true) || ground.onRoad(mx, my, 1.6, () => true)) return true;
    if (ground.wells.some((w) => hypot(w.x - x, w.y - y) < WELL_PLAZA_M + 1.6)) return true;
  }
  return false;
}

function edge(ground: Ground): Candidate[] {
  const seed = hash32(ground.map.globe.salt, 'edge');
  const n = Math.max(6, Math.round((2 * Math.PI * ground.radiusM) / EDGE_EVERY_M));
  return Array.from({ length: n }, (_, k) => {
    const rng = new Rng(hash32(seed, k));
    const a = ((k + rng.range(0.15, 0.85)) / n) * 2 * Math.PI;
    const [x, y] = [Math.cos(a) * ground.radiusM, Math.sin(a) * ground.radiusM];
    return { x, y, on: 'edge' as const, z: EDGE_Z, seed: rng.int(0, 2 ** 31), yaw: yawTo(-x, -y) };
  }).filter((_, k) => new Rng(hash32(seed, k, 'here')).chance(0.55));
}

/** The larger it is, the farther away from the edge its middle has to stand. */
function outwards({ radiusM }: Ground, { x, y }: Vec2, size: number, rng: Rng): Vec2 {
  const share = (radiusM + rng.range(...BEHIND_EDGE_M) + size * HALF_WIDTH) / radiusM;
  return { x: x * share, y: y * share };
}
