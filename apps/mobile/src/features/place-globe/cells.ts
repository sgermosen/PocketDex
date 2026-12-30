/**
 * One square of the map, sorted into cells of a kilometre, so that a picture is made only of what it shows: a square of a large town has
 * 50,000 houses, and a neighbourhood a few hundred. Pure.
 */
import type { AtlasPack, LatLng, RoadClass, StreetName, Vec2 } from '@game/core';
import { project } from '@game/core';
import type { Mark } from './marks.ts';
import { marksOf } from './marks.ts';
import { namesOf } from './names.ts';

const CELL_M = 1_000;

/** Metres east and north. */
export interface Box {
  west: number;
  south: number;
  east: number;
  north: number;
}
/** What is drawn in one go. The points of a line are [x0, y0, x1, y1...] in metres from the origin of its square. */
export interface Bunch {
  box: Box;
  lines: number[][];
}
/** Holes only work in one piece with the outline around them, so an area is filled as a whole. Its edges do not have to be. */
export interface Area {
  filled: Bunch[];
  edges: Bunch[];
}
export interface CutSquare {
  id: string;
  origin: LatLng;
  parks: Area;
  water: Area;
  houses: Bunch[];
  roads: Record<RoadClass, Bunch[]>;
  /** Places that everybody knows, in metres from the origin. */
  marks: Mark[];
  /** The words of the streets, in metres as well. */
  names: StreetName[];
}

const nowhere = (): Box => ({
  west: Number.POSITIVE_INFINITY,
  south: Number.POSITIVE_INFINITY,
  east: Number.NEGATIVE_INFINITY,
  north: Number.NEGATIVE_INFINITY,
});
function widen(box: Box, line: readonly number[]): void {
  for (let i = 0; i < line.length; i += 2) {
    const x = line[i]!;
    const y = line[i + 1]!;
    if (x < box.west) box.west = x;
    if (x > box.east) box.east = x;
    if (y < box.south) box.south = y;
    if (y > box.north) box.north = y;
  }
}

class Cells {
  private readonly bunches = new Map<number, Bunch>();
  add(x: number, y: number, line: number[]): void {
    const key = Math.floor(x / CELL_M) * 10_000 + Math.floor(y / CELL_M);
    let bunch = this.bunches.get(key);
    if (!bunch) {
      bunch = { box: nowhere(), lines: [] };
      this.bunches.set(key, bunch);
    }
    widen(bunch.box, line);
    bunch.lines.push(line);
  }
  all = (): Bunch[] => [...this.bunches.values()];
}

function areaOf(lines: number[][]): Area {
  if (lines.length === 0) return { filled: [], edges: [] };
  const box = nowhere();
  const edges = new Cells();
  for (const line of lines) {
    widen(box, line);
    edges.add(line[0]!, line[1]!, line);
  }
  return { filled: [{ box, lines }], edges: edges.all() };
}

/** A long street belongs to every cell with the part that lies in it. The parts share a point, and the round ends hide the rest. */
function cutInto(cells: Cells, p: readonly number[]): void {
  let part = [p[0]!, p[1]!];
  let [cellX, cellY] = [Number.NaN, Number.NaN];
  for (let i = 2; i < p.length; i += 2) {
    const [x, y] = [(p[i - 2]! + p[i]!) / 2, (p[i - 1]! + p[i + 1]!) / 2];
    const [nextX, nextY] = [Math.floor(x / CELL_M), Math.floor(y / CELL_M)];
    if (part.length > 2 && (nextX !== cellX || nextY !== cellY)) {
      cells.add((cellX + 0.5) * CELL_M, (cellY + 0.5) * CELL_M, part);
      part = part.slice(-2);
    }
    [cellX, cellY] = [nextX, nextY];
    part.push(p[i]!, p[i + 1]!);
  }
  if (part.length > 2) cells.add((cellX + 0.5) * CELL_M, (cellY + 0.5) * CELL_M, part);
}

export function cut({ id, origin, roads, parks, water, buildings, spots, names }: AtlasPack): CutSquare {
  const houses = new Cells();
  for (const { p } of buildings) if (p.length >= 6) houses.add(p[0]!, p[1]!, p);
  const ways = { major: new Cells(), street: new Cells(), path: new Cells() };
  // a server that is newer than this app may know more kinds of ways
  for (const { c, p } of roads) if (ways[c] && p.length >= 4) cutInto(ways[c], p);
  return {
    id,
    origin,
    parks: areaOf(parks.filter((p) => p.length >= 6)),
    water: areaOf(water.filter((p) => p.length >= 6)),
    houses: houses.all(),
    roads: { major: ways.major.all(), street: ways.street.all(), path: ways.path.all() },
    marks: marksOf(spots),
    names: namesOf(names),
  };
}

/**
 * How a square lies on the flat ground around `ground`: where its origin is, and how much wider its metres are there. Every square counts
 * its metres east along its own southern edge, and further north the same degrees are fewer metres.
 */
export function lying(square: Pick<CutSquare, 'origin'>, ground: LatLng): Vec2 & { stretch: number } {
  const { lat, lng } = square.origin;
  const east = (origin: LatLng): number =>
    project(origin, { lat, lng: lng + 0.01 }).x - project(origin, { lat, lng }).x;
  return { ...project(ground, square.origin), stretch: east(ground) / east(square.origin) };
}
