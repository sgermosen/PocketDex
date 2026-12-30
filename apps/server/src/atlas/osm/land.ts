/** What kind of land is it? Parks without closed ground, pools where everybody walks, the sea, and where a town is. */
import type { Vec2 } from '@game/core';
import { boxOf, centroid, distanceBetween, distanceToSegment } from '../geometry.ts';
import type { Tile } from '../tile.ts';
import { frameOf } from '../tile.ts';
import { AreaIndex, areaOf, LineIndex, PointIndex } from './areas.ts';
import { cutOut } from './cutouts.ts';
import { seaFrom } from './rings.ts';
import type { Road } from './roads.ts';
import type { Found } from './sort.ts';
import { trim } from './sort.ts';
import type { Area } from './types.ts';

const SMALLEST_PARK_M2 = 150;
/** Whoever waits beside a street stands five metres from its middle, and water has to be five metres away from there. */
const POOL_REACH_M = 12;
const TOWN = { withinM: 100, houses: 12 } as const;
const HOUSES_TO_CHECK = 400;

/** What is left of every park without the closed ground in it, by the area that `Found` has for it. */
export function openParks({ greens, closed, marsh }: Found): Map<Area, Area> {
  const grounds = new AreaIndex([...closed, ...marsh]);
  const open = new Map<Area, Area>();
  for (const green of greens) {
    const left = cutOut(green, grounds.near(boxOf(green.outer)));
    if (areaOf(left) >= SMALLEST_PARK_M2) open.set(green, left);
  }
  return open;
}

/**
 * The pools close to where somebody may wait: in a park, beside a street or a path, at a playground. A suburb in the south
 * has ten thousand others. They lie behind the houses, and who has one is nobody's business.
 */
export function openPools(
  pools: readonly Area[],
  { roads, parks, spots }: { roads: readonly Road[]; parks: readonly Area[]; spots: readonly Vec2[] },
): Area[] {
  if (!pools.length) return [];
  const inPark = new AreaIndex(parks);
  const near = new LineIndex([
    ...roads.filter((r) => r.c !== 'major').map((r) => r.line),
    ...parks.flatMap(({ outer, holes }) => [outer, ...holes].map((ring) => [...ring, ring[0]!])),
    ...spots.map((p) => [p, p]),
  ]);
  return pools.filter(({ outer }) => {
    const middle = centroid(outer);
    const reach = POOL_REACH_M + Math.max(...outer.map((p) => distanceBetween(p, middle)));
    const isClose = ([a, b]: readonly [Vec2, Vec2]): boolean => distanceToSegment(middle.x, middle.y, a, b) < reach;
    return inPark.at(middle) !== undefined || [...near.near(middle, reach)].some(isClose);
  });
}

/** A dozen houses close by are more than a farm. */
export function townAround({ houses }: Found): (p: Vec2) => boolean {
  const corners = new PointIndex(
    houses.map(({ area }) => area.outer[0]!),
    TOWN.withinM,
  );
  return (p) => corners.count(p) >= TOWN.houses;
}

/**
 * The sea, unless it covers most of the houses and streets: then there is a mistake in the coast line, and a region
 * without its sea is better than a town under water.
 */
export function seaIn(tile: Tile, { coast, houses, roads }: Found): Area[] {
  const sea = seaFrom(coast, tile.width, tile.height).flatMap((area) => trim(area, frameOf(tile)));
  if (!sea.length) return [];
  const land = [...houses.map(({ area }) => area.outer[0]!), ...roads.flatMap((r) => (r.c === 'street' ? r.line : []))];
  const some = land.filter((_, i) => i % Math.ceil(land.length / HOUSES_TO_CHECK) === 0);
  const water = new AreaIndex(sea);
  return some.filter((p) => water.at(p)).length > some.length / 2 ? [] : sea;
}
