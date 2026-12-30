/** Scatters the decoration of a globe: every phone of the family gets the same places. */

import type { PropSpec, Vec2 } from '@game/core';
import { hash32, Rng } from '@game/core';
import { hypot } from '../geometry/lines.ts';
import { centreOf, orientedBox } from '../geometry/rings.ts';
import type { Ground } from '../map/ground.ts';
import { groundOf } from '../map/ground.ts';
import { heightOn, WATER_Z } from '../map/relief.ts';
import type { GlobeMap, PropPlacement } from '../types.ts';
import { TREE_SHARE } from './garden.ts';
import { CHUNK_M } from './plan.ts';
import { spotsIn } from './scatter.ts';
import { toyHeight } from './toy.ts';
import { waysideSteps } from './wayside.ts';

type Where = PropSpec['on'];

/** A globe of 800 m gets about 420. The scene shows only the ones around the player. */
const MOST_PER_KM2 = 210;
/** Share of the free spots that get a prop. */
const SHARE = { green: 0.2, pavement: 0.24 } as const;
/** Free space between two props, in addition to their size. */
const APART_M = 6;
const WATER_CELL_M = 34;
const ROOF_SHARE = 0.05;
/** Props on the edge stand on the raised rim. */
const EDGE_IN_M = 3.5;
const EDGE_EVERY_M = 34;

interface Candidate extends Vec2 {
  on: Where;
  y3: number;
  seed: number;
  /** Direction to turn the front to, in degrees. */
  yaw?: number;
}

export const mostProps = (radiusM: number): number => Math.round((Math.PI * radiusM * radiusM * MOST_PER_KM2) / 1e6);

/** Every step is a small piece of work, so that the caller can pause in between. */
export function* propSteps(
  map: GlobeMap,
  specs: readonly PropSpec[],
  most = mostProps(map.radiusM),
): Generator<void, PropPlacement[]> {
  const ground = groundOf(map);
  const byPlace = new Map<Where, PropSpec[]>();
  for (const s of specs) if (s.weight > 0) byPlace.set(s.on, [...(byPlace.get(s.on) ?? []), s]);
  const candidates: Candidate[] = [];
  for (const on of byPlace.keys()) {
    if (on === 'green' || on === 'pavement') candidates.push(...(yield* spots(ground, on)));
    else candidates.push(...(on === 'water' ? afloat(ground) : on === 'roof' ? roofs(ground) : edge(ground)));
    yield;
  }

  // the seed decides who comes first, so that a full globe loses props evenly
  candidates.sort((a, b) => a.seed - b.seed || a.x - b.x || a.y - b.y);
  yield;
  const cell = 24;
  const taken = new Map<string, PropPlacement[]>();
  const out: PropPlacement[] = yield* waysideSteps(ground, specs);
  for (const prop of out) {
    const key = `${Math.floor(prop.pos.x / cell)}:${Math.floor(prop.pos.y / cell)}`;
    taken.set(key, [...(taken.get(key) ?? []), prop]);
  }
  let tried = 0;
  for (const c of candidates) {
    if (out.length >= most) break;
    if (++tried % 100 === 0) yield;
    const rng = new Rng(c.seed);
    const spec = rng.weighted(byPlace.get(c.on)!.map((s) => [s, s.weight] as const));
    const size = rng.range(spec.size[0], spec.size[1]);
    const [i, j] = [Math.floor(c.x / cell), Math.floor(c.y / cell)];
    let free = true;
    for (let v = j - 1; v <= j + 1 && free; v++) {
      for (let u = i - 1; u <= i + 1 && free; u++)
        free = !taken
          .get(`${u}:${v}`)
          ?.some((o) => hypot(o.pos.x - c.x, o.pos.y - c.y) < APART_M + (o.size + size) / 2);
    }
    if (!free) continue;
    const prop: PropPlacement = {
      id: spec.id,
      pos: { x: c.x, y: c.y },
      y: c.y3,
      yaw: Math.round(c.yaw ?? rng.range(0, 360)),
      size: Math.round(size * 100) / 100,
    };
    taken.set(`${i}:${j}`, [...(taken.get(`${i}:${j}`) ?? []), prop]);
    out.push(prop);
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

function* spots(ground: Ground, on: 'green' | 'pavement'): Generator<void, Candidate[]> {
  const out: Candidate[] = [];
  const n = Math.ceil((ground.radiusM - CHUNK_M / 2) / CHUNK_M);
  for (let row = -n; row <= n; row++) {
    for (let column = -n; column <= n; column++) {
      for (const s of spotsIn(ground, column * CHUNK_M - CHUNK_M / 2, row * CHUNK_M - CHUNK_M / 2, CHUNK_M, on)) {
        if (s.roll < TREE_SHARE[on] || s.roll > TREE_SHARE[on] + SHARE[on]) continue;
        const turn = s.street ? { yaw: yawTo(s.street.x - s.x, s.street.y - s.y) } : {};
        out.push({ x: s.x, y: s.y, on, y3: heightOn(ground, s.x, s.y), seed: s.seed, ...turn });
      }
      yield;
    }
  }
  return out;
}

function afloat(ground: Ground): Candidate[] {
  const out: Candidate[] = [];
  const seed = hash32(ground.map.globe.salt, 'afloat');
  const n = Math.ceil(ground.radiusM / WATER_CELL_M);
  for (let j = -n; j < n; j++) {
    for (let i = -n; i < n; i++) {
      const rng = new Rng(hash32(seed, i, j));
      const [x, y] = [(i + rng.range(0.1, 0.9)) * WATER_CELL_M, (j + rng.range(0.1, 0.9)) * WATER_CELL_M];
      if (
        hypot(x, y) > ground.radiusM - 14 ||
        !ground.water.inside(x, y) ||
        ground.water.borderDistance(x, y, 4) < 4 ||
        ground.onRoad(x, y, 4, () => true)
      )
        continue;
      out.push({ x, y, on: 'water', y3: WATER_Z, seed: rng.int(0, 2 ** 31) });
    }
  }
  return out;
}

/** Only on large flat roofs. */
function roofs(ground: Ground): Candidate[] {
  const out: Candidate[] = [];
  const seed = hash32(ground.map.globe.salt, 'roof');
  ground.map.buildings.forEach(({ p, h }, i) => {
    const rng = new Rng(hash32(seed, i));
    if (!rng.chance(ROOF_SHARE)) return;
    const box = orientedBox(p);
    if (box.halfV < 8.5) return;
    const { x, y } = centreOf(p);
    if (!ground.inHouse(x, y, 0)) return;
    out.push({
      x,
      y,
      on: 'roof',
      y3: Math.max(0, heightOn(ground, x, y)) + toyHeight(h) * 0.94 + Math.min(3, box.halfV * 0.34) * 0.9,
      seed: rng.int(0, 2 ** 31),
    });
  });
  return out;
}

function edge(ground: Ground): Candidate[] {
  const seed = hash32(ground.map.globe.salt, 'edge');
  const n = Math.max(6, Math.round((2 * Math.PI * ground.radiusM) / EDGE_EVERY_M));
  return Array.from({ length: n }, (_, k) => {
    const rng = new Rng(hash32(seed, k));
    const a = ((k + rng.range(0.15, 0.85)) / n) * 2 * Math.PI;
    const r = ground.radiusM + EDGE_IN_M + rng.range(-1, 3);
    const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
    return { x, y, on: 'edge' as const, y3: 2.2, seed: rng.int(0, 2 ** 31), yaw: yawTo(-x, -y) };
  }).filter((_, k) => new Rng(hash32(seed, k, 'here')).chance(0.55));
}
