/** Finds the place where a child can really stand: next to a path, away from big roads, water and closed ground. */
import type { AtlasPack, SpotKind, Vec2 } from '@game/core';
import { distanceBetween, distanceToSegment, Grid, innerPoint, nearestOnSegment } from '../geometry.ts';
import type { Tile } from '../tile.ts';
import { AreaIndex, areaOf, isInside, LineIndex, PointIndex } from './areas.ts';
import { withHoles } from './rings.ts';
import type { Road } from './roads.ts';
import { spotKind } from './rules.ts';
import type { Found } from './sort.ts';
import type { Area } from './types.ts';

interface Candidate {
  k: SpotKind;
  p: Vec2;
  /** Outline of the park or the building, if it has one. */
  area: Area | undefined;
}

interface Surroundings {
  walkways: LineIndex;
  bigRoads: LineIndex;
  water: AreaIndex;
  buildings: AreaIndex;
  closed: AreaIndex;
  /** Too close to an edge, see edges.ts. */
  isSteep(p: Vec2): boolean;
}

/** The first ones win when two places are close to each other. */
const ORDER: readonly SpotKind[] = ['playground', 'library', 'museum', 'fountain', 'plaza', 'garden', 'sport', 'park'];
/** People walk everywhere on them, not only on paths. */
const OPEN_AIR: readonly SpotKind[] = ['plaza', 'playground'];
const SMALLEST_PARK_M2 = 1000;
const NEXT_TO_PATH = 12;
/** How far the way to an entrance may be, for places without an outline and for big parks. */
const REACH = 45;
const REACH_INSIDE = 260;
const BIG_ROAD_DISTANCE = 15;
/** A playground or a sports field this close to a school is probably theirs. */
const SCHOOL_DISTANCE = 60;
const APART = 25;
const APART_SAME_KIND = 70;

export function spotsIn(
  tile: Tile,
  { places, greens, houses, schools }: Found,
  openPark: ReadonlyMap<Area, Area>,
  {
    roads,
    parks,
    ...around
  }: {
    roads: readonly Road[];
    parks: AreaIndex;
    water: AreaIndex;
    closed: AreaIndex;
    isSteep: Surroundings['isSteep'];
  },
): AtlasPack['spots'] {
  const isPark = new Set(greens);
  const schoolsNear = new PointIndex(schools, SCHOOL_DISTANCE);
  const candidates = places.flatMap(({ tags, at }): Candidate[] => {
    const area = 'outer' in at ? (isPark.has(at) ? openPark.get(at) : at) : undefined;
    // a park of which nothing is left
    if ('outer' in at && !area) return [];
    const p = 'outer' in at ? innerPoint(withHoles(area!)) : at;
    const k = spotKind(tags, parks.at(p) !== undefined);
    if (!k || (k === 'park' && area && areaOf(area) < SMALLEST_PARK_M2)) return [];
    if ((k === 'playground' || k === 'sport') && schoolsNear.count(p)) return [];
    return [{ k, p, area }];
  });
  const linesOf = (wanted: (road: Road) => boolean): LineIndex =>
    new LineIndex(roads.filter(wanted).map((r) => r.line));
  const spots = placeSpots(candidates, {
    ...around,
    walkways: linesOf((r) => r.c !== 'major'),
    bigRoads: linesOf((r) => r.c === 'major'),
    buildings: new AreaIndex(houses.map((b) => b.area)),
  });
  // every place belongs to exactly one tile
  return spots
    .filter(({ x, y }) => x >= 0 && y >= 0 && x < tile.width && y < tile.height)
    .map(({ x, y, k }) => ({ x: Math.round(x), y: Math.round(y), k }));
}

function placeSpots(candidates: readonly Candidate[], around: Surroundings): Array<Vec2 & { k: SpotKind }> {
  const placed: Array<Vec2 & { k: SpotKind }> = [];
  const taken = new Grid<Vec2 & { k: SpotKind }>(APART_SAME_KIND);
  const sorted = [...candidates].sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k));
  for (const { k, p, area } of sorted) {
    const at = standingPlace(p, area, OPEN_AIR.includes(k) ? REACH : NEXT_TO_PATH, around);
    if (!at) continue;
    const box = { left: at.x - 70, right: at.x + 70, bottom: at.y - 70, top: at.y + 70 };
    const crowded = [...taken.near(box)].some((o) => distanceBetween(o, at) < (o.k === k ? APART_SAME_KIND : APART));
    if (crowded) continue;
    const spot = { x: at.x, y: at.y, k };
    placed.push(spot);
    taken.add({ left: at.x, right: at.x, bottom: at.y, top: at.y }, spot);
  }
  return placed;
}

function standingPlace(p: Vec2, area: Area | undefined, enough: number, around: Surroundings): Vec2 | undefined {
  const { walkways, bigRoads, water, buildings, closed, isSteep } = around;
  if (closed.at(p)) return undefined;
  const isGood = (q: Vec2): boolean => {
    if (closed.at(q) || water.at(q) || buildings.at(q) || isSteep(q)) return false;
    for (const [a, b] of bigRoads.near(q, BIG_ROAD_DISTANCE)) {
      if (distanceToSegment(q.x, q.y, a, b) < BIG_ROAD_DISTANCE) return false;
    }
    return true;
  };
  const near = (radius: number): Array<Vec2 & { distance: number }> =>
    [...walkways.near(p, radius)].map(([a, b]) => nearestOnSegment(p, a, b)).sort((a, b) => a.distance - b.distance);
  const close = near(REACH);
  if (close[0] && close[0].distance <= enough && isGood(p)) return p;
  const inside = area ? near(REACH_INSIDE).find((q) => isInside(q, area) && isGood(q)) : undefined;
  return inside ?? close.find((q) => q.distance <= REACH && isGood(q)) ?? entrance(area, around, isGood);
}

/** The first good place on a path beside the outline, for parks without paths and houses set back from the street. */
function entrance(area: Area | undefined, { walkways }: Surroundings, isGood: (q: Vec2) => boolean): Vec2 | undefined {
  if (!area) return undefined;
  const found = area.outer.flatMap((p) =>
    [...walkways.near(p, REACH)].map(([a, b]) => nearestOnSegment(p, a, b)).filter((q) => q.distance <= REACH),
  );
  return found.sort((a, b) => a.distance - b.distance).find(isGood);
}
