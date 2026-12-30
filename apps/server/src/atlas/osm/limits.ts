/**
 * Keeps packs small enough for a phone on a bad network. Dense square kilometres give first, and in them the smallest
 * houses and the paths beside streets. The names of the streets go after all houses. Where nobody may wait is never given up.
 */
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import type { AtlasPack, RoadClass, StreetName, Vec2 } from '@game/core';
import { boxOf, distanceToSegment, Grid } from '../geometry.ts';
import type { Tile } from '../tile.ts';
import { letOthersWork } from '../turns.ts';

const compress = promisify(gzip);

export const MAX_COMPRESSED_BYTES = 1_500_000;
/** Size is counted in corners. Every new line or house takes about as much as two more. */
const cost = (p: readonly number[]): number => p.length / 2 + 2;
const costOf = (list: ReadonlyArray<{ p: number[] }>): number => list.reduce((sum, r) => sum + cost(r.p), 0);
/** Roads may use this share, and whatever houses and areas do not need, before they have to give something up. */
const SHARE_FOR_ROADS = 0.45;
/** The name of a street takes about as much as so many corners. */
const NAME = 5;
/** A circle in which nobody waits. */
const CIRCLE = 2;
/** Metres. A name lies on its street, and the corners of the street have been moved a little to save some of them. */
const ON_THE_WAY_M = 5;
/** Below this only parks, water and circles are left, which are never given up. */
const NOTHING_LEFT = 500;

export interface RoughPack extends Omit<AtlasPack, 'roads'> {
  roads: Array<AtlasPack['roads'][number] & { sidewalk: boolean }>;
}

export async function fitIntoLimit(rough: RoughPack, tile: Tile, maxBytes = MAX_COMPRESSED_BYTES): Promise<AtlasPack> {
  let corners = costOf(rough.roads) + costOf(rough.buildings) + costOfAreas(rough) + NAME * (rough.names?.length ?? 0);
  let share = 1;
  for (;;) {
    await letOthersWork();
    const pack = share === 1 ? plain(rough, rough.roads, rough.buildings, rough.names) : thin(rough, tile, corners);
    // the fast level is a few per cent bigger than what is sent, so the result is on the safe side
    const bytes = (await compress(JSON.stringify(pack), { level: 3 })).length;
    if (bytes <= maxBytes || corners < NOTHING_LEFT) return pack;
    share = Math.min(0.95, (maxBytes / bytes) * 0.97);
    corners *= share;
  }
}

/** Of everything that is never given up. */
const costOfAreas = ({ parks, water, quiet = [] }: RoughPack): number =>
  [...parks, ...water].reduce((sum, p) => sum + cost(p), CIRCLE * quiet.length);

const plain = (
  { names: _, ...rough }: RoughPack,
  roads: RoughPack['roads'],
  buildings: AtlasPack['buildings'],
  names: readonly StreetName[] = [],
): AtlasPack => ({
  ...rough,
  roads: roads.map(({ c, p }) => ({ c, p })),
  buildings,
  ...(names.length ? { names: [...names] } : {}),
});

function thin(rough: RoughPack, tile: Tile, corners: number): AtlasPack {
  let { roads } = rough;
  const length = (p: readonly number[]): number => {
    let sum = 0;
    for (let i = 2; i < p.length; i += 2) sum += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!);
    return sum;
  };
  const forRoads = Math.max(corners * SHARE_FOR_ROADS, corners - costOf(rough.buildings) - costOfAreas(rough));
  if (costOf(roads) > forRoads) roads = roads.filter((r) => !r.sidewalk);
  if (costOf(roads) > forRoads) {
    // the shortest paths are missed least; big roads go last, because nobody must wait where one is missing
    const rank = (r: (typeof roads)[number]): number => ({ path: 0, street: 1e6, major: 1e9 })[r.c] + length(r.p);
    const byLength = [...roads].sort((a, b) => rank(b) - rank(a));
    let room = forRoads;
    const kept = new Set(
      byLength.filter((r) => {
        room -= cost(r.p);
        return room >= 0;
      }),
    );
    roads = roads.filter((r) => kept.has(r));
  }
  const left = corners - costOf(roads) - costOfAreas(rough);
  // big roads come first in the list, and a house is missed less than a name
  const names = namesBeside(roads, rough).slice(0, Math.max(0, Math.floor(left / NAME)));
  return plain(rough, roads, thinBuildings(rough.buildings, tile, left - NAME * names.length), names);
}

/** No word stands where its street has gone. In an old town where some footpaths had to go, the streets for walkers keep theirs. */
function namesBeside(roads: RoughPack['roads'], rough: RoughPack): readonly StreetName[] {
  const { names = [] } = rough;
  const here = new Set(roads);
  const gone = new Set(rough.roads.filter((r) => !here.has(r)).map((r) => r.c));
  if (!names.some(({ c }) => gone.has(c))) return names;
  const pieces = new Grid<{ c: RoadClass; a: Vec2; b: Vec2 }>(100);
  for (const { c, p } of roads) {
    if (!gone.has(c)) continue;
    for (let i = 2; i < p.length; i += 2) {
      const [a, b] = [
        { x: p[i - 2]!, y: p[i - 1]! },
        { x: p[i]!, y: p[i + 1]! },
      ];
      pieces.add(boxOf([a, b], ON_THE_WAY_M), { c, a, b });
    }
  }
  return names.filter(
    ({ c, x, y }) =>
      !gone.has(c) ||
      [...pieces.near(boxOf([{ x, y }]))].some(
        (one) => one.c === c && distanceToSegment(x, y, one.a, one.b) <= ON_THE_WAY_M,
      ),
  );
}

function thinBuildings(buildings: AtlasPack['buildings'], tile: Tile, corners: number): AtlasPack['buildings'] {
  const squares = new Map<number, AtlasPack['buildings']>();
  const columns = Math.ceil(tile.width / 1000);
  for (const building of buildings) {
    const key = Math.floor(building.p[1]! / 1000) * columns + Math.floor(building.p[0]! / 1000);
    const list = squares.get(key);
    if (list) list.push(building);
    else squares.set(key, [building]);
  }
  // the limit per square kilometre at which all of them together use exactly the room there is
  let limit = Number.POSITIVE_INFINITY;
  let room = Math.max(0, corners);
  const sizes = [...squares.values()].map(costOf).sort((a, b) => a - b);
  for (const [i, wanted] of sizes.entries()) {
    const equal = room / (sizes.length - i);
    if (wanted > equal) {
      limit = equal;
      break;
    }
    room -= wanted;
  }
  if (limit === Number.POSITIVE_INFINITY) return buildings;
  const kept = new Set<AtlasPack['buildings'][number]>();
  for (const list of squares.values()) {
    let left = limit;
    for (const building of [...list].sort((a, b) => footprint(b.p) - footprint(a.p))) {
      left -= cost(building.p);
      if (left < 0) break;
      kept.add(building);
    }
  }
  return buildings.filter((b) => kept.has(b));
}

function footprint(p: readonly number[]): number {
  let sum = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) sum += p[j]! * p[i + 1]! - p[i]! * p[j + 1]!;
  return Math.abs(sum);
}
