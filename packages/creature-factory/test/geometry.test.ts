import { describe, expect, it } from 'vitest';
import { Assembly, assembleWithin } from '../src/assemble.ts';
import { DensityField } from '../src/geometry/occlusion.ts';
import { OUTLINES, outline, type Point2 } from '../src/geometry/outlines.ts';
import { roundings } from '../src/geometry/profile.ts';
import { buildShape } from '../src/geometry/shapes.ts';

/** Distance of a point from the closed line through the others. */
const away = ([x, y]: Point2, line: Point2[]): number =>
  Math.min(
    ...line.map(([ax, ay], i) => {
      const [bx, by] = line[(i + 1) % line.length];
      const [dx, dy] = [bx - ax, by - ay];
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(x - ax - dx * t, y - ay - dy * t);
    }),
  );

describe('an outline', () => {
  const size = [1, 1.4];

  it.each(Object.keys(OUTLINES))('of the kind "%s" keeps every corner when it gets few points', (name) => {
    const few = outline(name, { size }, 24);
    expect(Math.max(...OUTLINES[name]({ size }).map((p) => away(p, few)))).toBeLessThan(0.055);
  });

  it('with sharp corners is as true as one with round corners', () => {
    const window = (n: number) => outline('arch', { size }, n);
    for (const x of [-0.5, 0.5]) expect(away([x, -0.5], window(12))).toBeLessThan(0.05);
    // left and right are the same
    expect(Math.max(...window(12).map(([x, y]) => away([-x, y], window(12))))).toBeLessThan(0.05);
    const own = [
      [-0.5, -0.5, 0],
      [0.5, -0.5, 0],
      [0.5, 0.5, 0],
      [0.5, 0.5, 0],
      [-0.5, 0.5, 0],
    ];
    const square = outline(own, { size: [1, 1] }, 16);
    for (const corner of own) expect(away(corner, square)).toBeLessThan(0.05);
  });
});

describe('a part of a busy model', () => {
  const token = { shape: 'slab', out: 'circle', size: [0.7, 0.7], depth: 0.2, bevel: 0.05, puff: 0.04 };
  const pot = {
    shape: 'lathe',
    prof: [
      [0, 0],
      [0.3, 0, 0.06],
      [0.4, 0.3, 0.06],
      [0.35, 0.6, 0.06],
      [0, 0.6],
    ],
  };
  const sausage = {
    shape: 'tube',
    path: [
      [0, 0, 0],
      [0, 0.6, 0],
    ],
    r: 0.15,
  };

  it.each([
    ['slab', token],
    ['lathe', pot],
    ['tube', sausage],
  ])('gives up rows of its roundings too, and not only points of its outline: %s', (_, spec) => {
    const [fine, busy] = [1, 0.4].map((quality) => buildShape(spec, quality));
    expect(busy.rows).toBeLessThan(fine.rows * 0.85);
  });

  it('therefore stays rounder in a full model', () => {
    const boxes = Array.from({ length: 24 }, (_, i) => ({
      shape: 'slab',
      out: 'rect',
      radius: 0.05,
      size: [0.3, 0.3],
      depth: 0.2,
      bevel: 0.04,
      at: [(i % 6) * 0.4, Math.floor(i / 6) * 0.4 + 0.2, 0],
      c: 'a',
    }));
    // with all rows of every bevel it was 0.16
    expect(assembleWithin({ id: 'pip', pal: { a: '#f2b14c' }, parts: boxes }, 3600).quality).toBeGreaterThan(0.5);
  });

  it('keeps every rounding while nothing has to be saved', () => {
    for (const full of [2, 3, 4, 5]) {
      expect(roundings(full, 1)).toBe(full);
      expect(roundings(full, 3)).toBe(full);
      expect(roundings(full, 0.05)).toBe(1);
    }
  });

  it.each([
    ['round lobes with valleys', { n: 8, a: 0.2, crest: true }],
    ['waves', { n: 8, a: 0.2 }],
  ])('keeps every rib as high as it was: %s', (_, flute) => {
    const height = (quality: number) => {
      const ribbed = { ...pot, flute };
      const patch = buildShape(ribbed, quality);
      // half way up, where the ribs are complete
      const row = Math.floor(patch.rows / 2);
      const wide = Array.from({ length: patch.columns }, (_, i) => {
        const at = (row * patch.columns + i) * 3;
        return Math.hypot(patch.positions[at], patch.positions[at + 2]);
      });
      return 1 - Math.min(...wide) / Math.max(...wide);
    };
    for (const quality of [0.15, 0.3, 0.5, 0.8]) expect(height(quality)).toBeGreaterThan(height(1) * 0.9);
  });
});

describe('the baked shadow', () => {
  const field = (parts: Record<string, unknown>[]) =>
    new DensityField(
      new Assembly({ id: 'pip', pal: { a: '#f2b14c' }, parts }).pieces.map((p) => p.patch),
      { ground: false },
    );
  const ball = (z: number) => ({ shape: 'ball', r: 0.3, at: [0, 1, z], c: 'a' });
  /** A bowl without a lid. It lies on its side. */
  const bowl = (z: number, turn: number) => ({
    shape: 'lathe',
    prof: [
      [0, 0],
      [0.4, 0.1],
      [0.5, 0.4],
    ],
    at: [0, 1, z],
    rot: [turn, 0, 0],
    c: 'a',
  });
  /** How much light gets to a point in the middle that looks to the right. */
  const light = (made: DensityField, z: number) => made.visibility(0, 1, z, 1, 0, 0);

  it('does not fill what stands in front of an open shape', () => {
    const made = field([bowl(-1, 90), ball(1.4)]);
    expect(light(made, 0.4)).toBeGreaterThan(0.95);
    expect(light(made, 1.4)).toBeLessThan(0.5);
  });

  it('keeps what is full, also in front of a shape that is open behind', () => {
    const made = field([bowl(0, -90), ball(1.4)]);
    expect(light(made, 1.4)).toBeLessThan(0.5);
    expect(light(field([ball(1.4)]), 1.4)).toBeLessThan(0.5);
  });
});
