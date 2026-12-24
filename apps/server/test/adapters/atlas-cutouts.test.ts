import type { Vec2 } from '@game/core';
import { Rng } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { Line } from '../../src/atlas/geometry.ts';
import { distanceToRing, insideRing, signedArea } from '../../src/atlas/geometry.ts';
import { areaOf, isInside } from '../../src/atlas/osm/areas.ts';
import { clipToConvex, convexParts, cutOut, hullOf } from '../../src/atlas/osm/cutouts.ts';
import { withHoles } from '../../src/atlas/osm/rings.ts';
import type { Area } from '../../src/atlas/osm/types.ts';

const line = (...p: Array<[number, number]>): Vec2[] => p.map(([x, y]) => ({ x, y }));
const square = (x: number, y: number, size: number): Vec2[] =>
  line([x, y], [x + size, y], [x + size, y + size], [x, y + size]);
const total = (parts: Line[]): number => parts.reduce((sum, part) => sum + signedArea(part), 0);

/** How often the outline runs around a place. The app fills everything that is not 0. */
function winding(p: Vec2, ring: Line): number {
  let count = 0;
  let a = ring[ring.length - 1]!;
  for (const b of ring) {
    const side = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    if (a.y <= p.y && b.y > p.y && side > 0) count++;
    if (a.y > p.y && b.y <= p.y && side < 0) count--;
    a = b;
  }
  return count;
}

/** A crooked outline without crossings: corners around a middle, each at its own distance. */
const star = (rng: Rng, x: number, y: number, size: number): Vec2[] => {
  const corners = rng.int(4, 14);
  return Array.from({ length: corners }, (_, i) => {
    const turn = ((i + rng.range(0.1, 0.9)) / corners) * 2 * Math.PI;
    const radius = size * rng.range(0.25, 1);
    return { x: x + radius * Math.cos(turn), y: y + radius * Math.sin(turn) };
  });
};

describe('convex pieces', () => {
  it('make up any outline', () => {
    const l = line([0, 0], [30, 0], [30, 10], [10, 10], [10, 30], [0, 30]);
    const parts = convexParts(l);
    expect(total(parts)).toBe(500);
    expect(convexParts(square(0, 0, 10))).toEqual([square(0, 0, 10)]);
    expect(total(convexParts([...l].reverse()))).toBe(500);
    // points in the middle of a side do no harm
    expect(
      total(convexParts(line([0, 0], [10, 0], [20, 0], [30, 0], [30, 10], [10, 10], [10, 20], [10, 30], [0, 30]))),
    ).toBe(500);
    const rng = new Rng(7);
    for (let i = 0; i < 200; i++) {
      const ring = star(rng, 0, 0, 100);
      const pieces = convexParts(ring);
      expect(total(pieces)).toBeCloseTo(signedArea(ring), 4);
      for (const piece of pieces) expect(signedArea(piece)).toBeGreaterThanOrEqual(0);
    }
  });

  it('are everything around an outline that crosses itself', () => {
    const bow = line([0, 0], [10, 10], [10, 0], [0, 10], [5, 30]);
    const parts = convexParts(bow);
    for (const p of [
      { x: 1, y: 5 },
      { x: 9, y: 5 },
      { x: 5, y: 9 },
    ])
      expect(parts.some((part) => insideRing(p, part))).toBe(true);
    expect(hullOf(line([0, 0], [4, 4], [10, 0], [5, 1], [10, 10], [0, 10], [5, 10]))).toEqual(square(0, 0, 10));
  });

  it('cut out their part of any outline', () => {
    expect(clipToConvex(square(0, 0, 10), square(5, 5, 10))).toEqual(
      expect.arrayContaining(line([5, 5], [10, 5], [10, 10], [5, 10])),
    );
    expect(clipToConvex(square(0, 0, 10), square(50, 50, 10))).toEqual([]);
  });
});

describe('closed ground in a park', () => {
  it('is taken away exactly once, however the outlines lie', () => {
    const rng = new Rng(2026);
    let checked = 0;
    for (let round = 0; round < 120; round++) {
      const pond = star(rng, rng.range(-60, 60), rng.range(-60, 60), 25);
      const outer = star(rng, 0, 0, 200);
      const green: Area = { outer, holes: pond.every((p) => insideRing(p, outer)) ? [pond] : [] };
      // schools beside each other, on top of each other, over the pond and over the border
      const grounds = Array.from(
        { length: rng.int(1, 5) },
        (): Area => ({
          outer: star(rng, rng.range(-180, 180), rng.range(-180, 180), rng.range(10, 90)),
          holes: [],
        }),
      );
      const left = cutOut(green, grounds);
      const outline = withHoles(left);
      expect(signedArea(outline)).toBeCloseTo(areaOf(left), 3);
      for (let i = 0; i < 150; i++) {
        const p = { x: rng.range(-210, 210), y: rng.range(-210, 210) };
        const rings = [outer, ...green.holes, ...grounds.map((g) => g.outer)];
        // slivers at the borders do not matter
        if (rings.some((ring) => distanceToRing(p, ring) < 3)) continue;
        const isOpen = isInside(p, green) && !grounds.some((g) => insideRing(p, g.outer));
        expect(winding(p, outline), `round ${round} at ${p.x}, ${p.y}`).toBe(isOpen ? 1 : 0);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(5000);
  });

  it('that is the whole park leaves nothing', () => {
    const park: Area = { outer: square(0, 0, 100), holes: [] };
    expect(areaOf(cutOut(park, [{ outer: square(0, 0, 100), holes: [] }]))).toBe(0);
    expect(areaOf(cutOut(park, [{ outer: square(-50, -50, 500), holes: [] }]))).toBe(0);
    expect(cutOut(park, [{ outer: square(200, 0, 100), holes: [] }])).toEqual(park);
  });
});
