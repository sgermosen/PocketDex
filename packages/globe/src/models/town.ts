/** Fills one chunk with houses, their soft shadows, trees, stepping stones and road markings. */
import type { Detail } from '../types.ts';
import type { Ground } from '../map/ground.ts';
import type { Colour } from './colour.ts';
import type { Layers } from './layers.ts';
import type { Mesh } from './mesh.ts';
import type { Palette } from './palette.ts';
import type { HouseMeshes, HouseSite } from './toy.ts';
import { Rng, hash32 } from '@game/core';
import { centreOf } from '../geometry/rings.ts';
import { STREET, TRAIL, heightOn } from '../map/relief.ts';
import { tone } from './colour.ts';
import { drawHouse } from './house.ts';
import { bush, dash, stone, tree } from './plants.ts';
import { spotsIn } from './scatter.ts';

const STONE_EVERY_M = 2.6;
const DASH_EVERY_M = 7;
/** So many houses in one step of the generator. */
const HOUSES_PER_STEP = 12;
const TREE_SHARE = { green: 0.5, pavement: 0.3, garden: 0.42 } as const;

export interface Chunk {
  x0: number;
  y0: number;
  size: number;
  detail: Detail;
}

/** Buildings whose centre lies in the chunk, the largest first. */
export function sitesIn(ground: Ground, c: Chunk, l: Layers): HouseSite[] {
  const found = new Set<number>();
  ground.houses.near(c.x0, c.y0, c.x0 + c.size, c.y0 + c.size, (i) => {
    found.add(i);
  });
  const sites: Array<HouseSite & { reach: number }> = [];
  for (const i of [...found].sort((a, b) => a - b)) {
    const { p, h } = ground.map.buildings[i]!;
    const { x, y } = centreOf(p);
    if (x < c.x0 || x >= c.x0 + c.size || y < c.y0 || y >= c.y0 + c.size) continue;
    const clear = clearOfStreets(p, x, y, l);
    if (!clear) continue;
    const road = ground.nearestRoad(x, y, 60);
    let reach = 0;
    for (let k = 0; k < p.length; k += 2) reach = Math.max(reach, Math.hypot(p[k]! - x, p[k + 1]! - y));
    sites.push({ p: clear, h, z: Math.max(0, heightOn(ground, x, y)), seed: hash32(ground.map.globe.salt, 'house', Math.round(x), Math.round(y)), toStreet: road ? [road.x - x, road.y - y] : [0, -1], reach });
  }
  return sites.sort((a, b) => b.reach - a.reach);
}

/** Streets are drawn wider than some old lanes are: houses step back a little, or vanish when they stand on the road. */
function clearOfStreets(p: number[], cx: number, cy: number, l: Layers): number[] | null {
  for (const share of [1, 0.93, 0.86, 0.78, 0.7]) {
    const q = share === 1 ? p : p.map((v, i) => (i % 2 ? cy + (v - cy) * share : cx + (v - cx) * share));
    let worst = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < q.length; i += 2) {
      const [x, y] = [q[i]!, q[i + 1]!];
      const [mx, my] = [(x + q[(i + 2) % q.length]!) / 2, (y + q[(i + 3) % q.length]!) / 2];
      worst = Math.max(worst, l.grid.sample(l.street, x, y), l.grid.sample(l.street, mx, my), l.grid.sample(l.trail, x, y) - 0.3);
    }
    if (worst < -0.7) return q;
    // a long building beside a widened street only loses its shadow
    if (share === 0.7 && worst < 1.5) return q;
  }
  return null;
}

