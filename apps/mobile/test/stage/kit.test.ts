import { readGlb, writeGlb } from '@game/glb';
import { describe, expect, it } from 'vitest';
import { curve, modeller, soften } from '../../src/stage/clay/kit.ts';
import { agreement, trianglesOf, volume } from './solid.ts';

const look = { color: '#ffcc88' };

describe('modelling kit', () => {
  it('makes closed shapes that look outwards', () => {
    expect(volume(modeller().ball(1, look, 24))).toBeCloseTo((4 / 3) * Math.PI, 1);
    expect(volume(modeller().box([2, 1, 3], 0.05, look))).toBeCloseTo(6, 1);
    expect(
      volume(
        modeller().lathe(
          [
            [0, 0],
            [1, 0],
            [1, 2],
            [0, 2],
          ],
          look,
          48,
        ),
      ),
    ).toBeCloseTo(Math.PI * 2, 1);
    expect(
      volume(
        modeller().tube(
          [
            [0, 0, 0],
            [0, 0, 1],
            [0, 0, 2],
          ],
          0.5,
          look,
          32,
        ),
      ),
    ).toBeGreaterThan(0);
  });

  it('gives every corner a normal on the outside', () => {
    expect(agreement(modeller().ball([1, 0.5, 2], look))).toBe(1);
    expect(agreement(modeller().box([1, 1, 1], 0.2, look))).toBe(1);
    expect(
      agreement(
        modeller().lathe(
          soften([
            [0, 0],
            [1, 0],
            [0.6, 1],
            [0, 1.2],
          ]),
          look,
        ),
      ),
    ).toBeGreaterThan(0.99);
    expect(
      agreement(
        modeller().tube(
          curve([
            [0, 0, 0],
            [0.5, 1, 0],
            [0, 2, 1],
          ]),
          0.2,
          look,
        ),
      ),
    ).toBeGreaterThan(0.99);
    expect(agreement(modeller().land(3, (x, z) => 0.2 * Math.sin(x) * Math.cos(z), look))).toBe(1);
  });

  it('cuts a long plank into pieces without changing its shape', () => {
    const plank = (pieces: number) => modeller().box([4, 0.05, 0.2], 0.01, look, 2, pieces);
    const longest = (pieces: number): number =>
      Math.max(
        ...trianglesOf(plank(pieces)).map(
          ({ corners: [a, b, c] }) => Math.max(a[0], b[0], c[0]) - Math.min(a[0], b[0], c[0]),
        ),
      );
    expect(longest(1)).toBeGreaterThan(3.9);
    expect(longest(8)).toBeLessThan(0.51);
    expect(volume(plank(8))).toBeCloseTo(volume(plank(1)), 6);
    expect(agreement(plank(8))).toBe(1);
  });

  it('stands boxes on the ground and keeps mirrored shapes closed', () => {
    const part = modeller().box([1, 2, 1], 0.1, look).document('box').meshes[0]!.parts[0]!;
    const heights = part.positions.filter((_, i) => i % 3 === 1);
    expect(Math.min(...heights)).toBeCloseTo(0, 5);
    expect(Math.max(...heights)).toBeCloseTo(2, 5);
    expect(volume(modeller().ball(1, { ...look, scale: [-1, 1, 1] }))).toBeGreaterThan(3.5);
  });

  it('survives the way through a file', () => {
    const doc = modeller().ball(1, look).box([1, 1, 1], 0.1, { color: '#336699', finish: 'metal' }).document('two');
    const back = readGlb(writeGlb(doc));
    expect(back.materials.map((m) => m.name)).toEqual(['clay', 'metal']);
    expect(back.meshes[0]!.parts).toHaveLength(2);
  });
});
