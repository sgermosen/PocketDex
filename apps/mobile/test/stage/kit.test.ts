import { readGlb, writeGlb } from '@game/glb';
import { describe, expect, it } from 'vitest';
import type { Modeller } from '../../src/stage/clay/kit.ts';
import { curve, modeller, soften } from '../../src/stage/clay/kit.ts';

/** Volume enclosed by the triangles: positive only when they all look outwards. */
function volume(kit: Modeller): number {
  const part = kit.document('test').meshes[0]!.parts[0]!;
  const p = (i: number) => [part.positions[i * 3]!, part.positions[i * 3 + 1]!, part.positions[i * 3 + 2]!] as const;
  let sum = 0;
  for (let i = 0; i < part.indices.length; i += 3) {
    const [a, b, c] = [p(part.indices[i]!), p(part.indices[i + 1]!), p(part.indices[i + 2]!)];
    sum +=
      (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) /
      6;
  }
  return sum;
}
/** Share of the corners whose normal looks to the same side as their triangle. */
function agreement(kit: Modeller): number {
  const part = kit.document('test').meshes[0]!.parts[0]!;
  const p = (i: number) => [part.positions[i * 3]!, part.positions[i * 3 + 1]!, part.positions[i * 3 + 2]!] as const;
  const n = (i: number) => [part.normals![i * 3]!, part.normals![i * 3 + 1]!, part.normals![i * 3 + 2]!] as const;
  let good = 0;
  let all = 0;
  for (let i = 0; i < part.indices.length; i += 3) {
    const ids = [part.indices[i]!, part.indices[i + 1]!, part.indices[i + 2]!];
    const [a, b, c] = ids.map(p) as [ReturnType<typeof p>, ReturnType<typeof p>, ReturnType<typeof p>];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const face = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
    if (Math.hypot(...face) < 1e-9) continue;
    for (const id of ids) {
      all++;
      const m = n(id);
      if (m[0] * face[0]! + m[1] * face[1]! + m[2] * face[2]! > 0) good++;
    }
  }
  return good / all;
}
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
