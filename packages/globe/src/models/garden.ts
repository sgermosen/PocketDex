/** Everything small that grows or lies on the ground of one chunk: trees, flowers, stepping stones, waves, road lines. */

import type { Vec2 } from '@game/core';
import { hash32, Rng } from '@game/core';
import { hypot } from '../geometry/lines.ts';
import type { Ground } from '../map/ground.ts';
import { ROAD_HALF_M } from '../map/ground.ts';
import { heightOn, RIM_M, STREET, TRAIL, WATER_Z, WELL_PLAZA_M } from '../map/relief.ts';
import { mix, tone } from './colour.ts';
import type { Layers } from './layers.ts';
import { greenShade, soilAt } from './layers.ts';
import type { Mesh } from './mesh.ts';
import { Noise } from './noise.ts';
import type { Palette } from './palette.ts';
import { offPattern, patchesIn, stitchesIn } from './pattern.ts';
import type { ChunkPlan } from './plan.ts';
import { CHUNK_M } from './plan.ts';
import { applique, bush, dash, farTree, flowers, spot, stone, tree, tuft, wave } from './plants.ts';
import type { Site, Spot } from './scatter.ts';
import { spotsIn } from './scatter.ts';

/** Share of the spots with a tree. The next ones on the roll are for props. */
export const TREE_SHARE: Record<Site, number> = { green: 0.42, pavement: 0.32, garden: 0.44 };
/** Trees grow this high beside a way, and higher with every metre they stand away from it: nobody who waits there is hidden behind a crown. */
const BESIDE_WAY_M = 2.1;
const HIGHER_PER_M = 0.36;
const FREE_SIGHT_M = 18;
/** Up to here a garden spot has a real tree, then a bush. */
const GARDEN_TREES = 0.2;
/** Triangles of a tree close to the player, and of the few right beside the player. */
const ROUND_TREE = 85;
const FULL_TREE = 190;
const BUSH = 60;
/** Farther away than this nobody counts the corners of a crown. */
const FULL_WITHIN_M = 95;
/** Triangles of one tree in the three levels of detail; close ones are simple when there are too many. */
const PLAIN_TREE = { 0: 26, 1: 20, 2: 4 } as const;
const STONE_EVERY_M = 2.6;
const STONE_APART_M = 1.75;
const DASH_EVERY_M = 7;
const FLOWER_CELL_M = 6.5;
const WAVE_CELL_M = 13;
const TUFT_CELL_M = 11;
const [STITCH_M, STITCH_EVERY_M, THREAD_M, THREAD_Z] = [1.3, 2.5, 0.26, 0.05];
/** From the middle of a way to its thread. */
const HEM_M = 1.45;
/** Half of the width of a picture on a patch. */
const PICTURE_M = 3.6;
/** Thread is too thin to be seen from farther away. */
const SEWN_WITHIN_M = 75;
const ONE_STITCH = new Rng(1);
/** A picture on a patch. */
const MOST_PER_TRIFLE = 34;
/** Farther away than this nobody misses a flower, also after a few more steps. */
const UNSEEN_M = 110;
const PER_STEP = 24;

export function* treesIn(ground: Ground, plan: ChunkPlan): Generator<void, Spot[]> {
  const out: Spot[] = [];
  for (const site of plan.detail === 2 ? (['green'] as const) : (['green', 'pavement', 'garden'] as const)) {
    let seen = 0;
    for (const s of spotsIn(ground, plan.x0, plan.y0, CHUNK_M, site)) {
      if (s.roll < TREE_SHARE[site]) out.push(s);
      if (++seen % (PER_STEP * 2) === 0) yield;
    }
    yield;
  }
  return out;
}

/** Triangles that the trees would like to have, at least and at most. */
export const treeCost = (trees: Spot[], plan: ChunkPlan): [least: number, most: number] => {
  const each = PLAIN_TREE[plan.detail];
  return [trees.length * each, trees.length * (plan.detail ? each : FULL_TREE)];
};

/** How high a tree may be at this place. */
export function highest(ground: Ground, { x, y }: Vec2): number {
  const road = ground.nearestRoad(x, y, FREE_SIGHT_M, () => true);
  if (!road) return Number.POSITIVE_INFINITY;
  return BESIDE_WAY_M + HIGHER_PER_M * Math.max(0, hypot(road.x - x, road.y - y) - ROAD_HALF_M[road.c]);
}

