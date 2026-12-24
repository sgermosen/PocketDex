/** Turns ways into the lines of a pack: only where a child may walk, joined, simplified, still meeting each other. */
import type { RoadClass, Vec2 } from '@game/core';
import type { Line } from '../geometry.ts';
import { boxOf, clipLine, simplifyLine } from '../geometry.ts';
import { letOthersWork } from '../turns.ts';
import type { AreaIndex } from './areas.ts';
import { isInside } from './areas.ts';
import type { Doors } from './network.ts';
import { reachable } from './network.ts';
import { joinLines, keyOf } from './rings.ts';
import type { Area } from './types.ts';

export interface Road {
  c: RoadClass;
  /** Path beside a street: the first to go when there is too much. */
  sidewalk: boolean;
  /** Streets and sidewalks, where a walk can begin. Not the tracks of a railway. */
  isStreet: boolean;
  /** The map does not say whether it is a quiet street in a town or a fast road outside of it. */
  isUnclear: boolean;
  line: Vec2[];
}

export interface RoadSurroundings extends Doors {
  closed: AreaIndex;
  parks: AreaIndex;
  /** Are there houses everywhere around? */
  isTown(p: Vec2): boolean;
}

export async function cleanRoads(
  roads: readonly Road[],
  around: RoadSurroundings,
  { width, height }: { width: number; height: number },
  tolerance: number,
): Promise<Road[]> {
  const cut: Road[] = [];
  const yards = new Set(around.yards);
  for (const [i, road] of roads.entries()) {
    if (i % 2000 === 1999) await letOthersWork();
    cut.push(...outsideOf(road, around, (fence) => yards.add(keyOf(fence))));
  }
  await letOthersWork();
  const open = reachable(
    cut,
    { gates: around.gates, yards },
    {
      isPark: (p) => around.parks.at(p) !== undefined,
      isElsewhere: (p) => p.x < 0 || p.y < 0 || p.x > width || p.y > height,
    },
  );
  await letOthersWork();
  const parts = open.flatMap((part) => clipLine(part.line, width, height).map((line) => ({ ...part, line })));
  const visits = countVisits(parts.map((p) => p.line));
  const out: Road[] = [];
  for (const c of ['major', 'street', 'path'] as const) {
    await letOthersWork();
    for (const sidewalk of [false, true]) {
      const same = parts.filter((p) => p.c === c && p.sidewalk === sidewalk);
      const lines = same.map((p) => p.line);
      for (const line of joinLines(lines, { mayJoin: (key) => visits.get(key) === 2 })) {
        const simple = simplifyLine(line, tolerance, (p) => visits.get(keyOf(p))! > 2);
        if (simple.length >= 2) out.push({ ...same[0]!, line: simple });
      }
    }
  }
  return out;
}

/**
 * Cuts a way where it enters or leaves closed ground. Inside, a path is gone. A street stays on the map as a big road,
 * so nothing waits beside it. Unclear streets are streets only where people live.
 */
function outsideOf(road: Road, { closed, isTown }: RoadSurroundings, atFence: (p: Vec2) => void): Road[] {
  if (road.c === 'major' && !road.isUnclear) return [road];
  const parts: Road[] = [];
  let current: Road | undefined;
  for (let i = 1; i < road.line.length; i++) {
    const [a, b] = [road.line[i - 1]!, road.line[i]!];
    const grounds = [...closed.near(boxOf([a, b]))];
    const stops = grounds.length ? [a, ...crossings(a, b, grounds), b] : [a, b];
    for (let k = 1; k < stops.length; k++) {
      const [from, to] = [stops[k - 1]!, stops[k]!];
      const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
      const isClosed = grounds.some((ground) => isInside(middle, ground));
      const open = road.isUnclear && isTown(middle) ? 'street' : road.c;
      const c = isClosed ? (open === 'path' ? undefined : 'major') : open;
      if (!c) {
        atFence(from);
        atFence(to);
        current = undefined;
      } else if (current?.c === c) current.line.push(to);
      else {
        current = { ...road, c, line: [from, to] };
        parts.push(current);
      }
    }
  }
  return parts;
}

/** Where the piece a-b crosses the outlines, in the order of the walk. */
function crossings(a: Vec2, b: Vec2, grounds: readonly Area[]): Vec2[] {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const shares: number[] = [];
  for (const ring of grounds.flatMap(({ outer, holes }) => [outer, ...holes])) {
    let c = ring[ring.length - 1]!;
    for (const d of ring) {
      const [ex, ey] = [d.x - c.x, d.y - c.y];
      const size = dx * ey - dy * ex;
      const share = ((c.x - a.x) * ey - (c.y - a.y) * ex) / size;
      const along = ((c.x - a.x) * dy - (c.y - a.y) * dx) / size;
      // false as well when both lines are parallel
      if (share > 0 && share < 1 && along >= 0 && along <= 1) shares.push(share);
      c = d;
    }
  }
  return shares.sort((p, q) => p - q).map((share) => ({ x: a.x + dx * share, y: a.y + dy * share }));
}

/** How many line ends meet at a place. A line that passes through counts as two. */
function countVisits(lines: readonly Line[]): Map<string, number> {
  const visits = new Map<string, number>();
  for (const line of lines) {
    line.forEach((p, i) => {
      const key = keyOf(p);
      visits.set(key, (visits.get(key) ?? 0) + (i === 0 || i === line.length - 1 ? 1 : 2));
    });
  }
  return visits;
}

/** A river that is only known as a line becomes a band. */
export function band(line: Line, width: number): Vec2[] {
  const side = (turn: number): Vec2[] =>
    line.map((p, i) => {
      const a = line[Math.max(0, i - 1)]!;
      const b = line[Math.min(line.length - 1, i + 1)]!;
      const size = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const off = (turn * width) / 2 / size;
      return { x: p.x - (b.y - a.y) * off, y: p.y + (b.x - a.x) * off };
    });
  return [...side(1), ...side(-1).reverse()];
}
