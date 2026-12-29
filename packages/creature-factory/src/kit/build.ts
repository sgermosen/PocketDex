import { range } from '../geometry/math.ts';
import type { PartSpec } from '../look/types.ts';

/** Small helpers that keep the kit files short. */

/** Straight round bar between two points. */
export const rod = (
  from: number[],
  to: number[],
  r: number | number[],
  c: PartSpec['c'],
  mat: string | undefined,
  more: Partial<PartSpec> = {},
): PartSpec => ({ shape: 'tube', path: [from, to], r, c, mat, nu: 10, nv: 2, ...more });

/** Round bead. */
export const bead = (
  at: number[],
  r: number | number[],
  c: PartSpec['c'],
  mat: string | undefined,
  more: Partial<PartSpec> = {},
): PartSpec => ({ shape: 'ball', r, at, c, mat, nu: 12, nv: 8, ...more });

/** Parts in a circle around the y axis, each with +z pointing outwards. Angles in degrees, 0 = front. */
export function circle(
  n: number,
  R: number | readonly number[],
  y: number,
  make: (i: number, angle: number) => PartSpec | PartSpec[],
  from = 0,
): PartSpec[] {
  const [wide, deep] = typeof R === 'number' ? [R, R] : R;
  return range(n).map((i) => {
    const angle = from + (i / n) * 360;
    const turn = (angle * Math.PI) / 180;
    const made = make(i, angle);
    return {
      at: [Math.sin(turn) * wide, y, Math.cos(turn) * deep],
      rot: [0, angle, 0],
      parts: Array.isArray(made) ? made : [made],
    };
  });
}

/** Regular polygon of a radius, first corner at the top; for nuts, crystals, signs. */
export const polygon = (n: number, r = 0.5): number[][] =>
  range(n)
    .map((i) => [Math.sin((i / n) * Math.PI * 2) * r, Math.cos((i / n) * Math.PI * 2) * r])
    .reverse();
