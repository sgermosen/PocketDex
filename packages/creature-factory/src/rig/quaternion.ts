import type { Vec3 } from '../geometry/math.ts';

/** x, y, z, w */
export type Quaternion = [number, number, number, number];
export const NO_TURN: Quaternion = [0, 0, 0, 1];

export const multiply = (a: Quaternion, b: Quaternion): Quaternion => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];

export function aroundAxis([x, y, z]: Vec3, angle: number): Quaternion {
  const s = Math.sin(angle / 2);
  return [x * s, y * s, z * s, Math.cos(angle / 2)];
}

/** Turns around z first, then x, then y; angles in radians. */
export const fromAngles = (x: number, y: number, z: number): Quaternion =>
  multiply(multiply(aroundAxis([0, 1, 0], y), aroundAxis([1, 0, 0], x)), aroundAxis([0, 0, 1], z));

export function rotate(q: Quaternion, [x, y, z]: Vec3): Vec3 {
  const [a, b, c, w] = q;
  const tx = 2 * (b * z - c * y);
  const ty = 2 * (c * x - a * z);
  const tz = 2 * (a * y - b * x);
  return [x + w * tx + b * tz - c * ty, y + w * ty + c * tx - a * tz, z + w * tz + a * ty - b * tx];
}
