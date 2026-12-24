/** Puts together outlines that OpenStreetMap keeps in pieces: multipolygons and the coast. */
import type { Vec2 } from '@game/core';
import type { Line } from '../geometry.ts';
import { clipLine, insideRing, signedArea } from '../geometry.ts';
import type { Area } from './types.ts';

/** Two points of the source are the same place exactly when they are equal. */
export const keyOf = (p: Vec2): string => `${p.x}|${p.y}`;
const isClosed = (line: Line): boolean => line.length > 3 && keyOf(line[0]!) === keyOf(line[line.length - 1]!);

/**
 * Joins lines whose ends meet. Direction counts for the coast, not for multipolygons. `mayJoin` can forbid it at some
 * places, for example where more than two streets meet.
 */
export function joinLines(
  lines: readonly Line[],
  { directed = false, mayJoin = () => true }: { directed?: boolean; mayJoin?: (key: string) => boolean } = {},
): Vec2[][] {
  const starts = new Map<string, Set<number>>();
  const ends = new Map<string, Set<number>>();
  const note = (map: Map<string, Set<number>>, p: Vec2, i: number): void => {
    const set = map.get(keyOf(p));
    if (set) set.add(i);
    else map.set(keyOf(p), new Set([i]));
  };
  lines.forEach((line, i) => {
    if (line.length < 2 || isClosed(line)) return;
    note(starts, line[0]!, i);
    note(ends, line[line.length - 1]!, i);
  });
  const used = new Set<number>();
  /** Another line that begins (or, backwards, ends) at a place. */
  const take = (p: Vec2, forwards: boolean): Line | undefined => {
    const key = keyOf(p);
    if (!mayJoin(key)) return undefined;
    for (const [map, turn] of [
      [forwards ? starts : ends, false],
      [forwards ? ends : starts, true],
    ] as const) {
      if (turn && directed) continue;
      for (const i of map.get(key) ?? []) {
        if (used.has(i)) continue;
        used.add(i);
        return turn ? [...lines[i]!].reverse() : lines[i]!;
      }
    }
    return undefined;
  };
  const out: Vec2[][] = [];
  lines.forEach((line, i) => {
    if (used.has(i) || line.length < 2) return;
    used.add(i);
    const joined = [...line];
    while (!isClosed(joined)) {
      const next = take(joined[joined.length - 1]!, true);
      if (!next) break;
      for (let k = 1; k < next.length; k++) joined.push(next[k]!);
    }
    while (!isClosed(joined)) {
      const before = take(joined[0]!, false);
      if (!before) break;
      joined.unshift(...before.slice(0, -1));
    }
    out.push(joined);
  });
  return out;
}

/** Closed rings from the pieces of a multipolygon, without the repeated last point. Incomplete rings are left out. */
export const closedRings = (pieces: readonly Line[]): Vec2[][] =>
  joinLines(pieces)
    .filter(isClosed)
    .map((ring) => ring.slice(0, -1));

/**
 * AtlasPack knows only plain outlines. A hole is therefore connected with its outline by a cut that is walked once in
 * each direction, so it does not count when the area is filled.
 */
export function withHoles({ outer, holes }: Area): Vec2[] {
  let ring = signedArea(outer) < 0 ? [...outer].reverse() : [...outer];
  for (const hole of holes) {
    const inner = signedArea(hole) > 0 ? [...hole].reverse() : [...hole];
    // a short cut is enough: looking for the shortest one takes very long in an archipelago
    const i = nearestTo(inner[0]!, ring);
    const k = nearestTo(ring[i]!, inner);
    ring = ring.slice(0, i + 1).concat(inner.slice(k), inner.slice(0, k + 1), ring.slice(i));
  }
  return ring;
}

