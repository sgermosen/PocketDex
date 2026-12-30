/**
 * Joins any mess of outlines into clean ones: overlapping, touching, crossing themselves, doubled by two region
 * packs or cut apart at their seam. Works on the exact crossings with a fine grid of lines instead of on the corners,
 * so there is no special case that can break it.
 */

import type { Steps } from '../steps.ts';
import { finish } from '../steps.ts';
import { hypot, simplifyRing } from './lines.ts';
import { followSteps, LINKS } from './march.ts';
import { signedArea, tidyRing } from './rings.ts';

export interface UniteOptions {
  /** Everything outside this disc around 0, 0 is cut away. */
  radiusM: number;
  /** Distance of the grid lines. Smaller things may disappear. */
  stepM: number;
  /** Gaps up to this width are closed (the seam between two packs). */
  closeM: number;
  /** Smaller areas and holes are dropped. */
  minAreaM2: number;
}

/** So many lines of the grid between two pauses. */
const PAUSE = 24;

/** Sorted [start, end, start, end, ...] of the inside along every grid line. axis 0 = lines along x. */
function* scan(
  rings: readonly number[][],
  axis: 0 | 1,
  first: number,
  lines: number,
  o: UniteOptions,
): Steps<number[][]> {
  const found: number[][] = Array.from({ length: lines }, () => []);
  const hits: Array<Array<[at: number, turn: number]>> = Array.from({ length: lines }, () => []);
  for (const ring of rings) {
    const touched = new Set<number>();
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const a = ring[j + 1 - axis]!;
      const b = ring[i + 1 - axis]!;
      if (a === b) continue;
      const pa = ring[j + axis]!;
      const pb = ring[i + axis]!;
      const from = Math.max(0, Math.ceil((Math.min(a, b) - first) / o.stepM));
      const to = Math.min(lines - 1, Math.ceil((Math.max(a, b) - first) / o.stepM) - 1);
      for (let k = from; k <= to; k++) {
        hits[k]!.push([pa + ((first + k * o.stepM - a) / (b - a)) * (pb - pa), b > a ? 1 : -1]);
        touched.add(k);
      }
    }
    for (const k of touched) {
      const list = hits[k]!.sort((p, q) => p[0] - q[0]);
      let winding = 0;
      let start = 0;
      for (const [at, turn] of list) {
        if (winding === 0) start = at;
        winding += turn;
        if (winding === 0 && at > start) found[k]!.push(start, at);
      }
      hits[k] = [];
    }
    yield;
  }
  const out: number[][] = [];
  for (const [k, spans] of found.entries()) {
    if (k % PAUSE === 0) yield;
    out.push(insideOf(spans, first + k * o.stepM, o));
  }
  return out;
}

/** One line of the grid: what overlaps becomes one, and whatever lies outside of the disc goes. */
function insideOf(spans: readonly number[], line: number, o: UniteOptions): number[] {
  const reach = o.radiusM * o.radiusM - line * line;
  if (!spans.length || reach <= 0) return [];
  const chord = Math.sqrt(reach);
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < spans.length; i += 2) pairs.push([spans[i]!, spans[i + 1]!]);
  pairs.sort((p, q) => p[0] - q[0]);
  const merged: number[] = [];
  for (const [a, b] of pairs) {
    const last = merged.length - 1;
    if (last > 0 && a - merged[last]! <= o.closeM) merged[last] = Math.max(merged[last]!, b);
    else merged.push(a, b);
  }
  const out: number[] = [];
  for (let i = 0; i < merged.length; i += 2) {
    const a = Math.max(-chord, merged[i]!);
    const b = Math.min(chord, merged[i + 1]!);
    if (b > a) out.push(a, b);
  }
  return out;
}

/** Where the area around the inside point ends on its way to the outside point. */
function borderBetween(spans: readonly number[], inside: number, outside: number): number {
  for (let i = 0; i < spans.length; i += 2) {
    if (spans[i]! <= inside && inside <= spans[i + 1]!) return outside > inside ? spans[i + 1]! : spans[i]!;
  }
  return (inside + outside) / 2;
}

const ALL_INSIDE = 0x01010101;
/** The four cells from this node on have the same on all sides, inside or outside: no border runs through them. */
function isEven(fours: Uint32Array, mask: Uint8Array, node: number, n: number): boolean {
  const word = fours[node >> 2]!;
  if (word !== fours[(node + n) >> 2]! || (word !== 0 && word !== ALL_INSIDE)) return false;
  const side = word & 1;
  return mask[node + 4] === side && mask[node + n + 4] === side;
}

