/** Puts region packs together: one flat plane in metres around the centre of the globe. */
import type { AtlasPack, LatLng, QuietCircle, RoadClass, SpotKind, Vec2 } from '@game/core';
import { project } from '@game/core';
import type { Box } from '../geometry/lines.ts';
import { cutLineToBox, cutLineToDisc, exact, hypot, lengthOf } from '../geometry/lines.ts';
import { centreOf, convexHull, isSimple, reversed, signedArea, tidyRing } from '../geometry/rings.ts';
import { uniteSteps } from '../geometry/union.ts';
import type { Steps } from '../steps.ts';
import type { PlacedGlobe } from '../types.ts';

export interface Joined {
  roads: Array<{ c: RoadClass; p: number[] }>;
  parks: number[][];
  water: number[][];
  buildings: Array<{ h: number; p: number[] }>;
  spots: Array<{ pos: Vec2; k: SpotKind }>;
  quiet: QuietCircle[];
  attribution: string;
}

const ROAD_CLASSES: readonly string[] = ['major', 'street', 'path'] satisfies RoadClass[];
/** Coordinates are rounded to 1 m in every pack on its own: the same point may differ by this much. */
const SEAM_M = 3;
/** Fine enough for a ditch: nobody keeps a distance to water that is lost here. */
const WATER_STEP_M = 1.5;
const MIN_ROAD_M = 3;
const MIN_HOUSE_M2 = 14;
const RAD = Math.PI / 180;
/** So many roads or houses between two pauses. */
const PAUSE = 32;

/** Moves a list of coordinates from the plane of a pack to the plane of the globe. */
const mover = (globe: PlacedGlobe, origin: AtlasPack['origin']): ((p: readonly number[]) => number[]) => {
  const at = project(globe.center, origin);
  const scale = Math.cos(globe.center.lat * RAD) / Math.cos(origin.lat * RAD);
  return (p) => p.map((v, i) => exact(i % 2 ? v + at.y : v * scale + at.x));
};

/** The edges of a tile in degrees and how wide it is, or null for a name that is not a tile. */
function edgesOf(id: string): { south: number; west: number; north: number; degrees: number } | null {
  const match = /^(\d+)\/(\d+)\/(\d+)$/.exec(id);
  if (!match) return null;
  const [z, x, y] = match.slice(1).map(Number) as [number, number, number];
  const n = 2 ** z;
  const latOf = (row: number): number => Math.atan(Math.sinh(Math.PI * (1 - (2 * row) / n))) / RAD;
  return { south: latOf(y + 1), west: (x / n) * 360 - 180, north: latOf(y), degrees: 360 / n };
}

/** Where the metres of a tile begin: its corner in the south-west. */
export function cornerOf(id: string): LatLng | null {
  const tile = edgesOf(id);
  return tile && { lat: tile.south, lng: tile.west };
}

/** The tile of a pack in metres around the centre, or null for a pack that is not a tile. */
function tileBox(globe: PlacedGlobe, pack: AtlasPack): Box | null {
  const tile = edgesOf(pack.id);
  if (!tile) return null;
  const { south, west, degrees } = tile;
  const off = Math.abs(((pack.origin.lng - west + 540) % 360) - 180) + Math.abs(pack.origin.lat - south);
  if (off > 0.01) return null;
  const a = project(globe.center, { lat: south, lng: west });
  const width = degrees * project({ lat: globe.center.lat, lng: 0 }, { lat: globe.center.lat, lng: 1 }).x;
  const north = project(globe.center, { lat: tile.north, lng: west }).y;
  return { x0: exact(a.x), y0: exact(a.y), x1: exact(a.x + width), y1: exact(north) };
}

const usable = (p: unknown, points: number): p is number[] =>
  Array.isArray(p) && p.length >= points * 2 && p.length % 2 === 0 && p.every((v) => Number.isFinite(v));

interface CutRoad {
  c: RoadClass;
  p: number[];
  pack: number;
}

