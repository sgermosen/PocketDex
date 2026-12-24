/** Flat geometry for maps. Lines and rings are lists of points; a ring does not repeat its first point. */
import type { Vec2 } from '@game/core';

export type Line = readonly Vec2[];

export const distanceBetween = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y);

export function lineLength(line: Line): number {
  let sum = 0;
  for (let i = 1; i < line.length; i++) sum += distanceBetween(line[i - 1]!, line[i]!);
  return sum;
}

/** Nearest point of the piece a-b. */
export function nearestOnSegment(p: Vec2, a: Vec2, b: Vec2): Vec2 & { distance: number; share: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const size = dx * dx + dy * dy;
  const share = size === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / size));
  const x = a.x + dx * share;
  const y = a.y + dy * share;
  return { x, y, share, distance: Math.hypot(p.x - x, p.y - y) };
}

/** Only the distance: the innermost loop of everything here. */
export function distanceToSegment(px: number, py: number, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const size = dx * dx + dy * dy;
  const share = size === 0 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / size));
  const x = a.x + dx * share - px;
  const y = a.y + dy * share - py;
  return Math.sqrt(x * x + y * y);
}

export function distanceToLine(p: Vec2, line: Line): number {
  let best = line.length === 1 ? distanceBetween(p, line[0]!) : Number.POSITIVE_INFINITY;
  for (let i = 1; i < line.length; i++) best = Math.min(best, distanceToSegment(p.x, p.y, line[i - 1]!, line[i]!));
  return best;
}

/** Positive for counter-clockwise rings. */
export function signedArea(ring: Line): number {
  let sum = 0;
  let before = ring[ring.length - 1];
  for (const p of ring) {
    if (before) sum += before.x * p.y - p.x * before.y;
    before = p;
  }
  return sum / 2;
}

export function centroid(ring: Line): Vec2 {
  const origin = ring[0]!;
  let area = 0;
  let cx = 0;
  let cy = 0;
  let a = ring[ring.length - 1]!;
  for (const b of ring) {
    const cross = (a.x - origin.x) * (b.y - origin.y) - (b.x - origin.x) * (a.y - origin.y);
    area += cross;
    cx += (a.x + b.x - 2 * origin.x) * cross;
    cy += (a.y + b.y - 2 * origin.y) * cross;
    a = b;
  }
  if (Math.abs(area) < 1e-6) {
    const mean = ring.reduce((s, p) => ({ x: s.x + p.x, y: s.y + p.y }), { x: 0, y: 0 });
    return { x: mean.x / ring.length, y: mean.y / ring.length };
  }
  return { x: origin.x + cx / (3 * area), y: origin.y + cy / (3 * area) };
}

export function insideRing(p: Vec2, ring: Line): boolean {
  let inside = false;
  let a = ring[ring.length - 1]!;
  for (const b of ring) {
    if (a.y > p.y !== b.y > p.y && p.x < ((a.x - b.x) * (p.y - b.y)) / (a.y - b.y) + b.x) inside = !inside;
    a = b;
  }
  return inside;
}

export function segmentsCross(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const side = (p: Vec2, q: Vec2, r: Vec2): number => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/**
 * Douglas-Peucker: leaves out points as long as the line moves by less than the tolerance. Points in `keep` stay,
 * for example the ones where two streets meet.
 */
export function simplifyLine<P extends Vec2>(line: readonly P[], tolerance: number, keep?: (p: P) => boolean): P[] {
  if (line.length <= 2) return [...line];
  const stays = new Uint8Array(line.length);
  stays[0] = 1;
  stays[line.length - 1] = 1;
  if (keep) {
    line.forEach((p, i) => {
      if (keep(p)) stays[i] = 1;
    });
  }
  const open: Array<[number, number]> = [];
  let start = 0;
  for (let i = 1; i < line.length; i++) {
    if (!stays[i]) continue;
    open.push([start, i]);
    start = i;
  }
  for (let next = open.pop(); next; next = open.pop()) {
    const [from, to] = next;
    let worst = tolerance;
    let at = -1;
    for (let i = from + 1; i < to; i++) {
      const distance = distanceToSegment(line[i]!.x, line[i]!.y, line[from]!, line[to]!);
      if (distance > worst) [worst, at] = [distance, i];
    }
    if (at < 0) continue;
    stays[at] = 1;
    open.push([from, at], [at, to]);
  }
  return line.filter((_, i) => stays[i]);
}

/** The same for rings: cut at two points that are far apart, so that the start does not matter much. */
export function simplifyRing(ring: Line, tolerance: number): Vec2[] {
  if (ring.length <= 4) return [...ring];
  let far = 0;
  for (let i = 1; i < ring.length; i++) {
    if (distanceBetween(ring[0]!, ring[i]!) > distanceBetween(ring[0]!, ring[far]!)) far = i;
  }
  const first = simplifyLine(ring.slice(0, far + 1), tolerance);
  const second = simplifyLine([...ring.slice(far), ring[0]!], tolerance);
  return [...first.slice(0, -1), ...second.slice(0, -1)];
}

/** Parts of a line inside the rectangle from 0, 0 to width, height. */
export function clipLine(line: Line, width: number, height: number): Vec2[][] {
  const parts: Vec2[][] = [];
  let part: Vec2[] | undefined;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    let from = 0;
    let to = 1;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    for (const [step, room] of [
      [-dx, a.x],
      [dx, width - a.x],
      [-dy, a.y],
      [dy, height - a.y],
    ] as const) {
      if (step === 0) {
        if (room < 0) to = -1;
      } else if (step < 0) from = Math.max(from, room / step);
      else to = Math.min(to, room / step);
    }
    if (from > to) {
      part = undefined;
      continue;
    }
    if (!part) {
      part = [from === 0 ? a : { x: a.x + dx * from, y: a.y + dy * from }];
      parts.push(part);
    }
    part.push(to === 1 ? b : { x: a.x + dx * to, y: a.y + dy * to });
    if (to < 1) part = undefined;
  }
  return parts;
}