/** Trees close to the player get trunks and shadows; when there are too many of them the forest gets thinner. */
export function* drawTrees(
  mesh: Mesh,
  ground: Ground,
  plan: ChunkPlan,
  trees: Spot[],
  l: Layers,
  p: Palette,
  seed: number,
  room: number,
  focus: Vec2,
): Generator<void> {
  const each = PLAIN_TREE[plan.detail];
  const most = Math.max(0, Math.floor(room / each));
  // the roll is random: the smallest ones are spread evenly over the chunk
  const kept = most < trees.length ? [...trees].sort((a, b) => a.roll - b.roll).slice(0, most) : trees;
  let left = room - kept.length * each;
  const height = (x: number, y: number): number => heightOn(ground, x, y);
  const shade = greenShade(p, seed);
  let done = 0;
  for (const s of [...kept].sort((a, b) => hypot(a.x - focus.x, a.y - focus.y) - hypot(b.x - focus.x, b.y - focus.y))) {
    const rng = new Rng(s.seed);
    const z = height(s.x, s.y);
    const lawn = s.site === 'green' && ground.parks.inside(s.x, s.y);
    const size = Math.min(s.site === 'green' ? rng.range(4.6, 7) : rng.range(3.6, 4.8), highest(ground, s));
    const low = s.site === 'garden' ? s.roll > GARDEN_TREES : s.site === 'green' && !lawn && rng.chance(0.3);
    const close = plan.detail === 0 && hypot(s.x - focus.x, s.y - focus.y) < FULL_WITHIN_M;
    const full = close && left >= FULL_TREE - each;
    const rich = plan.detail === 0 && left >= ROUND_TREE - each;
    if (plan.detail === 2) farTree(mesh, s.x, s.y, z, size, rng, p);
    else if (low) {
      if (full) left -= BUSH - each;
      bush(mesh, s.x, s.y, z, rng.range(0.8, 1.35), rng, p, full);
    } else {
      if (rich) {
        left -= (full ? FULL_TREE : ROUND_TREE) - each;
        const land = soilAt(p, l, s.x, s.y);
        // beside a street the shadow would lie on the kerb
        if (s.site !== 'pavement')
          spot(mesh, s.x, s.y, size * 0.33, height, tone(lawn ? shade(s.x, s.y) : land, -0.07, 1.05));
      }
      tree(mesh, s.x, s.y, z, size, rng, p, full ? 'full' : rich ? 'round' : plan.detail ? 'ball' : 'simple');
    }
    if (++done % PER_STEP === 0) yield;
  }
}

/** What makes a way easy to read: stepping stones on footpaths, lines on large roads. Only for the closest chunks. */
export function* drawSigns(mesh: Mesh, ground: Ground, plan: ChunkPlan, l: Layers, p: Palette): Generator<void> {
  const { grid } = l;
  for (const [x, y, ux, uy] of alongRoads(ground, plan, 'major', DASH_EVERY_M)) {
    if (grid.sample(l.major, x, y) > 3.5) dash(mesh, x, y, STREET[2]![1] + 0.05, ux, uy, 2.8, 0.34, p.dash);
  }
  yield;
  let k = 0;
  const wells = ground.wells.filter(
    (w) =>
      w.x > plan.x0 - WELL_PLAZA_M &&
      w.x < plan.x0 + CHUNK_M + WELL_PLAZA_M &&
      w.y > plan.y0 - WELL_PLAZA_M &&
      w.y < plan.y0 + CHUNK_M + WELL_PLAZA_M,
  );
  // paths often run side by side: their stones must not lie on top of each other
  const laid = new Map<number, number[]>();
  const cell = (x: number, y: number): number => Math.round(x / STONE_APART_M) * 65536 + Math.round(y / STONE_APART_M);
  const put = (x: number, y: number, r: number): void => {
    // the ridge of a narrow path lies between the nodes of the grid: only its edges can be asked exactly
    if (
      grid.sample(l.trail, x, y) < 0.2 ||
      grid.sample(l.street, x, y) > -0.95 ||
      grid.sample(l.rim, x, y) < RIM_M + 2.4
    )
      return;
    for (const dx of [-1, 0, 1]) {
      for (const dy of [-1, 0, 1]) {
        const other = laid.get(cell(x + dx * STONE_APART_M, y + dy * STONE_APART_M));
        for (let i = 0; other && i < other.length; i += 2)
          if (hypot(other[i]! - x, other[i + 1]! - y) < STONE_APART_M) return;
      }
    }
    laid.set(cell(x, y), [...(laid.get(cell(x, y)) ?? []), x, y]);
    stone(mesh, x, y, TRAIL[1]![1], r, ++k * 1.7, p.stone);
  };
  for (const [x, y] of alongRoads(ground, plan, 'path', STONE_EVERY_M)) {
    if (wells.some((w) => hypot(w.x - x, w.y - y) < WELL_PLAZA_M)) continue;
    const wobble = ((k * 7919) % 13) / 13 - 0.5;
    put(x + wobble * 0.3, y - wobble * 0.3, 0.88 + wobble * 0.16);
    if (k % 60 === 0) yield;
  }
  // a ring of stones around every wishing well
  for (const { x, y } of wells) {
    if (x < plan.x0 || x >= plan.x0 + CHUNK_M || y < plan.y0 || y >= plan.y0 + CHUNK_M) continue;
    for (let i = 0; i < 10; i++)
      put(x + Math.cos(i * 0.628) * (WELL_PLAZA_M - 0.8), y + Math.sin(i * 0.628) * (WELL_PLAZA_M - 0.8), 0.66);
  }
}

