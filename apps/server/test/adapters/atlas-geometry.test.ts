import type { Vec2 } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { Line } from '../../src/atlas/geometry.ts';
import {
  centroid,
  clipLine,
  clipRing,
  distanceToRing,
  distanceToSegment,
  flat,
  flatRing,
  innerPoint,
  insideRing,
  segmentsCross,
  signedArea,
  simplifyLine,
  simplifyRing,
} from '../../src/atlas/geometry.ts';
import { closedRings, joinLines, seaFrom, withHoles } from '../../src/atlas/osm/rings.ts';
import { boundsOf, frameOf, tileAt, toMetres } from '../../src/atlas/tile.ts';

const line = (...p: Array<[number, number]>): Vec2[] => p.map(([x, y]) => ({ x, y }));
const pairs = (l: Line): Array<[number, number]> => l.map((p) => [p.x, p.y]);
const square = (x: number, y: number, size: number): Vec2[] =>
  line([x, y], [x + size, y], [x + size, y + size], [x, y + size]);
const box = { left: 0, bottom: 0, right: 100, top: 100 };

describe('lines', () => {
  it('lose the points that change nothing, but not the ones that matter', () => {
    const street = line([0, 0], [50, 1], [100, 0], [150, 40], [200, 0]);
    expect(pairs(simplifyLine(street, 2.5))).toEqual([
      [0, 0],
      [100, 0],
      [150, 40],
      [200, 0],
    ]);
    expect(pairs(simplifyLine(street, 2.5, (p) => p.x === 50))).toEqual(pairs(street));
    expect(simplifyLine(line([0, 0], [1, 0]), 100)).toHaveLength(2);
  });

  it('are cut at the border, also when they come back', () => {
    const parts = clipLine(line([-50, 50], [50, 50], [150, 50], [150, 80], [50, 80]), 100, 100);
    expect(parts.map(pairs)).toEqual([
      [
        [0, 50],
        [50, 50],
        [100, 50],
      ],
      [
        [100, 80],
        [50, 80],
      ],
    ]);
    expect(clipLine(line([-10, -10], [-10, 200]), 100, 100)).toEqual([]);
    // right through the tile, without a point inside
    expect(clipLine(line([-100, 50], [200, 50]), 100, 100).map(pairs)).toEqual([
      [
        [0, 50],
        [100, 50],
      ],
    ]);
  });

  it('know how far away something is', () => {
    const [a, b] = line([0, 0], [10, 0]) as [Vec2, Vec2];
    expect(distanceToSegment(5, 3, a, b)).toBe(3);
    expect(distanceToSegment(13, 4, a, b)).toBe(5);
    expect(distanceToSegment(3, 4, a, a)).toBe(5);
    expect(segmentsCross(a, b, { x: 5, y: -1 }, { x: 5, y: 1 })).toBe(true);
    expect(segmentsCross(a, b, { x: 5, y: 1 }, { x: 5, y: 2 })).toBe(false);
  });

  it('are joined where they meet, in both directions if allowed', () => {
    const pieces = [line([0, 0], [1, 0]), line([2, 0], [1, 0]), line([2, 0], [3, 0]), line([9, 9], [8, 8])];
    expect(joinLines(pieces).map(pairs)).toEqual([
      [
        [0, 0],
        [1, 0],
        [2, 0],
        [3, 0],
      ],
      [
        [9, 9],
        [8, 8],
      ],
    ]);
    expect(joinLines(pieces, { directed: true })).toHaveLength(4);
    const chain = [line([1, 0], [2, 0]), line([0, 0], [1, 0])];
    expect(joinLines(chain, { directed: true }).map(pairs)).toEqual([
      [
        [0, 0],
        [1, 0],
        [2, 0],
      ],
    ]);
    expect(joinLines(pieces, { mayJoin: (key) => key !== '1|0' })).toHaveLength(3);
  });

  it('become whole metres without repeated points', () => {
    expect(flat(line([0.2, -0.3], [0.4, 0.1], [5.5, 2.4]))).toEqual([0, 0, 6, 2]);
    expect(Object.is(flat(line([-0.3, 1]))[0], 0)).toBe(true);
    expect(flatRing(line([0, 0], [5, 0], [5, 5], [0.1, 0.1]))).toEqual([0, 0, 5, 0, 5, 5]);
  });
});

