/** Chooses the walkable place of every map cell and the cells with a wishing well. */
import type { SpotKind, Vec2 } from '@game/core';
import { BALANCE, distance, hash32, Rng, ringOf, wellAt } from '@game/core';
import { Buckets } from '../geometry/buckets.ts';
import { cutLineToBox, hypot } from '../geometry/lines.ts';
import { cellGrid, SlotCode } from '../slots.ts';
import type { GlobeMap, Place } from '../types.ts';
import type { Ground } from './ground.ts';
import { ROAD_HALF_M } from './ground.ts';
import type { Joined } from './join.ts';

/** Free border inside every cell, so that two neighbours never stand on the same square metre. */
const CELL_MARGIN_M = 6;
/** Room between the kerb and somebody who waits next to a street. */
const SIDEWALK_M = 1.8;
/** Distance to the centre line of a major road that every place keeps. */
const MAJOR_CLEAR_M = ROAD_HALF_M.major + 5;
const MAJOR_CALM_M = 22;
const SPOT_REACH_M = 25;
/** How closely a piece of road is searched when none of the nice points can be used. */
const SEARCH_M = 8;
/** Two wells are never closer than this. */
const WELL_APART_M = BALANCE.well.spacingM / 2;

/** Good places for a well first: people may stop there. */
const WELL_RANK: Record<SpotKind, number> = {
  plaza: 0,
  fountain: 0,
  playground: 1,
  garden: 1,
  library: 2,
  museum: 2,
  park: 3,
  sport: 4,
};

interface Candidate {
  x: number;
  y: number;
  /** Lower is better. */
  cost: number;
}

/** `openLand`: nobody owns the ground, so a place may be anywhere on it (invented meadow). */
export function findPlaces(ground: Ground, spots: Joined['spots'], openLand = false): Place[] {
  const { map, radiusM } = ground;
  const { salt } = map.globe;
  const grid = cellGrid(radiusM);
  const code = new SlotCode(salt);
  const spotCells = new Map<number, Vec2[]>();
  for (const { pos } of spots) {
    const cell =
      Math.floor((pos.y - grid.origin) / grid.sizeM) * grid.across + Math.floor((pos.x - grid.origin) / grid.sizeM);
    spotCells.set(cell, [...(spotCells.get(cell) ?? []), pos]);
  }
  const places: Place[] = [];
  for (let cell = 0; cell < grid.across * grid.across; cell++) {
    const x0 = grid.origin + (cell % grid.across) * grid.sizeM;
    const y0 = grid.origin + Math.floor(cell / grid.across) * grid.sizeM;
    const middle = grid.sizeM / 2;
    if (hypot(x0 + middle, y0 + middle) > radiusM + grid.sizeM * 0.71) continue;
    const pos = bestIn(
      ground,
      x0,
      y0,
      grid.sizeM,
      new Rng(hash32(salt, 'place', cell)),
      spotCells.get(cell) ?? [],
      openLand,
    );
    if (!pos) continue;
    const spot = spotAt(ground, pos, spots);
    places.push({
      slot: code.slotOf(cell),
      pos,
      ring: ringOf(hypot(pos.x, pos.y), radiusM),
      well: false,
      ...(spot ? { spot } : {}),
    });
  }
  chooseWells(places, radiusM);
  return places;
}

/** The nicest walkable point of a cell: a public spot, then a path or park, then the side of a street. */
function bestIn(
  ground: Ground,
  x0: number,
  y0: number,
  size: number,
  rng: Rng,
  spots: Vec2[],
  openLand: boolean,
): Vec2 | null {
  const box = {
    x0: x0 + CELL_MARGIN_M,
    y0: y0 + CELL_MARGIN_M,
    x1: x0 + size - CELL_MARGIN_M,
    y1: y0 + size - CELL_MARGIN_M,
  };
  // a wished point off the centre, so that the cells do not show
  const tx = x0 + size * rng.range(0.32, 0.68);
  const ty = y0 + size * rng.range(0.32, 0.68);
  const found: Candidate[] = [];
  const add = (x: number, y: number, base: number, perMetre: number): void => {
    if (x < box.x0 || x > box.x1 || y < box.y0 || y > box.y1) return;
    found.push({ x, y, cost: base + hypot(x - tx, y - ty) * perMetre });
  };
  for (const s of spots) add(s.x, s.y, 0, 0.1);

  const p = ground.pieces;
  const off = ROAD_HALF_M.street + SIDEWALK_M;
  const pieces: Array<{ isPath: boolean; ax: number; ay: number; dx: number; dy: number; l: number }> = [];
  /** A point on a path, or on both sides of a street. */
  const addAlong = ({ isPath, ax, ay, dx, dy, l }: (typeof pieces)[number], t: number): void => {
    const x = ax + dx * t;
    const y = ay + dy * t;
    if (isPath) add(x, y, 8, 0.5);
    else for (const side of [-1, 1]) add(x - (dy / l) * off * side, y + (dx / l) * off * side, 24, 0.5);
  };
  const seen = new Set<number>();
  ground.roads.near(box.x0, box.y0, box.x1, box.y1, (i) => {
    if (seen.has(i)) return;
    seen.add(i);
    const c = p.cls[i]!;
    if (c === 0) return;
    for (const [ax, ay, bx, by] of cutLineToBox([p.ax[i]!, p.ay[i]!, p.bx[i]!, p.by[i]!], box) as Array<
      [number, number, number, number]
    >) {
      const dx = bx - ax;
      const dy = by - ay;
      const l = hypot(dx, dy);
      if (l < 1) continue;
      const best = Math.min(1, Math.max(0, ((tx - ax) * dx + (ty - ay) * dy) / (l * l)));
      const piece = { isPath: c === 2, ax, ay, dx, dy, l };
      pieces.push(piece);
      for (const t of [best, 0.1, 0.9]) addAlong(piece, t);
    }
  });
  for (let i = 0; i < 6; i++) {
    const x = i ? rng.range(box.x0, box.x1) : tx;
    const y = i ? rng.range(box.y0, box.y1) : ty;
    if (ground.parks.inside(x, y) && ground.parks.borderDistance(x, y, 3) >= 3) add(x, y, 10, 0.4);
    else if (openLand) add(x, y, 24, 0.4);
  }

  const nice = cheapest(ground, found);
  if (nice) return nice;
  // a canal, a row of houses: look at the whole length of the same roads, without dice, so that nothing else moves
  found.length = 0;
  for (const piece of pieces) for (let m = SEARCH_M / 2; m < piece.l; m += SEARCH_M) addAlong(piece, m / piece.l);
  return cheapest(ground, found);
}