/** Gives back the corners that the grid has cut off. */
function squareCorners(ring: number[], reach: number): number[] {
  const out = [...ring];
  for (let i = 0; i < out.length && out.length >= 8; i += 2) {
    const n = out.length;
    const at = (k: number): [number, number] => [out[(i + k * 2) % n]!, out[(i + k * 2 + 1) % n]!];
    const [ax, ay] = at(0);
    const [bx, by] = at(1);
    const [cx, cy] = at(2);
    const [dx, dy] = at(3);
    const short = hypot(cx - bx, cy - by);
    const before = hypot(bx - ax, by - ay);
    const after = hypot(dx - cx, dy - cy);
    if (short > reach || before < short || after < short) continue;
    const ux = (bx - ax) / before;
    const uy = (by - ay) / before;
    const vx = (cx - dx) / after;
    const vy = (cy - dy) / after;
    const cross = ux * vy - uy * vx;
    if (Math.abs(cross) < 0.2) continue;
    const s = ((cx - bx) * vy - (cy - by) * vx) / cross;
    const t = ((cx - bx) * uy - (cy - by) * ux) / cross;
    if (s < 0 || t < 0 || s > reach || t > reach) continue;
    const b = (i + 2) % n;
    const c = (i + 4) % n;
    out[b] = bx + ux * s;
    out[b + 1] = by + uy * s;
    out.splice(c, 2);
  }
  return out;
}

/** Clean outlines that do not overlap: areas counter-clockwise, holes clockwise. */
export const uniteRings = (rings: readonly number[][], o: UniteOptions): number[][] => finish(uniteSteps(rings, o));

/** The same with pauses. Same outlines, exactly the same result. */
export function* uniteSteps(rings: readonly number[][], o: UniteOptions): Steps<number[][]> {
  const usable = rings.map((r) => tidyRing(r)).filter((r) => r.length >= 6);
  if (!usable.length) return [];
  const step = o.stepM;
  // a crooked start keeps grid lines away from round input numbers
  const first = -o.radiusM - step * 1.3137;
  // four nodes are looked at together below
  const n = Math.ceil((2 * o.radiusM) / step / 4 + 1) * 4;
  const rows = yield* scan(usable, 0, first, n, o);
  const columns = yield* scan(usable, 1, first, n, o);
  const mask = new Uint8Array(n * n);
  for (const [j, spans] of rows.entries()) {
    if (j % PAUSE === 0) yield;
    for (let k = 0; k < spans.length; k += 2) {
      const from = Math.ceil((spans[k]! - first) / step);
      const to = Math.floor((spans[k + 1]! - first) / step);
      if (to >= from) mask.fill(1, j * n + from, j * n + to + 1);
    }
  }
  for (const [i, spans] of columns.entries()) {
    if (i % PAUSE === 0) yield;
    for (let k = 0; k < spans.length; k += 2) {
      const to = Math.floor((spans[k + 1]! - first) / step);
      for (let j = Math.ceil((spans[k]! - first) / step); j <= to; j++) mask[j * n + i] = 1;
    }
  }

  // edge numbers: even = along x from node (i, j), odd = along y from node (i, j)
  const next = new Map<number, number>();
  const fours = new Uint32Array(mask.buffer);
  for (let j = 0; j + 1 < n; j++) {
    if (j % PAUSE === 0) yield;
    const row = j * n;
    for (let i = 0; i + 1 < n; i++) {
      // the largest globe has seven million cells, and nearly all of them lie far away from any border
      while (i % 4 === 0 && i + 4 < n && isEven(fours, mask, row + i, n)) i += 4;
      const a = mask[row + i]!;
      const d = mask[row + n + i]!;
      const code = a + mask[row + i + 1]! * 2 + mask[row + n + i + 1]! * 4 + d * 8;
      if (code === 0 || code === 15) continue;
      const sides = [(row + i) * 2, (row + i + 1) * 2 + 1, (row + n + i) * 2, (row + i) * 2 + 1];
      for (const [from, to] of LINKS[code]!) next.set(sides[from]!, sides[to]!);
    }
  }
  const out: number[][] = [];
  const { closed } = yield* followSteps(next);
  for (const loop of closed) {
    yield;
    const ring: number[] = [];
    for (const edge of loop) {
      const node = edge >> 1;
      const i = node % n;
      const j = (node - i) / n;
      const x = first + i * step;
      const y = first + j * step;
      const inside = mask[node] === 1;
      if (edge % 2 === 0)
        ring.push(inside ? borderBetween(rows[j]!, x, x + step) : borderBetween(rows[j]!, x + step, x), y);
      else ring.push(x, inside ? borderBetween(columns[i]!, y, y + step) : borderBetween(columns[i]!, y + step, y));
    }
    const clean = tidyRing(squareCorners(simplifyRing(ring, 0.3), step * 1.6));
    // a corner at the rim may have been given back a few centimetres outside
    for (let i = 0; i < clean.length; i += 2) {
      const over = hypot(clean[i]!, clean[i + 1]!) / o.radiusM;
      if (over > 1) {
        clean[i]! /= over;
        clean[i + 1]! /= over;
      }
    }
    if (clean.length >= 6 && Math.abs(signedArea(clean)) >= o.minAreaM2) out.push(clean);
  }
  return out;
}
