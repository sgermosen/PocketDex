/** Areas with holes, and a quick answer to "is this place inside one of them?". */
import type { Vec2 } from '@game/core';
import type { Box, Line } from '../geometry.ts';
import {
  boxOf,
  clipRing,
  distanceBetween,
  Grid,
  insideRing,
  sharedBox,
  signedArea,
  simplifyRing,
} from '../geometry.ts';
import { closedRings } from './rings.ts';
import type { Area, OsmElement, OsmPoint } from './types.ts';

export type Projector = (geometry: Array<OsmPoint | null> | undefined) => Vec2[];

export const areaOf = (area: Area): number =>
  Math.abs(signedArea(area.outer)) - area.holes.reduce((sum, hole) => sum + Math.abs(signedArea(hole)), 0);

const smallestFirst = (a: Area, b: Area): number => Math.abs(signedArea(a.outer)) - Math.abs(signedArea(b.outer));

/**
 * Outlines of a closed way or a multipolygon; anything else has none. Parts outside of the frame are left out at once:
 * a lake or a national park comes complete, with thousands of islands a hundred kilometres away.
 */
export function areasOf(element: OsmElement, project: Projector, frame: Box): Area[] {
  if (element.type === 'node') return [];
  const isNear = (ring: Line): boolean => sharedBox(boxOf(ring), frame) !== undefined;
  if (element.type === 'way') {
    const line = project(element.geometry);
    const [first, last] = [line[0], line[line.length - 1]];
    const isClosed = line.length > 3 && first?.x === last?.x && first?.y === last?.y;
    return isClosed && isNear(line) ? [{ outer: line.slice(0, -1), holes: [] }] : [];
  }
  if (element.tags?.type !== 'multipolygon') return [];
  const rings = (role: 'inner' | 'outer'): Vec2[][] =>
    closedRings(
      (element.members ?? [])
        .filter((m) => m.type === 'way' && (role === 'inner') === (m.role === 'inner'))
        .map((m) => project(m.geometry)),
    ).filter(isNear);
  const areas: Area[] = rings('outer').map((outer) => ({ outer, holes: [] }));
  if (areas.length > 1) areas.sort(smallestFirst);
  for (const hole of rings('inner')) {
    // the smallest outline around it, in case one island lies inside another area
    const around = areas.length > 1 ? areas.find((a) => insideRing(hole[0]!, a.outer)) : areas[0];
    around?.holes.push(hole);
  }
  return areas;
}

/**
 * The part of an area that a tile needs, with as few corners as possible. Simplified as a whole and cut afterwards, so
 * that the neighbours of a tile see the same line.
 */
export function trimmed(area: Area, frame: Box, tolerance: number, smallestHole: number): Area | undefined {
  const trim = (ring: Line): Vec2[] => clipRing(simplifyRing(ring, tolerance), frame);
  const outer = trim(area.outer);
  if (outer.length < 3) return undefined;
  const isBigEnough = (hole: Line): boolean => hole.length >= 3 && Math.abs(signedArea(hole)) >= smallestHole;
  return { outer, holes: area.holes.map(trim).filter(isBigEnough) };
}

export const isInside = (p: Vec2, area: Area): boolean =>
  insideRing(p, area.outer) && !area.holes.some((hole) => insideRing(p, hole));

export class AreaIndex {
  private readonly grid = new Grid<Area>(120);

  constructor(areas: readonly Area[]) {
    for (const area of areas) this.grid.add(boxOf(area.outer), area);
  }

  at(p: Vec2): Area | undefined {
    for (const area of this.near(boxOf([p]))) if (isInside(p, area)) return area;
    return undefined;
  }

  /** Everything that may touch a box. */
  near(box: Box): ReadonlySet<Area> {
    return this.grid.near(box);
  }
}

/** Single places, to ask how many are close by. */
export class PointIndex {
  private readonly grid: Grid<Vec2>;
  private readonly withinM: number;

  constructor(points: Iterable<Vec2>, withinM: number) {
    this.withinM = withinM;
    this.grid = new Grid(withinM);
    for (const p of points) this.grid.add(boxOf([p]), p);
  }

  count(p: Vec2): number {
    let count = 0;
    for (const q of this.grid.near(boxOf([p], this.withinM))) if (distanceBetween(p, q) < this.withinM) count++;
    return count;
  }
}

/** Pieces of lines, to ask for the nearest ones. */
export class LineIndex {
  private readonly grid = new Grid<readonly [Vec2, Vec2]>(40);

  constructor(lines: Iterable<Line>) {
    for (const line of lines) {
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1]!, line[i]!];
        const size = Math.hypot(b.x - a.x, b.y - a.y);
        // long straight pieces would fill many cells of the grid
        const count = Math.max(1, Math.ceil(size / 120));
        const at = (k: number): Vec2 => ({ x: a.x + ((b.x - a.x) * k) / count, y: a.y + ((b.y - a.y) * k) / count });
        for (let k = 0; k < count; k++) {
          const piece = [k ? at(k) : a, k + 1 === count ? b : at(k + 1)] as const;
          this.grid.add(boxOf(piece), piece);
        }
      }
    }
  }

  near(p: Vec2, radius: number): Iterable<readonly [Vec2, Vec2]> {
    return this.grid.near(boxOf([p], radius));
  }
}