/** The best of these points where somebody may stand. */
function cheapest(ground: Ground, found: Candidate[]): Vec2 | null {
  for (const c of found) {
    const major = ground.nearestRoad(c.x, c.y, MAJOR_CALM_M, (k) => k === 'major');
    if (major) c.cost += major.distance < MAJOR_CLEAR_M ? Number.POSITIVE_INFINITY : 20;
  }
  // rounded costs: two phones must agree even if their last digits differ
  found.sort((a, b) => Math.round(a.cost * 10) - Math.round(b.cost * 10) || a.x - b.x || a.y - b.y);
  for (const c of found) if (c.cost < 1000 && ground.standable(c.x, c.y)) return { x: c.x, y: c.y };
  return null;
}

function spotAt(ground: Ground, pos: Vec2, spots: Joined['spots']): SpotKind | undefined {
  let best = SPOT_REACH_M;
  let kind: SpotKind | undefined;
  for (const s of spots) {
    const d = distance(s.pos, pos);
    if (d < best) {
      best = d;
      kind = s.k;
    }
  }
  return kind ?? (ground.parks.inside(pos.x, pos.y) ? 'park' : undefined);
}

/**
 * One well in every 260 m square, at the most public place whose slot number may carry one (the server checks that
 * with the same wellAt). Only close neighbours are compared, so a small change of the map moves one well, not all.
 */
function chooseWells(places: Place[], radiusM: number): void {
  const size = BALANCE.well.spacingM;
  const best = new Map<string, { place: Place; rank: number }>();
  const squareOf = (p: Place): [number, number] => [
    Math.floor((p.pos.x + radiusM) / size),
    Math.floor((p.pos.y + radiusM) / size),
  ];
  const better = (a: { place: Place; rank: number }, b: { place: Place; rank: number }): boolean =>
    a.rank !== b.rank ? a.rank < b.rank : hash32('well', a.place.slot) < hash32('well', b.place.slot);
  for (const place of places) {
    if (!wellAt(place.slot)) continue;
    const entry = { place, rank: place.spot ? WELL_RANK[place.spot] : 5 };
    const key = squareOf(place).join();
    const old = best.get(key);
    if (!old || better(entry, old)) best.set(key, entry);
  }
  for (const entry of best.values()) {
    const [i, j] = squareOf(entry.place);
    let alone = true;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        const other = best.get(`${i + di},${j + dj}`);
        if (
          other &&
          other !== entry &&
          distance(other.place.pos, entry.place.pos) < WELL_APART_M &&
          better(other, entry)
        )
          alone = false;
      }
    }
    if (alone) entry.place.well = true;
  }
}

const indexes = new WeakMap<GlobeMap, Buckets>();

/** Places around a point, the closest first. */
export function placesNear(map: GlobeMap, pos: Vec2, radiusM: number): Place[] {
  let index = indexes.get(map);
  if (!index) {
    index = new Buckets(map.radiusM + 1, 100, map.places.length, (i, box) => {
      const { x, y } = map.places[i]!.pos;
      box.x0 = box.x1 = x;
      box.y0 = box.y1 = y;
    });
    indexes.set(map, index);
  }
  const out: Array<{ place: Place; d: number }> = [];
  index.near(pos.x - radiusM, pos.y - radiusM, pos.x + radiusM, pos.y + radiusM, (i) => {
    const place = map.places[i]!;
    const d = distance(place.pos, pos);
    if (d <= radiusM) out.push({ place, d });
  });
  return out.sort((a, b) => a.d - b.d).map((o) => o.place);
}
