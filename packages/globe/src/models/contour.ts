/** Lines of equal height in a distance field, and the areas between two of them inside a square chunk. */

import { hypot, simplify, simplifyRing } from '../geometry/lines.ts';
import { followLinks, LINKS } from '../geometry/march.ts';
import { contains, reversed, signedArea } from '../geometry/rings.ts';
import type { Field, Grid } from './grid.ts';

/** x, y, x, y... The higher side is always on the left. */
export interface Contour {
  level: number;
  /** From one side of the chunk to another. */
  open: number[][];
  closed: number[][];
}

/** Areas smaller than this are dust. */
const DUST_M2 = 0.6;

export function contour(grid: Grid, field: Field, level: number, tolerance: number): Contour {
  const { n, cells, margin, step } = grid;
  const next = new Map<number, number>();
  for (let j = 0; j < cells; j++) {
    let k = (j + margin) * n + margin;
    let left = (field[k]! >= level ? 1 : 0) | (field[k + n]! >= level ? 8 : 0);
    for (let i = 0; i < cells; i++, k++) {
      const right = (field[k + 1]! >= level ? 2 : 0) | (field[k + n + 1]! >= level ? 4 : 0);
      const code = left | right;
      left = (right & 2 ? 1 : 0) | (right & 4 ? 8 : 0);
      if (code === 0 || code === 15) continue;
      // edges are numbered by their lower or left node: even = horizontal, odd = vertical
      const sides = [k * 2, (k + 1) * 2 + 1, (k + n) * 2, k * 2 + 1];
      for (const [from, to] of LINKS[code]!) next.set(sides[from]!, sides[to]!);
    }
  }
  const point = (edge: number, out: number[]): void => {
    const k = edge >> 1;
    const i = k % n;
    const other = edge % 2 ? k + n : k + 1;
    const share = (level - field[k]!) / (field[other]! - field[k]!);
    const x = grid.x(i);
    const y = grid.y((k - i) / n);
    if (edge % 2) out.push(x, y + step * share);
    else out.push(x + step * share, y);
  };
  const lines = followLinks(next);
  const toPoints = (edges: number[]): number[] => {
    const out: number[] = [];
    for (const edge of edges) point(edge, out);
    return out;
  };
  return {
    level,
    open: lines.open.map((l) => simplify(toPoints(l), tolerance)),
    closed: lines.closed
      .map((l) => simplifyRing(toPoints(l), tolerance))
      .filter((r) => r.length >= 6 && Math.abs(signedArea(r)) > DUST_M2),
  };
}

/** Longer than this no piece of a curve can be wrong by more than a crumb. */
const SHORT_M = 0.8;
/** Farther away from the curve than this a point belongs to another border, such as that of the way. It stays. */
const OWN_M = 0.9;

/** Lets every line bend where the real curve between two of its points is farther away than `tolerance`. Its ends stay. */
export function refined(c: Contour, height: (x: number, y: number) => number, tolerance: number): Contour {
  const moved = (x: number, y: number): [x: number, y: number, by: number] => {
    if (Math.abs(height(x, y) - c.level) > OWN_M) return [x, y, 0];
    let [px, py] = [x, y];
    for (let k = 0; k < 2; k++) {
      const h = height(px, py) - c.level;
      const [gx, gy] = [height(px + 0.1, py) - height(px - 0.1, py), height(px, py + 0.1) - height(px, py - 0.1)];
      const l2 = gx * gx + gy * gy;
      if (l2 < 0.004) return [x, y, 0];
      px -= (h * gx * 0.2) / l2;
      py -= (h * gy * 0.2) / l2;
    }
    const by = hypot(px - x, py - y);
    return by > OWN_M * 1.5 ? [x, y, 0] : [px, py, by];
  };
  const bend = (out: number[], bx: number, by: number, depth: number): void => {
    const [ax, ay] = [out[out.length - 2]!, out[out.length - 1]!];
    if (depth > 0 && hypot(bx - ax, by - ay) > SHORT_M) {
      const [x, y, off] = moved((ax + bx) / 2, (ay + by) / 2);
      if (off > tolerance) {
        bend(out, x, y, depth - 1);
        bend(out, bx, by, depth - 1);
        return;
      }
    }
    out.push(bx, by);
  };
  const line = (p: number[], closed: boolean): number[] => {
    const last = p.length - 2;
    const points = p.slice();
    for (let k = closed ? 0 : 2; k < (closed ? p.length : last); k += 2)
      [points[k], points[k + 1]] = moved(p[k]!, p[k + 1]!);
    const out = [points[0]!, points[1]!];
    for (let k = 2; k < points.length; k += 2) bend(out, points[k]!, points[k + 1]!, 3);
    if (closed) {
      bend(out, points[0]!, points[1]!, 3);
      out.length -= 2;
    }
    return out;
  };
  return { level: c.level, open: c.open.map((p) => line(p, false)), closed: c.closed.map((p) => line(p, true)) };
}