interface Trifle extends Vec2 {
  rng: Rng;
  draw: (x: number, y: number, rng: Rng) => void;
}

/**
 * Flowers, grass and waves, only for the closest chunks: the ones next to the player first, until `limit` is reached.
 * Returns whether there was room for all of them that the player can see.
 */
export function* drawTrifles(
  mesh: Mesh,
  ground: Ground,
  plan: ChunkPlan,
  l: Layers,
  p: Palette,
  seed: number,
  limit: number,
  focus: Vec2,
): Generator<void, boolean> {
  const { grid } = l;
  const height = (x: number, y: number): number => heightOn(ground, x, y);
  const wild = (x: number, y: number): boolean => grid.sample(l.land, x, y) > 1.8 && !ground.inHouse(x, y, 1.6);
  const all: Trifle[] = [];
  const [[ux, uy], [vx, vy]] = [offPattern(1, 0), offPattern(0, 1)];
  const threadU = (x: number, y: number): void => dash(mesh, x, y, THREAD_Z, ux, uy, STITCH_M, THREAD_M, p.thread);
  const threadV = (x: number, y: number): void => dash(mesh, x, y, THREAD_Z, vx, vy, STITCH_M, THREAD_M, p.thread);

  // wild flowers grow together: fields in one colour, and only a few between them
  const [field, hue] = [new Noise(seed + 5, 34), new Noise(seed + 6, 60)];
  const bloom = (x: number, y: number, rng: Rng): void => {
    const c = Math.floor(Math.abs(hue.at(x, y)) * 13) % p.flowers.length;
    flowers(mesh, x, y, height, rng, p.flowers[c]!);
  };
  for (const [x, y, rng] of cells(plan, hash32(seed, 'flower'), FLOWER_CELL_M)) {
    if (rng.chance(field.at(x, y) > 0.4 ? 0.85 : 0.08) && (grid.sample(l.green, x, y) > 2.2 || wild(x, y)))
      all.push({ x, y, rng, draw: bloom });
  }
  yield;

  const foam = mix(p.deep, p.shallow, 0.55);
  const ripple = (x: number, y: number, rng: Rng): void => {
    const [gx, gy] = [
      grid.sample(l.water, x + 4, y) - grid.sample(l.water, x - 4, y),
      grid.sample(l.water, x, y + 4) - grid.sample(l.water, x, y - 4),
    ];
    const g = hypot(gx, gy);
    // waves lie along the closest shore
    const [ux, uy] = g > 0.5 ? [-gy / g, gx / g] : [1, 0];
    wave(mesh, x, y, WATER_Z + 0.05, ux, uy, rng.range(1.8, 3.6), foam);
  };
  for (const [x, y, rng] of cells(plan, hash32(seed, 'wave'), WAVE_CELL_M))
    if (grid.sample(l.water, x, y) > 3.8) all.push({ x, y, rng, draw: ripple });

  const grass = [tone(mix(p.green, p.ground, 0.2), 0.05), tone(mix(p.leaves[1]!, p.ground, 0.25), -0.04)] as const;
  const blades = (x: number, y: number, rng: Rng): void => {
    for (let i = rng.int(2, 4); i > 0; i--)
      tuft(mesh, x + rng.range(-1.6, 1.6), y + rng.range(-1.6, 1.6), 0, rng, grass[rng.int(0, 1)]!);
  };
  for (const [x, y, rng] of cells(plan, hash32(seed, 'tuft'), TUFT_CELL_M))
    if (rng.chance(0.5) && wild(x, y)) all.push({ x, y, rng, draw: blades });
  yield;

  // the seams of a quilt are sewn by hand, with thread that one can see
  let unsewn = false;
  for (const s of l.pattern.sewnM ? stitchesIn(plan, l.pattern.sewnM, STITCH_EVERY_M) : []) {
    if (hypot(s.x - focus.x, s.y - focus.y) > SEWN_WITHIN_M) unsewn = true;
    else if (wild(s.x, s.y)) all.push({ ...s, rng: ONE_STITCH, draw: s.alongU ? threadU : threadV });
  }
  if (l.pattern.marginM) {
    const thread = (x: number, y: number): void =>
      dash(mesh, x, y, THREAD_Z, vx, vy, STITCH_EVERY_M * 0.72, THREAD_M, p.margin);
    for (const s of stitchesIn(plan, l.pattern.marginM, STITCH_EVERY_M)) {
      if (s.alongU) continue;
      if (hypot(s.x - focus.x, s.y - focus.y) > SEWN_WITHIN_M) unsewn = true;
      else if (wild(s.x, s.y)) all.push({ ...s, rng: ONE_STITCH, draw: thread });
    }
  }
  if (l.pattern.sewnM) {
    // the way is a ribbon, sewn on at both sides
    for (const [x, y, dx, dy] of alongRoads(ground, plan, 'path', STITCH_EVERY_M * 0.8)) {
      if (hypot(x - focus.x, y - focus.y) > SEWN_WITHIN_M) continue;
      const hem = (px: number, py: number): void =>
        dash(mesh, px, py, THREAD_Z + 0.07, dx, dy, STITCH_M * 0.8, THREAD_M * 0.8, p.trailRim);
      for (const side of [-1, 1]) {
        const [px, py] = [x - dy * HEM_M * side, y + dx * HEM_M * side];
        if (grid.sample(l.trail, px, py) < 0.9) all.push({ x: px, y: py, rng: ONE_STITCH, draw: hem });
      }
    }
    // and some patches have a picture: this one is the day it snowed
    for (const [x, y, seed] of patchesIn(plan, l.pattern.sewnM)) {
      if (seed % 4 !== 0 || grid.sample(l.land, x, y) < PICTURE_M + 0.6) continue;
      const c = mix(soilAt(p, l, x, y), p.thread, 0.42);
      const picture = (px: number, py: number): void => applique(mesh, px, py, THREAD_Z, PICTURE_M, seed >>> 2, c);
      all.push({ x, y, rng: ONE_STITCH, draw: picture });
    }
  }
  yield;

  all.sort((a, b) => hypot(a.x - focus.x, a.y - focus.y) - hypot(b.x - focus.x, b.y - focus.y));
  let done = 0;
  for (const t of all) {
    if (mesh.triangles > limit - MOST_PER_TRIFLE) return hypot(t.x - focus.x, t.y - focus.y) > UNSEEN_M;
    t.draw(t.x, t.y, t.rng);
    if (++done % PER_STEP === 0) yield;
  }
  return !unsewn;
}

