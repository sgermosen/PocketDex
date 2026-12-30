import { rawContent } from '@game/content';
import type { GroundPattern, Vec2 } from '@game/core';
import { GROUND_PATTERNS } from '@game/core';
import { describe, expect, it } from 'vitest';
import { patchesIn, patternOf, stitchesIn } from '../src/models/pattern.ts';
import { CHUNK_M } from '../src/models/plan.ts';

const names = Object.keys(GROUND_PATTERNS) as GroundPattern[];
const some: Vec2[] = Array.from({ length: 4000 }, (_, i) => ({
  x: ((i * 7919) % 5003) / 3.1 - 800,
  y: ((i * 104729) % 4999) / 3.1 - 800,
}));

describe('the ground of a globe', () => {
  it.each(names)('%s: pieces never lie on top of each other, and every colour is seen', (name) => {
    const pattern = patternOf(name);
    const seen = new Set<number>();
    for (const { x, y } of some) {
      // two of them at the same height would flicker
      expect(pattern.pieces.filter((piece) => piece(x, y) > 0.01).length).toBeLessThan(2);
      seen.add(pattern.colourAt(x, y));
    }
    expect([...seen].sort()).toEqual(Array.from({ length: GROUND_PATTERNS[name] }, (_, i) => i));
    // whoever begins with an empty memory lays the same ground
    expect(some.map(({ x, y }) => patternOf(name).colourAt(x, y))).toEqual(
      some.map(({ x, y }) => pattern.colourAt(x, y)),
    );
  });

  it.each(names)('%s: one piece has one colour', (name) => {
    const { pieces, colourAt } = patternOf(name);
    for (const { x, y } of some.slice(0, 1500)) {
      const mine = pieces.find((piece) => piece(x, y) > 1.2);
      if (!mine) continue;
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
        [-0.7, -0.7],
      ] as const)
        if (mine(x + dx, y + dy) > 0) expect(colourAt(x + dx, y + dy)).toBe(colourAt(x, y));
    }
  });

  it('no patch of the quilt touches one in the same colour', () => {
    const { colourAt, sewnM } = patternOf('quilt');
    const [c, s] = [Math.cos(0.31) * sewnM!, Math.sin(0.31) * sewnM!];
    for (const { x, y } of some) {
      expect(colourAt(x + c, y + s)).not.toBe(colourAt(x, y));
      expect(colourAt(x - s, y + c)).not.toBe(colourAt(x, y));
    }
  });

  it('every stitch and every picture belongs to exactly one square of the map', () => {
    const squares = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => ({ x0: i * CHUNK_M, y0: j * CHUNK_M })));
    const spots = [
      squares.flatMap((square) => [...stitchesIn(square, 16, 2.5)].map(({ x, y }) => [x, y] as const)),
      squares.flatMap((square) => [...patchesIn(square, 16)].map(([x, y]) => [x, y] as const)),
    ];
    for (const all of spots) {
      expect(all.length).toBeGreaterThan(2000);
      expect(new Set(all.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`)).size).toBe(all.length);
    }
  });

  it('is another one for each globe, and felt for a globe that this phone does not know yet', () => {
    const used = rawContent.realms.map((r) => r.theme.floor?.pattern);
    expect(new Set(used).size).toBe(rawContent.realms.length);
    expect(patternOf('lava' as GroundPattern)).toBe(patternOf(undefined));
    expect(patternOf(undefined).pieces).toHaveLength(1);
  });
});