/** Connects roads that two packs have cut at their common border. */
function* stitch(roads: CutRoad[], boxes: ReadonlyArray<Box | null>): Steps<CutRoad[]> {
  const onBorder = (x: number, y: number): boolean =>
    boxes.some(
      (b) =>
        b !== null &&
        (Math.min(Math.abs(x - b.x0), Math.abs(x - b.x1)) < SEAM_M ||
          Math.min(Math.abs(y - b.y0), Math.abs(y - b.y1)) < SEAM_M),
    );
  const loose: Array<{ road: CutRoad; last: boolean; x: number; y: number }> = [];
  for (const road of roads) {
    const { p } = road;
    if (onBorder(p[0]!, p[1]!)) loose.push({ road, last: false, x: p[0]!, y: p[1]! });
    if (onBorder(p[p.length - 2]!, p[p.length - 1]!))
      loose.push({ road, last: true, x: p[p.length - 2]!, y: p[p.length - 1]! });
  }
  const pairs: Array<{ a: (typeof loose)[number]; b: (typeof loose)[number]; d: number }> = [];
  yield;
  for (let i = 0; i < loose.length; i++) {
    if (i % PAUSE === 0) yield;
    for (let k = i + 1; k < loose.length; k++) {
      const a = loose[i]!;
      const b = loose[k]!;
      if (a.road.pack === b.road.pack || a.road.c !== b.road.c) continue;
      const d = hypot(a.x - b.x, a.y - b.y);
      if (d <= SEAM_M) pairs.push({ a, b, d });
    }
  }
  pairs.sort((p, q) => p.d - q.d);
  const used = new Set<object>();
  const gone = new Set<CutRoad>();
  yield;
  for (const [i, { a, b }] of pairs.entries()) {
    if (i % PAUSE === 0) yield;
    if (used.has(a) || used.has(b) || a.road === b.road) continue;
    used.add(a);
    used.add(b);
    const head = a.last ? a.road.p : reversed(a.road.p);
    const tail = b.last ? reversed(b.road.p) : b.road.p;
    const middle = [(a.x + b.x) / 2, (a.y + b.y) / 2];
    const merged: CutRoad = { ...a.road, p: [...head.slice(0, -2), ...middle, ...tail.slice(2)] };
    gone.add(a.road);
    gone.add(b.road);
    roads.push(merged);
    // the far ends of both lines now belong to the merged one
    for (const end of loose) {
      if (used.has(end) || (end.road !== a.road && end.road !== b.road)) continue;
      end.last = end.road === b.road;
      end.road = merged;
    }
  }
  return roads.filter((r) => !gone.has(r));
}

function* joinBuildings(
  globe: PlacedGlobe,
  packs: readonly AtlasPack[],
  boxes: ReadonlyArray<Box | null>,
): Steps<Joined['buildings']> {
  const out: Joined['buildings'] = [];
  const seen = new Map<string, Array<{ x: number; y: number; area: number }>>();
  for (const [k, pack] of packs.entries()) {
    const move = mover(globe, pack.origin);
    const box = packs.length > 1 ? boxes[k] : null;
    for (const [n, b] of (pack.buildings ?? []).entries()) {
      if (n % PAUSE === 0) yield;
      if (!usable(b.p, 3)) continue;
      let ring = tidyRing(move(b.p), 0.2);
      if (ring.length >= 6 && !isSimple(ring)) ring = tidyRing(convexHull(ring), 0.2);
      if (ring.length < 6) continue;
      const area = signedArea(ring);
      if (Math.abs(area) < MIN_HOUSE_M2) continue;
      const { x, y } = centreOf(ring);
      let reach = 0;
      for (let i = 0; i < ring.length; i += 2) reach = Math.max(reach, hypot(ring[i]!, ring[i + 1]!));
      if (reach > globe.radiusM - 3) continue;
      if (box && (x < box.x0 - SEAM_M || x > box.x1 + SEAM_M || y < box.y0 - SEAM_M || y > box.y1 + SEAM_M)) continue;
      // the same house in two packs, or twice in one
      const [i, j] = [Math.round(x / 8), Math.round(y / 8)];
      let twin = false;
      for (let dj = -1; dj <= 1 && !twin; dj++) {
        for (let di = -1; di <= 1 && !twin; di++) {
          twin = (seen.get(`${i + di},${j + dj}`) ?? []).some(
            (s) => hypot(s.x - x, s.y - y) < SEAM_M && Math.abs(s.area / area) > 0.8 && Math.abs(s.area / area) < 1.25,
          );
        }
      }
      if (twin) continue;
      const key = `${i},${j}`;
      seen.set(key, [...(seen.get(key) ?? []), { x, y, area }]);
      out.push({
        h: Number.isFinite(b.h) ? Math.min(150, Math.max(2.5, b.h)) : 6,
        p: area > 0 ? ring : reversed(ring),
      });
    }
  }
  return out;
}

