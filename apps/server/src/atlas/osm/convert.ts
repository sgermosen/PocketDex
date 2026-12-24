/** OpenStreetMap elements in, region pack out. The same input always gives the same pack. */
import type { AtlasPack, Vec2 } from '@game/core';
import type { Line } from '../geometry.ts';
import { centroid, clipRing, flat, flatRing, innerPoint, signedArea, simplifyLine, simplifyRing } from '../geometry.ts';
import type { Tile } from '../tile.ts';
import { toMetres } from '../tile.ts';
import type { Area, Projector } from './areas.ts';
import { AreaIndex, areaOf, areasOf, LineIndex } from './areas.ts';
import type { RoughPack } from './limits.ts';
import { fitIntoLimit, letOthersWork } from './limits.ts';
import { seaFrom, withHoles } from './rings.ts';
import type { Road } from './roads.ts';
import { band, cleanRoads } from './roads.ts';
import {
  buildingHeight,
  isBuilding,
  isClosedGround,
  isPublicGreen,
  isRailway,
  isSidewalk,
  isWater,
  roadClass,
  spotKind,
  streamWidth,
} from './rules.ts';
import type { Candidate } from './spots.ts';
import { placeSpots } from './spots.ts';
import type { OsmElement } from './types.ts';

/** The licence asks for this line wherever the map is shown. */
export const OSM_ATTRIBUTION = '© OpenStreetMap contributors (ODbL), openstreetmap.org/copyright';

const TOLERANCE = 2.5;
/** Houses are small: the same tolerance would turn them into triangles. */
const HOUSE_TOLERANCE = 1.2;
const SMALLEST = { green: 150, parkWithSpot: 1000, water: 60, hole: 120, house: 14 } as const;

export async function convertOsm(
  tile: Tile,
  elements: readonly OsmElement[],
  { now, maxBytes }: { now: number; maxBytes?: number },
): Promise<AtlasPack> {
  const found = await sortOut(elements, projectorFor(tile));
  const closed = new AreaIndex(found.closed);
  await letOthersWork();
  const roads = cleanRoads(found.roads, closed, found.rails, tile, TOLERANCE);
  await letOthersWork();
  const sea = seaFrom(found.coast, tile.width, tile.height);
  const water: Area[] = [...found.water, ...sea.map((outer) => ({ outer, holes: [] }))];
  const lakes = new AreaIndex(water);
  const greens = found.greens.filter((a) => areaOf(a) >= SMALLEST.green && !closed.at(innerPoint(a.outer)));

  const rough: RoughPack = {
    id: tile.id,
    origin: tile.origin,
    roads: [],
    parks: greens.flatMap((a) => outline(a, tile)),
    water: [
      ...water.filter((a) => areaOf(a) >= SMALLEST.water).flatMap((a) => outline(a, tile)),
      ...found.streams.flatMap(({ line, width }) => streamBands(line, width, lakes, tile)),
    ],
    buildings: found.houses.flatMap(({ area, h }) => house(area, h, tile)),
    spots: [],
    attribution: OSM_ATTRIBUTION,
    fetchedAt: now,
  };
  for (const { c, sidewalk, line } of roads) {
    const p = flat(line);
    if (p.length >= 4) rough.roads.push({ c, p, sidewalk });
  }

  await letOthersWork();
  const green = new AreaIndex(greens);
  const candidates = found.places.flatMap(({ tags, p, area }): Candidate[] => {
    const k = spotKind(tags, green.at(p) !== undefined);
    if (!k || (k === 'park' && area && areaOf(area) < SMALLEST.parkWithSpot)) return [];
    return [{ k, p, ...(area ? { area } : {}) }];
  });
  const spots = placeSpots(candidates, {
    walkways: new LineIndex(roads.filter((r) => r.c !== 'major').map((r) => r.line)),
    bigRoads: new LineIndex(roads.filter((r) => r.c === 'major').map((r) => r.line)),
    water: lakes,
    buildings: new AreaIndex(found.houses.map((b) => b.area)),
    closed,
  });
  for (const { x, y, k } of spots) {
    if (holds(tile, { x, y })) rough.spots.push({ x: Math.round(x), y: Math.round(y), k });
  }
  return fitIntoLimit(rough, tile, maxBytes);
}

