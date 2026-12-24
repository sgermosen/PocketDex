import { Rng } from '@game/core';
import { describe, expect, it } from 'vitest';
import { cutLineToBox, cutLineToDisc, lengthOf, simplify } from '../src/geometry/lines.ts';
import { centreOf, contains, convexHull, isSimple, orientedBox, signedArea, tidyRing } from '../src/geometry/rings.ts';
import { uniteRings } from '../src/geometry/union.ts';
import { patient } from './clock.ts';

patient();

const box = (x: number, y: number, w: number, h: number): number[] => [x, y, x + w, y, x + w, y + h, x, y + h];
const options = { radiusM: 400, stepM: 2, closeM: 2.5, minAreaM2: 30 };
const unite = (...rings: number[][]): number[][] => uniteRings(rings, options);
const areaOf = (rings: number[][]): number => rings.reduce((sum, r) => sum + signedArea(r), 0);
const near = (actual: number, expected: number, share: number): void => {
  expect(Math.abs(actual / expected - 1)).toBeLessThan(share);
};

describe('lines', () => {
  it('lose needless points but keep their shape', () => {
    expect(simplify([0, 0, 10, 0.1, 20, 0, 20, 30], 0.5)).toEqual([0, 0, 20, 0, 20, 30]);
  });

  it('are cut at the disc and at a box', () => {
    const line = [-100, 0, 100, 0];
    expect(cutLineToDisc(line, 50)).toEqual([[-50, 0, 50, 0]]);
    const zigzag = [0, 0, 80, 0, 0, 40, 0, 20];
    const parts = cutLineToDisc(zigzag, 50);
    expect(parts).toHaveLength(2);
    for (const p of parts)
      for (let i = 0; i < p.length; i += 2) expect(Math.hypot(p[i]!, p[i + 1]!)).toBeLessThanOrEqual(50.0001);
    expect(cutLineToBox(line, { x0: 0, y0: -5, x1: 30, y1: 5 })).toEqual([[0, 0, 30, 0]]);
    expect(cutLineToBox(line, { x0: 0, y0: 5, x1: 30, y1: 15 })).toEqual([]);
    expect(lengthOf(line)).toBe(200);
  });
});

describe('outlines', () => {
  it('know their area, centre and content', () => {
    const l = [0, 0, 20, 0, 20, 10, 10, 10, 10, 30, 0, 30];
    expect(signedArea(l)).toBe(400);
    expect(contains(l, 5, 25)).toBe(true);
    expect(contains(l, 15, 25)).toBe(false);
    expect(centreOf(box(5, 5, 10, 4))).toEqual({ x: 10, y: 7 });
    expect(isSimple(l)).toBe(true);
    expect(isSimple([0, 0, 10, 10, 10, 0, 0, 10])).toBe(false);
  });

  it('are freed of repeated points and spikes', () => {
    expect(tidyRing([0, 0, 10, 0, 10, 0, 10, 10, 10, 30, 10, 10, 0, 10, 0, 0])).toEqual([0, 0, 10, 0, 10, 10, 0, 10]);
    expect(tidyRing([0, 0, 5, 5, 10, 10])).toEqual([]);
  });

  it('have a smallest rectangle around them', () => {
    const a = 0.4;
    const turned = box(-15, -5, 30, 10).flatMap((_, i, p) =>
      i % 2 ? [] : [p[i]! * Math.cos(a) - p[i + 1]! * Math.sin(a) + 7, p[i]! * Math.sin(a) + p[i + 1]! * Math.cos(a)],
    );
    const b = orientedBox(turned);
    expect(b.halfU).toBeCloseTo(15, 6);
    expect(b.halfV).toBeCloseTo(5, 6);
    expect(b.cx).toBeCloseTo(7, 6);
    expect(Math.abs(b.ux * Math.cos(a) + b.uy * Math.sin(a))).toBeCloseTo(1, 6);
    expect(convexHull([0, 0, 4, 0, 2, 1, 4, 4, 0, 4])).toEqual([0, 0, 4, 0, 4, 4, 0, 4]);
  });
});

