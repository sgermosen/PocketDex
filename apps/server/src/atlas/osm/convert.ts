/** OpenStreetMap elements in, region pack out. The same input always gives the same pack. */
import type { AtlasPack, Vec2 } from '@game/core';
import type { Line } from '../geometry.ts';
import { centroid, clipRing, flat, flatRing, signedArea, simplifyLine, simplifyRing } from '../geometry.ts';
import type { Tile } from '../tile.ts';
import { frameOf, toMetres } from '../tile.ts';
import { letOthersWork } from '../turns.ts';
import type { Projector } from './areas.ts';
import { AreaIndex, areaOf } from './areas.ts';
import { circlesAround, insideOf } from './edges.ts';
import { openParks, openPools, seaIn, townAround } from './land.ts';
import type { RoughPack } from './limits.ts';
import { fitIntoLimit } from './limits.ts';
import type { NamedWay } from './names.ts';
import { namesOn } from './names.ts';
import { withHoles } from './rings.ts';
import { band, cleanRoads } from './roads.ts';
import type { Found } from './sort.ts';
import { sortOut, TOLERANCE } from './sort.ts';
import { spotsIn } from './spots.ts';
import type { Area, OsmElement } from './types.ts';

/** The licence asks for this line wherever the map is shown. */
export const OSM_ATTRIBUTION = '© OpenStreetMap contributors (ODbL), openstreetmap.org/copyright';

/** Houses are small: the usual tolerance would turn them into triangles. */
const HOUSE_TOLERANCE = 1.2;
const SMALLEST_HOUSE_M2 = 14;
/** Water is dangerous for small children, however small it is. On the map it is at least this big, so everybody sees it. */
const SMALLEST_POND_M2 = 50;
/** Things just outside of the tile still count, for example closed ground beside a path. */
const MARGIN = 100;

export async function convertOsm(
  tile: Tile,
  elements: readonly OsmElement[],
  { now, maxBytes }: { now: number; maxBytes?: number },
): Promise<AtlasPack> {
  const found = await sortOut(elements, projectorFor(tile), frameOf(tile, MARGIN));
  const closed = new AreaIndex(found.closed);
  const openPark = openParks(found);
  const parks = new AreaIndex([...openPark.values()]);
  await letOthersWork();
  const { gates, yards } = found;
  const isTown = townAround(found);
  const roads = await cleanRoads(found.roads, { closed, parks, gates, yards, isTown }, tile, TOLERANCE);
  await letOthersWork();
  const lakes = [...found.water.flatMap(visible), ...seaIn(tile, found)];
  const pools = found.pools.flatMap(visible);
  const water = new AreaIndex([...lakes, ...pools]);
  const quiet = circlesAround(found.edges, tile);
  const spots = spotsIn(tile, found, openPark, { roads, parks, water, closed, isSteep: insideOf(quiet) });
  lakes.push(...openPools(pools, { roads, parks: [...openPark.values()], spots }));

  await letOthersWork();
  const names = namesOn(signsOf(found, isTown), tile).filter(
    // the way there is gone, see cleanRoads
    ({ c, x, y }) => c !== 'path' || !closed.at({ x, y }),
  );
  await letOthersWork();
  const rough: RoughPack = {
    id: tile.id,
    origin: tile.origin,
    roads: roads.flatMap(({ c, sidewalk, line }) => {
      const p = flat(line);
      return p.length >= 4 ? [{ c, p, sidewalk }] : [];
    }),
    parks: [...openPark.values()].flatMap((area) => outline(area, tile)),
    water: [
      ...lakes.flatMap((area) => outline(area, tile)),
      ...found.streams.flatMap(({ line, width }) => streamBands(line, width, water, tile)),
    ],
    buildings: found.houses.flatMap(({ area, h }) => house(area, h, tile)),
    spots,
    ...(names.length ? { names } : {}),
    ...(quiet.length ? { quiet } : {}),
    attribution: OSM_ATTRIBUTION,
    fetchedAt: now,
  };
  return fitIntoLimit(rough, tile, maxBytes);
}

/** Nobody knows from the map alone whether some streets are quiet: in a town they are, as in cleanRoads. */
function* signsOf({ named }: Found, isTown: (p: Vec2) => boolean): Generator<NamedWay> {
  for (const { c, isUnclear, name, line } of named)
    yield { c: isUnclear && isTown(line[line.length >> 1]!) ? 'street' : c, name, line };
}

/** The same place always gives exactly the same numbers, so lines that met before still do. */
const projectorFor =
  (tile: Tile): Projector =>
  (geometry) => {
    const line: Vec2[] = [];
    for (const p of geometry ?? []) if (p) line.push(toMetres(tile, { lat: p.lat, lng: p.lon }));
    return line;
  };

function outline({ outer, holes }: Area, tile: Tile): number[][] {
  const cut = (ring: Line): Vec2[] => clipRing(ring, frameOf(tile));
  const shore = cut(outer);
  if (shore.length < 3) return [];
  const p = flatRing(withHoles({ outer: shore, holes: holes.map(cut).filter((hole) => hole.length >= 3) }));
  return p.length >= 6 ? [p] : [];
}

/** Makes a small pond grow around its middle. */
function visible(pond: Area): Area[] {
  const size = areaOf(pond);
  if (size >= SMALLEST_POND_M2) return [pond];
  if (size < 1) return [];
  const middle = centroid(pond.outer);
  const grow = Math.sqrt(SMALLEST_POND_M2 / size);
  const further = (p: Vec2): Vec2 => ({
    x: middle.x + (p.x - middle.x) * grow,
    y: middle.y + (p.y - middle.y) * grow,
  });
  return [{ outer: pond.outer.map(further), holes: [] }];
}

/** The parts of a river line that do not run through a lake or a river that has its own outline. */
function streamBands(line: Line, width: number, lakes: AreaIndex, tile: Tile): number[][] {
  const parts: Vec2[][] = [];
  let part: Vec2[] | undefined;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    if (lakes.at({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })) part = undefined;
    else if (part) part.push(b);
    else {
      part = [a, b];
      parts.push(part);
    }
  }
  return parts.flatMap((p) => outline({ outer: band(simplifyLine(p, TOLERANCE), width), holes: [] }, tile));
}

/** A house at the border belongs to the tile that has its middle. */
function house({ outer }: Area, h: number, tile: Tile): AtlasPack['buildings'] {
  const { x, y } = centroid(outer);
  if (Math.abs(signedArea(outer)) < SMALLEST_HOUSE_M2) return [];
  if (x < 0 || y < 0 || x >= tile.width || y >= tile.height) return [];
  const ring = signedArea(outer) < 0 ? [...outer].reverse() : outer;
  const p = flatRing(simplifyRing(ring, HOUSE_TOLERANCE));
  return p.length >= 6 ? [{ h, p }] : [];
}