/** Does a circle touch the border of a square, or lie outside? In a town with many steps nobody compares it with all the others. */
const isAtSeam = ({ x0, y0, x1, y1 }: Box, x: number, y: number, r: number): boolean =>
  Math.min(x - x0, y - y0, x1 - x, y1 - y) < r + SEAM_M;

export function* joinPacks(globe: PlacedGlobe, packs: readonly AtlasPack[]): Steps<Joined> {
  const { radiusM } = globe;
  const boxes = packs.map((p) => tileBox(globe, p));
  const several = packs.length > 1;
  let roads: CutRoad[] = [];
  const parks: number[][] = [];
  const water: number[][] = [];
  const spots: Joined['spots'] = [];
  const quiet: QuietCircle[] = [];
  for (const [k, pack] of packs.entries()) {
    const move = mover(globe, pack.origin);
    const box = several ? boxes[k] : null;
    for (const [n, r] of (pack.roads ?? []).entries()) {
      if (n % PAUSE === 0) yield;
      if (!ROAD_CLASSES.includes(r.c) || !usable(r.p, 2)) continue;
      const p = move(r.p);
      for (const part of box ? cutLineToBox(p, box) : [p]) roads.push({ c: r.c, p: part, pack: k });
    }
    for (const [n, ring] of (pack.parks ?? []).entries()) {
      if (n % PAUSE === 0) yield;
      if (usable(ring, 3)) parks.push(move(ring));
    }
    for (const [n, ring] of (pack.water ?? []).entries()) {
      if (n % PAUSE === 0) yield;
      if (usable(ring, 3)) water.push(move(ring));
    }
    for (const s of pack.spots ?? []) {
      if (!Number.isFinite(s.x) || !Number.isFinite(s.y)) continue;
      const [x, y] = move([s.x, s.y]) as [number, number];
      if (hypot(x, y) > radiusM) continue;
      if (!spots.some((o) => o.k === s.k && hypot(o.pos.x - x, o.pos.y - y) < SEAM_M))
        spots.push({ pos: { x, y }, k: s.k });
    }
    for (const { x: east, y: north, r } of pack.quiet ?? []) {
      if (![east, north, r].every(Number.isFinite)) continue;
      const [x, y] = move([east, north]) as [number, number];
      // a circle at a seam is in both squares
      const known = box && isAtSeam(box, x, y, r) && quiet.some((o) => o.r >= r && hypot(o.x - x, o.y - y) < SEAM_M);
      if (!known && hypot(x, y) < radiusM + r) quiet.push({ x, y, r });
    }
    yield;
  }
  if (several) roads = yield* stitch(roads, boxes);
  const inside: Joined['roads'] = [];
  for (const [n, { c, p }] of roads.entries()) {
    if (n % PAUSE === 0) yield;
    for (const part of cutLineToDisc(p, radiusM)) if (lengthOf(part) >= MIN_ROAD_M) inside.push({ c, p: part });
  }
  const unite = { radiusM, closeM: SEAM_M, minAreaM2: 40 };
  return {
    roads: inside,
    parks: yield* uniteSteps(parks, { ...unite, stepM: radiusM > 1400 ? 3 : 2 }),
    water: yield* uniteSteps(water, { ...unite, stepM: WATER_STEP_M }),
    buildings: yield* joinBuildings(globe, packs, boxes),
    spots,
    quiet,
    attribution: [...new Set(packs.map((p) => p.attribution).filter(Boolean))].join(' · '),
  };
}