/** One area with its holes, ready for triangulation. */
export interface Region {
  /** x, y, x, y... first the outline, then every hole. */
  points: number[];
  /** 0 = on the lower line, 1 = on the upper line, -1 = corner of the chunk. */
  side: number[];
  /** Index of the first point of every hole. */
  holes: number[];
}

interface Loop {
  p: number[];
  side: number[];
}

/** Everything that is at least as high as `lower` and, if given, lower than `upper`. */
export function between(grid: Grid, field: Field, lower: Contour, upper: Contour | null): Region[] {
  const { x0, y0, size } = grid;
  const loops: Loop[] = [
    ...lower.closed.map((p) => ({ p, side: p.map(() => 0) })),
    ...(upper?.closed ?? []).map((p) => ({ p: reversed(p), side: p.map(() => 1) })),
  ];
  const lines: Loop[] = [
    ...lower.open.map((p) => ({ p, side: p.map(() => 0) })),
    ...(upper?.open ?? []).map((p) => ({ p: reversed(p), side: p.map(() => 1) })),
  ];
  if (lines.length) loops.push(...alongBorder(lines, x0, y0, size));
  else {
    const corner = field[grid.margin * grid.n + grid.margin]!;
    if (corner >= lower.level && (!upper || corner < upper.level))
      loops.push({
        p: [x0, y0, x0 + size, y0, x0 + size, y0 + size, x0, y0 + size],
        side: new Array<number>(8).fill(-1),
      });
  }
  return nest(loops);
}

/** Walks along the border of the chunk from the end of a line to the start of the next one. */
function alongBorder(lines: Loop[], x0: number, y0: number, size: number): Loop[] {
  const around = 4 * size;
  const place = (x: number, y: number): number => {
    const [u, v] = [x - x0, y - y0];
    const e = 1e-3;
    if (v <= e) return u;
    if (u >= size - e) return size + v;
    if (v >= size - e) return 3 * size - u;
    return 4 * size - v;
  };
  const starts = lines.map((l) => place(l.p[0]!, l.p[1]!));
  const ends = lines.map((l) => place(l.p[l.p.length - 2]!, l.p[l.p.length - 1]!));
  const used = new Uint8Array(lines.length);
  const loops: Loop[] = [];
  for (let first = 0; first < lines.length; first++) {
    if (used[first]) continue;
    const loop: Loop = { p: [], side: [] };
    let at = first;
    for (let guard = 0; guard <= lines.length; guard++) {
      used[at] = 1;
      loop.p.push(...lines[at]!.p);
      loop.side.push(...lines[at]!.side);
      let to = first;
      let way = Number.POSITIVE_INFINITY;
      for (let k = 0; k < lines.length; k++) {
        if (used[k] && k !== first) continue;
        const d = (starts[k]! - ends[at]! + around) % around;
        if (d < way) {
          way = d;
          to = k;
        }
      }
      const corner = Math.floor(ends[at]! / size) + 1;
      for (let c = corner; c * size < ends[at]! + way; c++) {
        const k = c % 4;
        loop.p.push(k === 1 || k === 2 ? x0 + size : x0, k >= 2 ? y0 + size : y0);
        loop.side.push(-1, -1);
      }
      if (to === first) break;
      at = to;
    }
    loops.push(loop);
  }
  return loops;
}

/** Finds the outline that every hole belongs to. */
function nest(loops: Loop[]): Region[] {
  const outer: Array<{ loop: Loop; area: number; holes: Loop[] }> = [];
  const holes: Loop[] = [];
  for (const loop of loops) {
    const area = signedArea(loop.p);
    if (area > 0) outer.push({ loop, area, holes: [] });
    else if (area < 0) holes.push(loop);
  }
  outer.sort((a, b) => a.area - b.area);
  for (const hole of holes) outer.find((o) => contains(o.loop.p, hole.p[0]!, hole.p[1]!))?.holes.push(hole);
  return outer.map((o) => {
    const region: Region = { points: [...o.loop.p], side: o.loop.side.filter((_, i) => i % 2 === 0), holes: [] };
    for (const hole of o.holes) {
      region.holes.push(region.points.length / 2);
      region.points.push(...hole.p);
      region.side.push(...hole.side.filter((_, i) => i % 2 === 0));
    }
    return region;
  });
}
