/** Turns ways into the lines of a pack: only where a child may walk, joined, simplified, still meeting each other. */
import type { RoadClass, Vec2 } from '@game/core';
import type { Line } from '../geometry.ts';
import { clipLine, distanceToSegment, simplifyLine } from '../geometry.ts';
import type { AreaIndex } from './areas.ts';
import { LineIndex } from './areas.ts';
import { joinLines, keyOf } from './rings.ts';

export interface Road {
  c: RoadClass;
  /** Path beside a street: the first to go when there is too much. */
  sidewalk: boolean;
  line: Vec2[];
}

/** Metres that paths keep away from railway tracks. */
const RAIL_DISTANCE = 7;

export function cleanRoads(
  roads: readonly Road[],
  closed: AreaIndex,
  rails: readonly Line[],
  size: { width: number; height: number },
  tolerance: number,
): Road[] {
  const tracks = new LineIndex(rails);
  const parts: Road[] = [];
  for (const road of roads) {
    for (const part of outsideOf(road, closed, tracks)) {
      for (const line of clipLine(part.line, size.width, size.height)) parts.push({ ...part, line });
    }
  }
  const visits = countVisits(parts.map((p) => p.line));
  const out: Road[] = [];
  for (const c of ['major', 'street', 'path'] as const) {
    for (const sidewalk of [false, true]) {
      const same = parts.filter((p) => p.c === c && p.sidewalk === sidewalk).map((p) => p.line);
      for (const line of joinLines(same, { mayJoin: (key) => visits.get(key) === 2 })) {
        const simple = simplifyLine(line, tolerance, (p) => visits.get(keyOf(p))! > 2);
        if (simple.length >= 2) out.push({ c, sidewalk, line: simple });
      }
    }
  }
  return out;
}

/** Cuts a way where it enters closed ground or comes close to a railway. */
function outsideOf(road: Road, closed: AreaIndex, tracks: LineIndex): Road[] {
  if (road.c === 'major') return [road];
  const parts: Road[] = [];
  let current: Road | undefined;
  for (let i = 1; i < road.line.length; i++) {
    const [a, b] = [road.line[i - 1]!, road.line[i]!];
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const isClosed = closed.at(middle) !== undefined || (road.c === 'path' && isNearTracks(middle, tracks));
    // a street through closed ground stays on the map, but nothing waits beside it
    const c = isClosed ? (road.c === 'street' ? 'major' : undefined) : road.c;
    if (!c) current = undefined;
    else if (current?.c === c) current.line.push(b);
    else {
      current = { ...road, c, line: [a, b] };
      parts.push(current);
    }
  }
  return parts;
}

function isNearTracks(p: Vec2, tracks: LineIndex): boolean {
  for (const [a, b] of tracks.near(p, RAIL_DISTANCE))
    if (distanceToSegment(p.x, p.y, a, b) < RAIL_DISTANCE) return true;
  return false;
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