interface Found {
  roads: Road[];
  rails: Line[];
  coast: Line[];
  streams: Array<{ line: Vec2[]; width: number }>;
  greens: Area[];
  water: Area[];
  closed: Area[];
  houses: Array<{ area: Area; h: number }>;
  places: Array<{ tags: NonNullable<OsmElement['tags']>; p: Vec2; area?: Area }>;
}

/** The same place always gives exactly the same numbers, so lines that met before still do. */
const projectorFor =
  (tile: Tile): Projector =>
  (geometry) => {
    const line: Vec2[] = [];
    for (const p of geometry ?? []) if (p) line.push(toMetres(tile, { lat: p.lat, lng: p.lon }));
    return line;
  };

async function sortOut(elements: readonly OsmElement[], project: Projector): Promise<Found> {
  const found: Found = {
    roads: [],
    rails: [],
    coast: [],
    streams: [],
    greens: [],
    water: [],
    closed: [],
    houses: [],
    places: [],
  };
  for (const [i, element] of elements.entries()) {
    if (i % 4000 === 3999) await letOthersWork();
    const { tags } = element;
    if (!tags) continue;
    if (element.type === 'node') {
      const [p] = project([element]);
      if (p) found.places.push({ tags, p });
      continue;
    }
    if (element.type === 'way') {
      const line = project(element.geometry);
      if (line.length < 2) continue;
      const c = roadClass(tags);
      if (c) found.roads.push({ c, sidewalk: isSidewalk(tags), line });
      if (isRailway(tags)) found.rails.push(line);
      if (tags['natural'] === 'coastline') found.coast.push(line);
      const width = streamWidth(tags);
      if (width) found.streams.push({ line, width });
    }
    for (const area of areasOf(element, project)) {
      if (isClosedGround(tags)) found.closed.push(area);
      if (isWater(tags)) found.water.push(area);
      else if (isPublicGreen(tags)) found.greens.push(area);
      if (isBuilding(tags)) found.houses.push({ area, h: buildingHeight(tags, areaOf(area)) });
      if (spotKind(tags, true)) found.places.push({ tags, p: innerPoint(area.outer), area });
    }
  }
  return found;
}

function outline(area: Area, tile: Tile): number[][] {
  const holes = area.holes.filter((h) => Math.abs(signedArea(h)) >= SMALLEST.hole).map((h) => simplifyRing(h, TOLERANCE));
  const ring = withHoles(simplifyRing(area.outer, TOLERANCE), holes);
  const p = flatRing(clipRing(ring, tile.width, tile.height));
  return p.length >= 6 ? [p] : [];
}

/** The parts of a river line that do not run through a lake or a river that has its own outline. */
function streamBands(line: Line, width: number, lakes: AreaIndex, tile: Tile): number[][] {
  const parts: Vec2[][] = [];
  let part: Vec2[] | undefined;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    if (lakes.at({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })) part = undefined;
    else if (part) part.push(b);
    else parts.push((part = [a, b]));
  }
  return parts.flatMap((p) => outline({ outer: band(simplifyLine(p, TOLERANCE), width), holes: [] }, tile));
}

function house({ outer }: Area, h: number, tile: Tile): AtlasPack['buildings'] {
  if (Math.abs(signedArea(outer)) < SMALLEST.house || !holds(tile, centroid(outer))) return [];
  const ring = signedArea(outer) < 0 ? [...outer].reverse() : outer;
  const p = flatRing(simplifyRing(ring, HOUSE_TOLERANCE));
  return p.length >= 6 ? [{ h, p }] : [];
}

/** Every place belongs to exactly one tile. */
const holds = (tile: Tile, p: Vec2): boolean => p.x >= 0 && p.y >= 0 && p.x < tile.width && p.y < tile.height;
