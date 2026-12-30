/** Fast answers about one spot of the map: water, house, park, road? Built once per map and kept with it. */
import type { RoadClass, Vec2 } from '@game/core';
import { Buckets } from '../geometry/buckets.ts';
import { distanceToSegment, hypot, shareOnSegment } from '../geometry/lines.ts';
import { contains } from '../geometry/rings.ts';
import type { Steps } from '../steps.ts';
import { finish } from '../steps.ts';
import type { GlobeMap } from '../types.ts';

/** Half the width of the carriageway or path as the map shows it. */
export const ROAD_HALF_M: Record<RoadClass, number> = { major: 5, street: 3.4, path: 1.4 };
/** Small children run ahead to whoever they see, so nobody waits closer to water than this. */
export const WATER_CLEAR_M = 5;
/** Nobody waits closer to the middle of a big road or a railway than this. */
export const MAJOR_CLEAR_M = ROAD_HALF_M.major + 5;
/** Room between the kerb and somebody who waits next to a street. */
export const SIDEWALK_M = 1.8;

const BUCKET_M = 32;
const CLASSES: readonly RoadClass[] = ['major', 'street', 'path'];

/** Pieces of roads as plain arrays. */
export interface RoadPieces {
  count: number;
  ax: Float64Array;
  ay: Float64Array;
  bx: Float64Array;
  by: Float64Array;
  /** Index into major, street, path. */
  cls: Uint8Array;
  /** Index into GlobeMap.roads. */
  road: Uint32Array;
}

export interface RoadHit {
  c: RoadClass;
  road: number;
  /** Closest point of the centre line. */
  x: number;
  y: number;
  /** Direction of the road there, length 1. */
  ux: number;
  uy: number;
  distance: number;
}

/** Long roads are cut so that a piece only lies in the buckets that it really touches. */
function piecesOf(map: GlobeMap): RoadPieces {
  const list: number[] = [];
  map.roads.forEach((r, road) => {
    for (let i = 2; i < r.p.length; i += 2) {
      const [ax, ay, bx, by] = [r.p[i - 2]!, r.p[i - 1]!, r.p[i]!, r.p[i + 1]!];
      const parts = Math.max(1, Math.ceil(hypot(bx - ax, by - ay) / (BUCKET_M * 1.5)));
      for (let k = 0; k < parts; k++) {
        const [s, t] = [k / parts, (k + 1) / parts];
        list.push(
          ax + (bx - ax) * s,
          ay + (by - ay) * s,
          ax + (bx - ax) * t,
          ay + (by - ay) * t,
          CLASSES.indexOf(r.c),
          road,
        );
      }
    }
  });
  const count = list.length / 6;
  const pick =
    (k: number) =>
    (_: unknown, i: number): number =>
      list[i * 6 + k]!;
  const size = { length: count };
  return {
    count,
    ax: Float64Array.from(size, pick(0)),
    ay: Float64Array.from(size, pick(1)),
    bx: Float64Array.from(size, pick(2)),
    by: Float64Array.from(size, pick(3)),
    cls: Uint8Array.from(size, pick(4)),
    road: Uint32Array.from(size, pick(5)),
  };
}

/** Areas made of many outlines: inside tests and distance to the shore. */
export class Areas {
  readonly count: number;
  /** x0, y0, x1, y1 of every edge. */
  readonly edges: Float64Array;
  readonly buckets: Buckets;
  /** Is the lower left corner of each bucket inside? */
  private readonly corner: Uint8Array;
  private readonly half: number;

