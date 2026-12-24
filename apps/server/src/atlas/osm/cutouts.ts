/** Cuts closed ground out of parks, so that nobody waits for a child in the yard of a kindergarten. */
import type { Vec2 } from '@game/core';
import type { Line } from '../geometry.ts';
import { boxOf, clipSide, insideRing, segmentsCross, sharedBox, signedArea } from '../geometry.ts';
import { withHoles } from './rings.ts';
import type { Area } from './types.ts';

/** Slivers between two outlines that almost touch are not worth a hole. */
const SMALLEST_M2 = 25;

/**
 * Closed ground that lies freely inside becomes one hole. Everything else is cut out in convex pieces. That works for
 * any two outlines, and nothing is ever taken away twice, which would bring it back when the area is filled.
 */
export function cutOut(green: Area, grounds: Iterable<Area>): Area {
  const { outer } = green;
  const holes = [...green.holes];
  for (const ground of grounds) {
    if (!sharedBox(boxOf(ground.outer), boxOf(outer))) continue;
    if (liesFreely(ground.outer, outer, holes)) {
      holes.push(ground.outer);
      continue;
    }
    const left = withHoles({ outer, holes });
    for (const part of convexParts(ground.outer)) {
      const piece = clipToConvex(left, part);
      if (Math.abs(signedArea(piece)) >= SMALLEST_M2) holes.push(piece);
    }
  }
  return { outer, holes };
}

/** Is a ring completely inside an outline and far from all holes? */
function liesFreely(ring: Line, outer: Line, holes: readonly Line[]): boolean {
  const box = boxOf(ring);
  if (holes.some((hole) => sharedBox(box, boxOf(hole))) || !ring.every((p) => insideRing(p, outer))) return false;
  let a = ring[ring.length - 1]!;
  for (const b of ring) {
    let c = outer[outer.length - 1]!;
    for (const d of outer) {
      if (segmentsCross(a, b, c, d)) return false;
      c = d;
    }
    a = b;
  }
  return true;
}

/** Positive when c lies on the left of the line from a to b. */
const turn = (a: Vec2, b: Vec2, c: Vec2): number => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

/** Part of a ring inside a convex ring that runs counter-clockwise. */
export function clipToConvex(ring: Line, convex: Line): Vec2[] {
  let out: Vec2[] = [...ring];
  convex.forEach((b, i) => {
    const a = convex[(i || convex.length) - 1]!;
    if (out.length) out = clipSide(out, (p) => turn(a, b, p));
  });
  return out.length >= 3 ? out : [];
}

/**
 * Convex pieces that make up a ring, counter-clockwise: corners are cut off until the rest is convex. A ring that
 * crosses itself counts as everything around it.
 */
export function convexParts(ring: Line): Vec2[][] {
  const rest = signedArea(ring) < 0 ? [...ring].reverse() : [...ring];
  const parts: Vec2[][] = [];
  const corner = (i: number): [Vec2, Vec2, Vec2] => [
    rest[(i || rest.length) - 1]!,
    rest[i]!,
    rest[(i + 1) % rest.length]!,
  ];
  while (rest.length >= 3) {
    if (rest.every((_, i) => turn(...corner(i)) >= 0)) return [...parts, rest];
    const ear = rest.findIndex((_, i) => isEar(corner(i), rest));
    if (ear < 0) return [hullOf(ring)];
    parts.push(corner(ear));
    rest.splice(ear, 1);
  }
  return parts;
}

/** Can this corner be cut off without cutting off anything else? */
function isEar([a, b, c]: readonly [Vec2, Vec2, Vec2], ring: Line): boolean {
  const bend = turn(a, b, c);
  if (bend <= 0) return bend === 0;
  const isCorner = (p: Vec2): boolean => [a, b, c].some((q) => q.x === p.x && q.y === p.y);
  return !ring.some((p) => turn(a, b, p) >= 0 && turn(b, c, p) >= 0 && turn(c, a, p) >= 0 && !isCorner(p));
}

/** The convex outline around everything, counter-clockwise. */
export function hullOf(points: Line): Vec2[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (line: Line): Vec2[] => {
    const out: Vec2[] = [];
    for (const p of line) {
      while (out.length >= 2 && turn(out[out.length - 2]!, out[out.length - 1]!, p) <= 0) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}