describe('outlines', () => {
  const crescent = line([0, 0], [90, 0], [90, 90], [0, 90], [0, 80], [80, 80], [80, 10], [0, 10]);

  it('are measured', () => {
    expect(signedArea(square(1000, 1000, 10))).toBe(100);
    expect(signedArea([...square(0, 0, 10)].reverse())).toBe(-100);
    expect(centroid(square(1_000_000, 0, 10))).toEqual({ x: 1_000_005, y: 5 });
    expect(insideRing({ x: 85, y: 45 }, crescent)).toBe(true);
    expect(insideRing({ x: 40, y: 45 }, crescent)).toBe(false);
  });

  it('have a point inside, even when their middle is outside', () => {
    expect(insideRing(centroid(crescent), crescent)).toBe(false);
    const p = innerPoint(crescent);
    expect(insideRing(p, crescent)).toBe(true);
    expect(distanceToRing(p, crescent)).toBeGreaterThan(3);
  });

  it('are cut at a box', () => {
    expect(clipRing(square(10, 10, 20), box)).toEqual(square(10, 10, 20));
    expect(clipRing(square(200, 10, 20), box)).toEqual([]);
    expect(Math.abs(signedArea(clipRing(square(-50, -50, 100), box)))).toBe(2500);
    // the box lies completely inside
    expect(Math.abs(signedArea(clipRing(square(-500, -500, 2000), box)))).toBe(10_000);
    expect(Math.abs(signedArea(clipRing(square(0, 0, 100), { left: 90, bottom: -10, right: 300, top: 5 })))).toBe(50);
  });

  it('are simplified without getting lost', () => {
    const round = Array.from({ length: 360 }, (_, i) => ({
      x: 100 * Math.cos((i * Math.PI) / 180),
      y: 100 * Math.sin((i * Math.PI) / 180),
    }));
    const simple = simplifyRing(round, 2.5);
    expect(simple.length).toBeLessThan(25);
    expect(Math.abs(signedArea(simple)) / (Math.PI * 100 ** 2)).toBeGreaterThan(0.94);
    for (const p of round) expect(distanceToRing(p, simple)).toBeLessThanOrEqual(2.5);
  });

  it('are put together from pieces, and left out when a piece is missing', () => {
    const [a, b, c] = [line([0, 0], [10, 0], [10, 10]), line([0, 10], [10, 10]), line([0, 10], [0, 0])];
    expect(closedRings([a!, b!, c!]).map((r) => Math.abs(signedArea(r)))).toEqual([100]);
    expect(closedRings([a!, b!])).toEqual([]);
  });

  it('get holes through a cut that is walked in both directions', () => {
    const holes = [square(10, 10, 20), [...square(60, 60, 10)].reverse(), square(10, 60, 5)];
    const ring = withHoles({ outer: [...square(0, 0, 100)].reverse(), holes });
    expect(signedArea(ring)).toBe(10_000 - 400 - 100 - 25);
    expect(ring).toHaveLength(4 + 3 * 6);
    for (const hole of holes) expect(insideRing(centroid(hole), ring)).toBe(false);
    expect(insideRing({ x: 50, y: 50 }, ring)).toBe(true);
    // every cut is there once in each direction, so filling the outline leaves no gap
    const steps = ring.map((p, i) => [p, ring[(i + 1) % ring.length]!].map((q) => `${q.x},${q.y}`));
    const back = new Set(steps.map(([from, to]) => `${to} ${from}`));
    expect(steps.filter(([from, to]) => back.has(`${from} ${to}`))).toHaveLength(2 * holes.length);
  });
});

describe('the coast', () => {
  const areaOf = (seas: ReturnType<typeof seaFrom>): number[] => seas.map((sea) => signedArea(withHoles(sea)));

  it('has the water on its right', () => {
    expect(areaOf(seaFrom([line([30, -10], [30, 110])], 100, 100))).toEqual([7000]);
    expect(areaOf(seaFrom([line([30, 110], [30, -10])], 100, 100))).toEqual([3000]);
  });

  it('has islands, and is everywhere when there are only islands', () => {
    const island = line([50, 50], [60, 50], [60, 60], [50, 60], [50, 50]);
    expect(areaOf(seaFrom([line([30, -10], [30, 110]), island], 100, 100))).toEqual([6900]);
    expect(areaOf(seaFrom([island], 100, 100))).toEqual([9900]);
  });

  it('ignores pieces that end somewhere in the middle', () => {
    expect(seaFrom([line([30, -10], [30, 50])], 100, 100)).toEqual([]);
    expect(seaFrom([], 100, 100)).toEqual([]);
  });
});

describe('tiles', () => {
  it('know their corners and size', () => {
    const tile = tileAt(2005, 1543);
    expect(tile.id).toBe('12/2005/1543');
    expect(tile.origin.lat).toBeCloseTo(40.4469, 3);
    expect(tile.origin.lng).toBeCloseTo(-3.7793, 3);
    expect(toMetres(tile, tile.origin)).toEqual({ x: 0, y: 0 });
    const above = tileAt(2005, 1542);
    expect(toMetres(tile, above.origin).y).toBeCloseTo(tile.height, 6);
    expect(frameOf(tile, 10)).toEqual({ left: -10, bottom: -10, right: tile.width + 10, top: tile.height + 10 });
  });

  it('ask for a margin around them, but never beyond the world', () => {
    const tile = tileAt(2005, 1543);
    const [south, west, north, east] = boundsOf(tile, 100);
    const corner = toMetres(tile, { lat: south, lng: west });
    expect(corner.x).toBeCloseTo(-100, 0);
    expect(corner.y).toBeCloseTo(-100, 0);
    const far = toMetres(tile, { lat: north, lng: east });
    expect(far.x).toBeCloseTo(tile.width + 100, 0);
    expect(far.y).toBeCloseTo(tile.height + 100, 0);
    expect(boundsOf(tileAt(0, 0), 100)[1]).toBe(-180);
    expect(boundsOf(tileAt(4095, 4095), 100)[3]).toBe(180);
  });
});
