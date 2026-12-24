/** Questions that tests ask about a region pack. */
import type { AtlasPack, RoadClass, Vec2 } from '@game/core';
import { boxOf, distanceToSegment, Grid, insideRing, segmentsCross } from '../../src/atlas/geometry.ts';

export const points = (p: readonly number[]): Vec2[] =>
  Array.from({ length: p.length / 2 }, (_, i) => ({ x: p[i * 2]!, y: p[i * 2 + 1]! }));

export const lengthOf = (p: readonly number[]): number => {
  let sum = 0;
  for (let i = 2; i < p.length; i += 2) sum += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!);
  return sum;
};

/** Area by the winding rule, as the app fills it: cuts to holes cancel out. */
export const filledArea = (p: readonly number[]): number => {
  let sum = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) sum += p[j]! * p[i + 1]! - p[i]! * p[j + 1]!;
  return Math.abs(sum / 2);
};

export interface Piece {
  c: RoadClass;
  a: Vec2;
  b: Vec2;
  road: number;
}

/** Every straight piece of every road, to find the ones near a place. */
export function roadGrid(pack: AtlasPack): Grid<Piece> {
  const grid = new Grid<Piece>(60);
  pack.roads.forEach(({ c, p }, road) => {
    const line = points(p);
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1]!, line[i]!];
      grid.add(boxOf([a, b]), { c, a, b, road });
    }
  });
  return grid;
}

/** Groups of roads that are connected at common points, the longest group first. */
export function networks(pack: AtlasPack): Array<{ roads: number[]; metres: number }> {
  const parent = pack.roads.map((_, i) => i);
  const rootOf = (i: number): number => {
    let at = i;
    while (parent[at] !== at) at = parent[at] = parent[parent[at]!]!;
    return at;
  };
  const seen = new Map<string, number>();
  pack.roads.forEach(({ p }, i) => {
    for (const { x, y } of points(p)) {
      const key = `${x}:${y}`;
      const other = seen.get(key);
      if (other === undefined) seen.set(key, i);
      else parent[rootOf(i)] = rootOf(other);
    }
  });
  const groups = new Map<number, { roads: number[]; metres: number }>();
  pack.roads.forEach(({ p }, i) => {
    const root = rootOf(i);
    const group = groups.get(root) ?? { roads: [], metres: 0 };
    group.roads.push(i);
    group.metres += lengthOf(p);
    groups.set(root, group);
  });
  return [...groups.values()].sort((a, b) => b.metres - a.metres);
}

/** Smallest distance between a line piece and an outline, 0 when they cross. */
export function gapToRing(a: Vec2, b: Vec2, ring: Vec2[]): number {
  if (insideRing(a, ring) || insideRing(b, ring)) return 0;
  let best = Number.POSITIVE_INFINITY;
  let p = ring[ring.length - 1]!;
  for (const q of ring) {
    if (segmentsCross(a, b, p, q)) return 0;
    best = Math.min(
      best,
      distanceToSegment(p.x, p.y, a, b),
      distanceToSegment(a.x, a.y, p, q),
      distanceToSegment(b.x, b.y, p, q),
    );
    p = q;
  }
  return best;
}