  constructor(rings: readonly number[][], half: number) {
    const list: number[] = [];
    for (const r of rings)
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) list.push(r[j]!, r[j + 1]!, r[i]!, r[i + 1]!);
    const e = Float64Array.from(list);
    this.edges = e;
    this.count = e.length / 4;
    this.half = half;
    this.buckets = new Buckets(half, BUCKET_M, this.count, (i, box) => {
      box.x0 = Math.min(e[i * 4]!, e[i * 4 + 2]!);
      box.x1 = Math.max(e[i * 4]!, e[i * 4 + 2]!);
      box.y0 = Math.min(e[i * 4 + 1]!, e[i * 4 + 3]!);
      box.y1 = Math.max(e[i * 4 + 1]!, e[i * 4 + 3]!);
    });
    const n = this.buckets.across;
    this.corner = new Uint8Array(n * n);
    const hits: number[][] = Array.from({ length: n }, () => []);
    for (let i = 0; i < this.count; i++) {
      const [x0, y0, x1, y1] = [e[i * 4]!, e[i * 4 + 1]!, e[i * 4 + 2]!, e[i * 4 + 3]!];
      const low = Math.min(y0, y1);
      const high = Math.max(y0, y1);
      for (let j = Math.max(0, Math.ceil((low + half) / BUCKET_M)); j < n; j++) {
        const y = j * BUCKET_M - half;
        // the sum above may be rounded up to a line that the edge does not reach
        if (y < low) continue;
        if (y >= high) break;
        hits[j]!.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
      }
    }
    hits.forEach((xs, j) => {
      xs.sort((a, b) => a - b);
      let k = 0;
      for (let i = 0; i < n; i++) {
        while (k < xs.length && xs[k]! <= i * BUCKET_M - half) k++;
        this.corner[j * n + i] = k % 2;
      }
    });
  }

  inside(x: number, y: number): boolean {
    if (!this.count || Math.abs(x) >= this.half || Math.abs(y) >= this.half) return false;
    const { buckets, edges: e } = this;
    const i = buckets.line(x);
    const j = buckets.line(y);
    const cx = i * BUCKET_M - this.half;
    const cy = j * BUCKET_M - this.half;
    let odd = this.corner[j * buckets.across + i] === 1;
    // walk from the known corner first east, then north, and count the borders on the way
    buckets.near(x, y, x, y, (k) => {
      const [x0, y0, x1, y1] = [e[k * 4]!, e[k * 4 + 1]!, e[k * 4 + 2]!, e[k * 4 + 3]!];
      if (y0 <= cy !== y1 <= cy) {
        const at = x0 + ((cy - y0) / (y1 - y0)) * (x1 - x0);
        if (at > cx && at <= x) odd = !odd;
      }
      if (x0 <= x !== x1 <= x) {
        const at = y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
        if (at > cy && at <= y) odd = !odd;
      }
    });
    return odd;
  }

  /** Distance to the closest border, at most `max`. */
  borderDistance(x: number, y: number, max: number): number {
    let best = max;
    const e = this.edges;
    this.buckets.near(x - max, y - max, x + max, y + max, (k) => {
      best = Math.min(best, distanceToSegment(x, y, e[k * 4]!, e[k * 4 + 1]!, e[k * 4 + 2]!, e[k * 4 + 3]!));
    });
    return best;
  }
}

interface GroundParts {
  pieces: RoadPieces;
  roads: Buckets;
  parks: Areas;
  water: Areas;
  houseBoxes: Float64Array;
  houses: Buckets;
  quiet: Buckets;
}