function* cells(plan: ChunkPlan, seed: number, cell: number): Generator<[x: number, y: number, rng: Rng]> {
  for (let j = Math.floor(plan.y0 / cell); j * cell < plan.y0 + CHUNK_M; j++) {
    for (let i = Math.floor(plan.x0 / cell); i * cell < plan.x0 + CHUNK_M; i++) {
      const rng = new Rng(hash32(seed, i, j));
      const [x, y] = [(i + rng.range(0.15, 0.85)) * cell, (j + rng.range(0.15, 0.85)) * cell];
      if (x > plan.x0 + 2 && x < plan.x0 + CHUNK_M - 2 && y > plan.y0 + 2 && y < plan.y0 + CHUNK_M - 2)
        yield [x, y, rng];
    }
  }
}

/** Points in equal distances along all roads of a kind, counted from the beginning of each road. */
function* alongRoads(
  ground: Ground,
  c: ChunkPlan,
  kind: 'path' | 'major',
  every: number,
): Generator<[x: number, y: number, ux: number, uy: number]> {
  const roads = new Set<number>();
  ground.roads.near(c.x0, c.y0, c.x0 + CHUNK_M, c.y0 + CHUNK_M, (i) => {
    roads.add(ground.pieces.road[i]!);
  });
  for (const r of [...roads].sort((a, b) => a - b)) {
    const { c: cls, p } = ground.map.roads[r]!;
    if (cls !== kind) continue;
    let next = every / 2;
    let done = 0;
    for (let i = 2; i < p.length; i += 2) {
      const [ax, ay] = [p[i - 2]!, p[i - 1]!];
      const [dx, dy] = [p[i]! - ax, p[i + 1]! - ay];
      const length = hypot(dx, dy);
      for (; next <= done + length; next += every) {
        const t = (next - done) / length;
        const [x, y] = [ax + dx * t, ay + dy * t];
        if (x >= c.x0 && x < c.x0 + CHUNK_M && y >= c.y0 && y < c.y0 + CHUNK_M) yield [x, y, dx / length, dy / length];
      }
      done += length;
    }
  }
}