export function* fillChunk(to: HouseMeshes, ground: Ground, c: Chunk, l: Layers, p: Palette, sites: HouseSite[], land: (x: number, y: number) => Colour): Generator<void> {
  const { mesh } = to;
  for (let i = 0; i < sites.length; i++) {
    const site = sites[i]!;
    if (!c.detail) contactShadow(mesh, site, l, land);
    drawHouse(to, site, p, c.detail);
    if (i % HOUSES_PER_STEP === HOUSES_PER_STEP - 1) yield;
  }
  yield;
  for (const kind of ['green', 'pavement', 'garden'] as const) {
    if (c.detail === 2 && kind !== 'green') continue;
    for (const s of spotsIn(ground, c.x0, c.y0, c.size, kind)) {
      if (s.roll >= TREE_SHARE[kind] || (c.detail === 2 && s.roll > TREE_SHARE[kind] * 0.5)) continue;
      const rng = new Rng(s.seed);
      const z = heightOn(ground, s.x, s.y);
      if (kind === 'garden' && s.roll > 0.18) {
        if (!c.detail) bush(mesh, s.x, s.y, z, rng.range(0.7, 1.15), rng, p);
      } else tree(mesh, s.x, s.y, z, kind === 'green' ? rng.range(4.6, 7) : rng.range(3.6, 4.8), rng, p, c.detail > 0);
    }
    yield;
  }
  if (c.detail) return;
  alongRoads(ground, c, 'path', STONE_EVERY_M, (x, y, _ux, _uy, k) => {
    if (l.grid.sample(l.trail, x, y) < 0.75) return;
    const wobble = ((k * 7919) % 13) / 13 - 0.5;
    stone(mesh, x + wobble * 0.3, y - wobble * 0.3, TRAIL[1]![1], 0.88 + wobble * 0.16, k * 1.7, p.stone);
  });
  alongRoads(ground, c, 'major', DASH_EVERY_M, (x, y, ux, uy) => {
    if (l.grid.sample(l.major, x, y) > 3.5) dash(mesh, x, y, STREET[2]![1] + 0.05, ux, uy, 2.8, 0.34, p.dash);
  });
}

/** Points in equal distances along all roads of a kind, counted from the beginning of each road. */
function alongRoads(ground: Ground, c: Chunk, kind: 'path' | 'major', every: number, visit: (x: number, y: number, ux: number, uy: number, k: number) => void): void {
  const roads = new Set<number>();
  ground.roads.near(c.x0, c.y0, c.x0 + c.size, c.y0 + c.size, (i) => {
    roads.add(ground.pieces.road[i]!);
  });
  for (const r of [...roads].sort((a, b) => a - b)) {
    const { c: cls, p } = ground.map.roads[r]!;
    if (cls !== kind) continue;
    let next = every / 2;
    let done = 0;
    let k = 0;
    for (let i = 2; i < p.length; i += 2) {
      const [ax, ay] = [p[i - 2]!, p[i - 1]!];
      const [dx, dy] = [p[i]! - ax, p[i + 1]! - ay];
      const length = Math.hypot(dx, dy);
      for (; next <= done + length; next += every, k++) {
        const t = (next - done) / length;
        const [x, y] = [ax + dx * t, ay + dy * t];
        if (x >= c.x0 && x < c.x0 + c.size && y >= c.y0 && y < c.y0 + c.size) visit(x, y, dx / length, dy / length, k);
      }
      done += length;
    }
  }
}

/** A soft dark hem around the foot of a house, a little longer on the side away from the sun. */
function contactShadow(mesh: Mesh, site: HouseSite, l: Layers, land: (x: number, y: number) => Colour): void {
  const { p } = site;
  const n = p.length / 2;
  if (n > 24) return;
  const { x: cx, y: cy } = centreOf(p);
  const ring: Array<readonly [number, number]> = [];
  for (let i = 0; i < n; i++) {
    const [ax, ay, bx, by, dx, dy] = [p[((i + n - 1) % n) * 2]!, p[((i + n - 1) % n) * 2 + 1]!, p[i * 2]!, p[i * 2 + 1]!, p[((i + 1) % n) * 2]!, p[((i + 1) % n) * 2 + 1]!];
    const [l1, l2] = [Math.hypot(bx - ax, by - ay) || 1, Math.hypot(dx - bx, dy - by) || 1];
    const [ox, oy] = [(by - ay) / l1 + (dy - by) / l2, -(bx - ax) / l1 - (dx - bx) / l2];
    const o = Math.hypot(ox, oy) || 1;
    const far = 1.25 + 0.75 * Math.max(0, (ox * 0.7 + oy * 0.7) / o);
    const [x, y] = [bx + (ox / o) * far * 1.3, by + (oy / o) * far * 1.3];
    // the hem must stay on the land: it would cut through streets and cushions
    if (l.grid.sample(l.land, x, y) < 0.1) return;
    ring.push([x, y]);
  }
  const soil = land(cx, cy);
  const dark = tone(soil, -0.17, 1.1);
  const v = ring.map(([x, y], i) => [mesh.vertex(p[i * 2]!, p[i * 2 + 1]!, site.z + 0.14, 0, 0, 1, dark), mesh.vertex(x, y, site.z - 0.05, 0, 0, 1, soil)] as const);
  for (let i = 0; i < n; i++) {
    const [a, b] = [v[i]!, v[(i + 1) % n]!];
    mesh.quad(a[0], a[1], b[1], b[0]);
  }
}