/** One step of Sutherland-Hodgman: the part of a ring where `inside` is not negative. New corners go through `snap`. */
export function clipSide(ring: Line, inside: (p: Vec2) => number, snap = (p: Vec2): Vec2 => p): Vec2[] {
  const out: Vec2[] = [];
  let a = ring[ring.length - 1]!;
  for (const b of ring) {
    const da = inside(a);
    const db = inside(b);
    if (da >= 0 !== db >= 0) {
      const share = da / (da - db);
      out.push(snap({ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share }));
    }
    if (db >= 0) out.push(b);
    a = b;
  }
  return out;
}

/** Part of a ring inside a box. Several parts stay connected along the border. */
export function clipRing(ring: Line, { left, bottom, right, top }: Box): Vec2[] {
  if (ring.every((p) => p.x >= left && p.y >= bottom && p.x <= right && p.y <= top)) return [...ring];
  let out = clipSide(
    ring,
    (p) => p.x - left,
    ({ y }) => ({ x: left, y }),
  );
  out = clipSide(
    out,
    (p) => right - p.x,
    ({ y }) => ({ x: right, y }),
  );
  out = clipSide(
    out,
    (p) => p.y - bottom,
    ({ x }) => ({ x, y: bottom }),
  );
  out = clipSide(
    out,
    (p) => top - p.y,
    ({ x }) => ({ x, y: top }),
  );
  return out.length >= 3 ? out : [];
}

/** A point well inside a ring, also for crescents and rings with a cut: the middle of the widest gap of a few rows. */
export function innerPoint(ring: Line): Vec2 {
  const { bottom: low, top: high } = boxOf(ring);
  const middle = centroid(ring);
  let best = middle;
  let widest = 0;
  for (const share of [0.5, 0.35, 0.65, 0.2, 0.8]) {
    const y = low + (high - low) * share + 0.013;
    const crossings: number[] = [];
    let a = ring[ring.length - 1]!;
    for (const b of ring) {
      if (a.y > y !== b.y > y) crossings.push(((a.x - b.x) * (y - b.y)) / (a.y - b.y) + b.x);
      a = b;
    }
    crossings.sort((p, q) => p - q);
    for (let i = 1; i < crossings.length; i += 2) {
      const gap = crossings[i]! - crossings[i - 1]!;
      if (gap <= widest) continue;
      widest = gap;
      best = { x: (crossings[i]! + crossings[i - 1]!) / 2, y };
    }
  }
  return insideRing(middle, ring) &&
    Math.min(high - low, widest) > 0 &&
    distanceToRing(middle, ring) >= distanceToRing(best, ring)
    ? middle
    : best;
}

export const distanceToRing = (p: Vec2, ring: Line): number => distanceToLine(p, [...ring, ring[0]!]);

export interface Box {
  left: number;
  bottom: number;
  right: number;
  top: number;
}

export function boxOf(points: Line, margin = 0): Box {
  const box: Box = { left: Infinity, bottom: Infinity, right: -Infinity, top: -Infinity };
  for (const p of points) {
    box.left = Math.min(box.left, p.x);
    box.right = Math.max(box.right, p.x);
    box.bottom = Math.min(box.bottom, p.y);
    box.top = Math.max(box.top, p.y);
  }
  return { left: box.left - margin, bottom: box.bottom - margin, right: box.right + margin, top: box.top + margin };
}

/** The box that two boxes share, if there is one. */
export function sharedBox(a: Box, b: Box): Box | undefined {
  const box = {
    left: Math.max(a.left, b.left),
    bottom: Math.max(a.bottom, b.bottom),
    right: Math.min(a.right, b.right),
    top: Math.min(a.top, b.top),
  };
  return box.left <= box.right && box.bottom <= box.top ? box : undefined;
}

/** Finds things near a place without looking at all of them. */
export class Grid<T> {
  private readonly cells = new Map<number, T[]>();
  private readonly size: number;

  constructor(size: number) {
    this.size = size;
  }

  add(box: Box, item: T): void {
    for (const key of this.keys(box)) {
      const list = this.cells.get(key);
      if (list) list.push(item);
      else this.cells.set(key, [item]);
    }
  }

  near(box: Box): Set<T> {
    const found = new Set<T>();
    for (const key of this.keys(box)) for (const item of this.cells.get(key) ?? []) found.add(item);
    return found;
  }

  private *keys(box: Box): Generator<number> {
    const [low, high] = [Math.floor(box.bottom / this.size), Math.floor(box.top / this.size)];
    for (let i = Math.floor(box.left / this.size); i <= Math.floor(box.right / this.size); i++) {
      for (let j = low; j <= high; j++) yield i * 1_000_003 + j;
    }
  }
}

/** Whole metres in the flat form of AtlasPack, without repeated points. */
export function flat(points: Line): number[] {
  const out: number[] = [];
  for (const p of points) {
    const x = Math.round(p.x) + 0;
    const y = Math.round(p.y) + 0;
    if (out.length && out[out.length - 2] === x && out[out.length - 1] === y) continue;
    out.push(x, y);
  }
  return out;
}

export function flatRing(points: Line): number[] {
  const out = flat(points);
  while (out.length > 2 && out[0] === out[out.length - 2] && out[1] === out[out.length - 1]) out.length -= 2;
  return out;
}