function nearestTo(p: Vec2, line: Line): number {
  let best = 0;
  let least = Number.POSITIVE_INFINITY;
  for (let i = 0; i < line.length; i++) {
    const dx = line[i]!.x - p.x;
    const dy = line[i]!.y - p.y;
    const squared = dx * dx + dy * dy;
    if (squared < least) {
      best = i;
      least = squared;
    }
  }
  return best;
}

/**
 * Sea inside the tile. Coast lines have the land on their left and the water on their right, so the outline follows
 * them and returns along the border of the tile, clockwise. A coast with a gap says nothing about where the water is.
 */
export function seaFrom(coast: readonly Line[], width: number, height: number): Area[] {
  if (!coast.length) return [];
  const lines = joinLines(coast, { directed: true });
  const islands: Vec2[][] = [];
  const seas: Vec2[][] = [];
  const parts: Line[] = [];
  for (const line of lines) {
    const inside = line.every((p) => p.x > 0 && p.y > 0 && p.x < width && p.y < height);
    if (isClosed(line) && inside) {
      const ring = line.slice(0, -1);
      if (signedArea(ring) > 0) islands.push(ring);
      else seas.push([...ring]);
      continue;
    }
    // the first and the last piece of a closed line belong together
    const pieces = clipLine(line, width, height);
    const [first, last] = [pieces[0], pieces[pieces.length - 1]];
    if (isClosed(line) && first && last && first !== last && keyOf(first[0]!) === keyOf(last[last.length - 1]!)) {
      pieces.splice(0, 1);
      pieces[pieces.length - 1] = [...last, ...first.slice(1)];
    }
    const isWhole = (p: Line): boolean => onBorder(p[0]!, width, height) && onBorder(p[p.length - 1]!, width, height);
    if (!pieces.every(isWhole)) return [];
    parts.push(...pieces);
  }
  seas.push(...alongBorder(parts, width, height));
  if (!seas.length && islands.length) {
    seas.push([
      { x: 0, y: 0 },
      { x: 0, y: height },
      { x: width, y: height },
      { x: width, y: 0 },
    ]);
  }
  return seas.map((outer) => ({ outer, holes: islands.filter((island) => insideRing(island[0]!, outer)) }));
}

const EDGE = 0.001;
const onBorder = (p: Vec2, w: number, h: number): boolean =>
  p.x < EDGE || p.y < EDGE || p.x > w - EDGE || p.y > h - EDGE;

/** Way along the border from the south-west corner, clockwise. */
function borderPlace(p: Vec2, w: number, h: number): number {
  if (p.x < EDGE) return p.y;
  if (p.y > h - EDGE) return h + p.x;
  if (p.x > w - EDGE) return h + w + (h - p.y);
  return 2 * h + w + (w - p.x);
}

function alongBorder(parts: readonly Line[], w: number, h: number): Vec2[][] {
  const round = 2 * (w + h);
  const corners = [
    { at: h, p: { x: 0, y: h } },
    { at: h + w, p: { x: w, y: h } },
    { at: 2 * h + w, p: { x: w, y: 0 } },
    { at: round, p: { x: 0, y: 0 } },
  ];
  const open = new Set(parts);
  const seas: Vec2[][] = [];
  for (const first of parts) {
    if (!open.has(first)) continue;
    const sea: Vec2[] = [];
    let part: Line | undefined = first;
    while (part) {
      open.delete(part);
      for (const p of part) sea.push(p);
      const from = borderPlace(part[part.length - 1]!, w, h);
      const ahead = (at: number): number => (at - from + round) % round;
      let next: Line = first;
      let distance = ahead(borderPlace(first[0]!, w, h));
      for (const candidate of open) {
        const d = ahead(borderPlace(candidate[0]!, w, h));
        if (d < distance) [next, distance] = [candidate, d];
      }
      const passed = corners.filter((c) => ahead(c.at) < distance).sort((a, b) => ahead(a.at) - ahead(b.at));
      sea.push(...passed.map((c) => c.p));
      part = open.has(next) ? next : undefined;
    }
    seas.push(sea);
  }
  return seas;
}