/** One list after the other, with a pause behind each. */
function* partsOf(map: GlobeMap): Steps<GroundParts> {
  const half = map.radiusM + BUCKET_M;
  const p = piecesOf(map);
  yield;
  const roads = new Buckets(half, BUCKET_M, p.count, (i, box) => {
    box.x0 = Math.min(p.ax[i]!, p.bx[i]!);
    box.x1 = Math.max(p.ax[i]!, p.bx[i]!);
    box.y0 = Math.min(p.ay[i]!, p.by[i]!);
    box.y1 = Math.max(p.ay[i]!, p.by[i]!);
  });
  yield;
  const parks = new Areas(map.parks, half);
  yield;
  const water = new Areas(map.water, half);
  yield;
  const boxes = new Float64Array(map.buildings.length * 4);
  map.buildings.forEach(({ p: ring }, i) => {
    let [x0, y0, x1, y1] = [ring[0]!, ring[1]!, ring[0]!, ring[1]!];
    for (let k = 2; k < ring.length; k += 2) {
      x0 = Math.min(x0, ring[k]!);
      x1 = Math.max(x1, ring[k]!);
      y0 = Math.min(y0, ring[k + 1]!);
      y1 = Math.max(y1, ring[k + 1]!);
    }
    boxes.set([x0, y0, x1, y1], i * 4);
  });
  yield;
  const houses = new Buckets(half, BUCKET_M, map.buildings.length, (i, box) => {
    box.x0 = boxes[i * 4]!;
    box.y0 = boxes[i * 4 + 1]!;
    box.x1 = boxes[i * 4 + 2]!;
    box.y1 = boxes[i * 4 + 3]!;
  });
  yield;
  const quiet = new Buckets(half, BUCKET_M, map.quiet.length, (i, box) => {
    const { x, y, r } = map.quiet[i]!;
    box.x0 = x - r;
    box.y0 = y - r;
    box.x1 = x + r;
    box.y1 = y + r;
  });
  return { pieces: p, roads, parks, water, houseBoxes: boxes, houses, quiet };
}

export class Ground {
  readonly map: GlobeMap;
  readonly radiusM: number;
  readonly pieces: RoadPieces;
  readonly roads: Buckets;
  readonly parks: Areas;
  readonly water: Areas;
  readonly houses: Buckets;
  /** x0, y0, x1, y1 of every building. */
  readonly houseBoxes: Float64Array;
  /** Hundreds of circles in a town with walls and steps, and every place of the map asks them. */
  private readonly quiet: Buckets;
  private wellsOfMap?: Vec2[];

  constructor(map: GlobeMap, parts: GroundParts = finish(partsOf(map))) {
    this.map = map;
    this.radiusM = map.radiusM;
    this.pieces = parts.pieces;
    this.roads = parts.roads;
    this.parks = parts.parks;
    this.water = parts.water;
    this.houseBoxes = parts.houseBoxes;
    this.houses = parts.houses;
    this.quiet = parts.quiet;
  }

  /** The invented meadow: nobody owns the ground, everybody may walk everywhere. */
  get openLand(): boolean {
    return !this.map.attribution;
  }

  /** Where the wishing wells stand. Not known before the places of the map are chosen, so ask only afterwards. */
  get wells(): readonly Vec2[] {
    this.wellsOfMap ??= this.map.places.filter((p) => p.well).map((p) => p.pos);
    return this.wellsOfMap;
  }

  /** The closest road whose centre line is at most `max` metres away. */
  nearestRoad(x: number, y: number, max: number, wanted: (c: RoadClass) => boolean = () => true): RoadHit | null {
    const p = this.pieces;
    let best = max;
    let at = -1;
    let share = 0;
    this.roads.near(x - max, y - max, x + max, y + max, (i) => {
      if (!wanted(CLASSES[p.cls[i]!]!)) return;
      const t = shareOnSegment(x, y, p.ax[i]!, p.ay[i]!, p.bx[i]!, p.by[i]!);
      const d = hypot(x - p.ax[i]! - t * (p.bx[i]! - p.ax[i]!), y - p.ay[i]! - t * (p.by[i]! - p.ay[i]!));
      if (d < best || (d === best && at < 0)) {
        best = d;
        at = i;
        share = t;
      }
    });
    if (at < 0) return null;
    const dx = p.bx[at]! - p.ax[at]!;
    const dy = p.by[at]! - p.ay[at]!;
    const l = hypot(dx, dy) || 1;
    return {
      c: CLASSES[p.cls[at]!]!,
      road: p.road[at]!,
      x: p.ax[at]! + dx * share,
      y: p.ay[at]! + dy * share,
      ux: dx / l,
      uy: dy / l,
      distance: best,
    };
  }