describe('uniting outlines', () => {
  it('keeps a clean rectangle exactly', () => {
    const [r, ...rest] = unite(box(-30, 10, 60, 40));
    expect(rest).toHaveLength(0);
    expect(r).toHaveLength(8);
    near(areaOf([r!]), 2400, 0.002);
  });

  it('accepts any direction, repeated points and a repeated last point', () => {
    const clockwise = [0, 0, 0, 40, 0, 40, 40, 40, 40, 0, 0, 0];
    const out = unite(clockwise);
    expect(out).toHaveLength(1);
    near(areaOf(out), 1600, 0.002);
  });

  it('joins overlapping parks and keeps the hole in a ring of them', () => {
    near(areaOf(unite(box(0, 0, 40, 40), box(20, 20, 40, 40))), 2800, 0.01);
    const ring = unite(box(0, 0, 100, 20), box(0, 80, 100, 20), box(0, 0, 20, 100), box(80, 0, 20, 100));
    expect(ring).toHaveLength(2);
    expect(ring.filter((r) => signedArea(r) < 0)).toHaveLength(1);
    near(areaOf(ring), 6400, 0.01);
  });

  it('finds the island in a lake: a cut leads to it, and it is walked the other way round', () => {
    const shore = [-50, -40, 50, -40, 50, 40, -50, 40, -50, -40];
    const island = [-20, -10, -20, 15, 20, 15, 20, -10, -20, -10];
    // another tool walks along the shore clockwise
    const backwards = (p: number[]): number[] => p.map((_, i) => p[p.length - 2 - i + 2 * (i % 2)]!);
    for (const lake of [[...shore, ...island], backwards([...shore, ...island])]) {
      const rings = unite(lake);
      expect(rings).toHaveLength(2);
      near(areaOf(rings), 7000, 0.01);
      near(-signedArea(rings.find((r) => signedArea(r) < 0)!), 1000, 0.03);
    }
  });

  it('repairs outlines that cross themselves', () => {
    const bow = unite([0, 0, 60, 60, 60, 0, 0, 60]);
    near(areaOf(bow), 1800, 0.03);
    for (const r of bow) expect(isSimple(r)).toBe(true);
  });

  it('closes the seam between two packs, also when both have rounded differently', () => {
    const out = unite(box(-50, -20, 49, 40), box(1, -21, 60, 40));
    expect(out).toHaveLength(1);
    near(areaOf(out), 40 * 111, 0.03);
    const above = unite(box(-20, -50, 40, 49), box(-21, 0.5, 40, 60));
    expect(above).toHaveLength(1);
  });

  it('cuts at the edge of the globe', () => {
    near(areaOf(unite(box(-500, -500, 1000, 1000))), Math.PI * 400 * 400, 0.001);
    expect(unite(box(390, 390, 100, 100))).toEqual([]);
  });

  it('never returns a broken outline for random rubbish', () => {
    const rng = new Rng(77);
    for (let round = 0; round < 40; round++) {
      const rings = Array.from({ length: 4 }, () =>
        Array.from({ length: 2 * rng.int(3, 12) }, () => rng.range(-120, 120)),
      );
      const out = unite(...rings);
      for (const r of out) expect(isSimple(r)).toBe(true);
      // the same area as counting points
      let hits = 0;
      let mine = 0;
      const wind = (ring: number[], x: number, y: number): number => {
        let w = 0;
        for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
          const [ax, ay, bx, by] = [ring[j]!, ring[j + 1]!, ring[i]!, ring[i + 1]!];
          if (ay <= y !== by <= y && ax + ((y - ay) / (by - ay)) * (bx - ax) > x) w += by > ay ? 1 : -1;
        }
        return w;
      };
      for (let k = 0; k < 4000; k++) {
        const x = rng.range(-125, 125);
        const y = rng.range(-125, 125);
        if (rings.some((r) => wind(r, x, y) !== 0)) hits++;
        if (out.reduce((n, r) => n + (contains(r, x, y) ? 1 : 0), 0) % 2) mine++;
      }
      expect(Math.abs(hits - mine) / 4000).toBeLessThan(0.035);
    }
  });
});
