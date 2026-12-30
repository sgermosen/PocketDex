/** The buildings of one chunk and their soft shadows. */

import type { Vec2 } from '@game/core';
import { hash32 } from '@game/core';
import { hypot } from '../geometry/lines.ts';
import { centreOf, orientedBox, signedArea } from '../geometry/rings.ts';
import type { Ground } from '../map/ground.ts';
import { heightOn } from '../map/relief.ts';
import type { Detail } from '../types.ts';
import type { Colour } from './colour.ts';
import { tone } from './colour.ts';
import { costOf, drawHouse, isCottage } from './house.ts';
import type { Layers } from './layers.ts';
import { soilAt } from './layers.ts';
import type { Mesh } from './mesh.ts';
import type { Palette } from './palette.ts';
import type { ChunkPlan } from './plan.ts';
import { CHUNK_M } from './plan.ts';
import type { HouseMeshes, HouseSite } from './toy.ts';

/** So many houses in one step of the generator. */
const HOUSES_PER_STEP: Record<Detail, number> = { 0: 6, 1: 16, 2: 40 };
/** Garden sheds are not worth their triangles in the far distance. */
const SMALLEST_M2: Record<Detail, number> = { 0: 8, 1: 16, 2: 34 };

/** Everything about a building that does not depend on the chunk in which it stands. `middle` = the centre of its real outline. */
export function siteOf(ground: Ground, p: number[], h: number, { x, y }: Vec2, far = false): HouseSite {
  const road = far ? null : ground.nearestRoad(x, y, 60);
  const box = orientedBox(p);
  return {
    p,
    h,
    z: far ? 0 : Math.max(0, heightOn(ground, x, y)),
    seed: hash32(ground.map.globe.salt, 'house', Math.round(x), Math.round(y)),
    box,
    cottage: isCottage(box, Math.abs(signedArea(p))),
    toStreet: road ? [road.x - x, road.y - y] : [0, -1],
  };
}

/** Buildings whose centre lies in the chunk. */
export function* sitesIn(ground: Ground, c: ChunkPlan, l: Layers): Generator<void, HouseSite[]> {
  const found = new Set<number>();
  ground.houses.near(c.x0, c.y0, c.x0 + CHUNK_M, c.y0 + CHUNK_M, (i) => {
    found.add(i);
  });
  const sites: HouseSite[] = [];
  let seen = 0;
  for (const i of [...found].sort((a, b) => a - b)) {
    if (++seen % 40 === 0) yield;
    const { p, h } = ground.map.buildings[i]!;
    const area = Math.abs(signedArea(p));
    if (area < SMALLEST_M2[c.detail]) continue;
    const { x, y } = centreOf(p);
    if (x < c.x0 || x >= c.x0 + CHUNK_M || y < c.y0 || y >= c.y0 + CHUNK_M) continue;
    const clear = c.detail === 2 ? (l.grid.sample(l.street, x, y) < 0 ? p : null) : clearOfStreets(p, x, y, l);
    if (!clear) continue;
    sites.push(siteOf(ground, clear, h, { x, y }, c.detail === 2));
  }
  return sites;
}

/** Streets are drawn wider than some old lanes are: houses step back a little, or vanish when they stand on the road. */
function clearOfStreets(p: number[], cx: number, cy: number, l: Layers): number[] | null {
  for (const share of [1, 0.93, 0.86, 0.78, 0.7]) {
    const q = share === 1 ? p : p.map((v, i) => (i % 2 ? cy + (v - cy) * share : cx + (v - cx) * share));
    let worst = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < q.length; i += 2) {
      const [x, y] = [q[i]!, q[i + 1]!];
      const [mx, my] = [(x + q[(i + 2) % q.length]!) / 2, (y + q[(i + 3) % q.length]!) / 2];
      worst = Math.max(
        worst,
        l.grid.sample(l.street, x, y),
        l.grid.sample(l.street, mx, my),
        l.grid.sample(l.trail, x, y) - 0.3,
      );
    }
    if (worst < -0.7) return q;
    // a long building beside a widened street only loses its shadow
    if (share === 0.7 && worst < 1.5) return q;
  }
  return null;
}

/**
 * Draws as many houses as fit into `room` triangles: the largest ones always, the closest ones with all details.
 * Returns whether all of them got their details.
 */
export function* drawTown(
  to: HouseMeshes,
  plan: ChunkPlan,
  sites: HouseSite[],
  p: Palette,
  l: Layers,
  room: number,
  focus: Vec2,
): Generator<void, boolean> {
  const { detail } = plan;
  const plain: Detail = detail === 0 ? 1 : detail;
  let left = room;
  const drawn: HouseSite[] = [];
  for (const site of [...sites].sort((a, b) => b.box.halfU * b.box.halfV - a.box.halfU * a.box.halfV)) {
    const cost = costOf(site, plain);
    if (cost > left) continue;
    left -= cost;
    drawn.push(site);
  }
  const away = (s: HouseSite): number => hypot(s.box.cx - focus.x, s.box.cy - focus.y);
  drawn.sort((a, b) => away(a) - away(b));
  let done = 0;
  let complete = drawn.length === sites.length;
  for (const site of drawn) {
    const more = costOf(site, detail) - costOf(site, plain);
    const rich = detail === 0 && more <= left;
    if (rich) {
      left -= more;
      contactShadow(to.mesh, site, l, soilAt(p, l, site.box.cx, site.box.cy));
    }
    if (detail === 0 && !rich) complete = false;
    drawHouse(to, site, p, rich ? 0 : plain);
    if (++done % HOUSES_PER_STEP[detail] === 0) yield;
  }
  return complete;
}

/** A soft dark hem around the foot of a house. The same on all sides: the sun of the scene moves. */
function contactShadow(mesh: Mesh, site: HouseSite, l: Layers, soil: Colour): void {
  const { p } = site;
  const n = p.length / 2;
  if (n > 24) return;
  const ring: Array<readonly [number, number]> = [];
  for (let i = 0; i < n; i++) {
    const [j, k] = [(i + n - 1) % n, (i + 1) % n];
    const [bx, by] = [p[i * 2]!, p[i * 2 + 1]!];
    const [ax, ay, dx, dy] = [bx - p[j * 2]!, by - p[j * 2 + 1]!, p[k * 2]! - bx, p[k * 2 + 1]! - by];
    const [l1, l2] = [hypot(ax, ay) || 1, hypot(dx, dy) || 1];
    const [ox, oy] = [ay / l1 + dy / l2, -ax / l1 - dx / l2];
    const o = hypot(ox, oy) || 1;
    const far = 2.3;
    // the hem must stay on the land: it would cut through streets and cushions
    const reach = [far, far * 0.5, far * 0.2].find(
      (r) => l.grid.sample(l.land, bx + (ox / o) * r, by + (oy / o) * r) > 0.15,
    );
    if (reach === undefined) return;
    ring.push([bx + (ox / o) * reach, by + (oy / o) * reach]);
  }
  const dark = tone(soil, -0.17, 1.1);
  const v = ring.map(
    ([x, y], i) =>
      [
        mesh.vertex(p[i * 2]!, p[i * 2 + 1]!, site.z + 0.14, 0, 0, 1, dark),
        mesh.vertex(x, y, site.z - 0.05, 0, 0, 1, soil),
      ] as const,
  );
  for (let i = 0; i < n; i++) {
    const [a, b] = [v[i]!, v[(i + 1) % n]!];
    mesh.quad(a[0], a[1], b[1], b[0]);
  }
}