  /** Is this on the carriageway of a street or major road, or closer to it than `margin`? */
  onRoad(x: number, y: number, margin: number, wanted: (c: RoadClass) => boolean = (c) => c !== 'path'): boolean {
    const p = this.pieces;
    const max = ROAD_HALF_M.major + Math.max(0, margin);
    let hit = false;
    this.roads.near(x - max, y - max, x + max, y + max, (i) => {
      const c = CLASSES[p.cls[i]!]!;
      hit = wanted(c) && distanceToSegment(x, y, p.ax[i]!, p.ay[i]!, p.bx[i]!, p.by[i]!) < ROAD_HALF_M[c] + margin;
      return hit;
    });
    return hit;
  }

  inHouse(x: number, y: number, margin: number): boolean {
    const b = this.houseBoxes;
    let hit = false;
    this.houses.near(x - margin, y - margin, x + margin, y + margin, (i) => {
      if (
        x < b[i * 4]! - margin ||
        y < b[i * 4 + 1]! - margin ||
        x > b[i * 4 + 2]! + margin ||
        y > b[i * 4 + 3]! + margin
      )
        return false;
      const ring = this.map.buildings[i]!.p;
      hit = contains(ring, x, y);
      for (let k = 0, j = ring.length - 2; margin > 0 && !hit && k < ring.length; j = k, k += 2) {
        hit = distanceToSegment(x, y, ring[j]!, ring[j + 1]!, ring[k]!, ring[k + 1]!) < margin;
      }
      return hit;
    });
    return hit;
  }

  /** A figure may be here: inside the globe, not in a house, not in the water unless on a bridge. */
  walkable(x: number, y: number): boolean {
    if (hypot(x, y) > this.radiusM || this.inHouse(x, y, 0)) return false;
    return !this.water.inside(x, y) || this.onRoad(x, y, 0.6, () => true);
  }

  /**
   * Everybody may be here: a park, a path, the edge of a street. Whatever the map does not call public may be the garden of
   * somebody, a school or a farm.
   */
  isPublic(x: number, y: number): boolean {
    if (this.openLand || this.parks.inside(x, y)) return true;
    return this.onRoad(x, y, SIDEWALK_M + 0.1, (c) => c !== 'major');
  }

  /** The map or somebody has said that this place is not safe. Nobody waits here, but people may walk through. */
  isQuiet(x: number, y: number): boolean {
    const { quiet } = this.map;
    let hit = false;
    this.quiet.near(x, y, x, y, (i) => {
      const c = quiet[i]!;
      hit = hypot(x - c.x, y - c.y) < c.r;
      return hit;
    });
    return hit;
  }

  /** A creature or a well may stand here: walkable, not on a street, and a few big steps away from water and big roads. */
  standable(x: number, y: number, houseMargin = 1): boolean {
    return (
      hypot(x, y) <= this.radiusM - 4 &&
      !this.isQuiet(x, y) &&
      !this.inHouse(x, y, houseMargin) &&
      !this.water.inside(x, y) &&
      !this.onRoad(x, y, 0.8, (c) => c === 'street') &&
      !this.onRoad(x, y, MAJOR_CLEAR_M - ROAD_HALF_M.major, (c) => c === 'major') &&
      this.water.borderDistance(x, y, WATER_CLEAR_M) >= WATER_CLEAR_M
    );
  }

  /** Does the straight way cross a road that children must not cross alone? */
  crossesMajor(ax: number, ay: number, bx: number, by: number): boolean {
    const steps = Math.max(1, Math.ceil(hypot(bx - ax, by - ay) / 3));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (this.onRoad(ax + (bx - ax) * t, ay + (by - ay) * t, -1.5, (c) => c === 'major')) return true;
    }
    return false;
  }
}

const known = new WeakMap<GlobeMap, Ground>();

/** The same for a map that is being made: with pauses, and kept for everybody who asks later. */
export function* groundSteps(map: GlobeMap): Steps<Ground> {
  const ground = new Ground(map, yield* partsOf(map));
  known.set(map, ground);
  return ground;
}

export function groundOf(map: GlobeMap): Ground {
  let ground = known.get(map);
  if (!ground) {
    ground = new Ground(map);
    known.set(map, ground);
  }
  return ground;
}
