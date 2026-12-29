/** Small math helpers. Everything in the kernel works on plain numbers and typed arrays. */

export type Vec3 = [number, number, number];

/** Three basis columns and a translation: [Xx,Xy,Xz, Yx,Yy,Yz, Zx,Zy,Zz, Tx,Ty,Tz]. */
export type Frame = readonly number[];

export const TAU = Math.PI * 2;
export const clamp = (x: number, low = 0, high = 1): number => (x < low ? low : x > high ? high : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const radians = (degrees: number): number => (degrees * Math.PI) / 180;

export const smooth = (from: number, to: number, x: number): number => {
  const t = clamp((x - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** One number for all axes, or one per axis. */
export const vec3 = (value: number | readonly number[] | undefined, fallback = 0): Vec3 => {
  if (value === undefined) return [fallback, fallback, fallback];
  if (typeof value === 'number') return [value, value, value];
  return [value[0], value[1], value[2]];
};

/** Deterministic random generator (mulberry32). The same recipe always gives the same toy. */
export function randomFrom(seed = 1): () => number {
  let state = (seed * 2654435761) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash >>> 0;
}

const catmullRom = (a: number, b: number, c: number, d: number, t: number): number => {
  const t2 = t * t;
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t2 * t);
};

/** Uniform Catmull-Rom curve through a list of numbers, t in 0..1. */
export function splineAt(values: readonly number[], t: number): number {
  const n = values.length;
  if (n === 1) return values[0];
  const x = clamp(t) * (n - 1);
  const i = Math.min(n - 2, Math.floor(x));
  return catmullRom(values[Math.max(0, i - 1)], values[i], values[i + 1], values[Math.min(n - 1, i + 2)], x - i);
}

/** The same curve through a list of points. */
export function splinePointAt(points: readonly (readonly number[])[], t: number): number[] {
  const n = points.length;
  if (n === 1) return points[0].slice();
  const x = clamp(t) * (n - 1);
  const i = Math.min(n - 2, Math.floor(x));
  const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(n - 1, i + 2)]];
  return b.map((_, k) => catmullRom(a[k], b[k], c[k], d[k], x - i));
}

export const IDENTITY: Frame = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];

/** rot = [pitch, yaw, roll] in degrees; roll is applied first, then pitch, then yaw. */
export function makeFrame(
  at: readonly number[] = [0, 0, 0],
  rot: readonly number[] = [0, 0, 0],
  scale: number | readonly number[] = 1,
): Frame {
  const [sx, sy, sz] = vec3(scale, 1);
  const cx = Math.cos(radians(rot[0]));
  const kx = Math.sin(radians(rot[0]));
  const cy = Math.cos(radians(rot[1]));
  const ky = Math.sin(radians(rot[1]));
  const cz = Math.cos(radians(rot[2]));
  const kz = Math.sin(radians(rot[2]));
  return [
    (cy * cz + ky * kx * kz) * sx,
    cx * kz * sx,
    (-ky * cz + cy * kx * kz) * sx,
    (-cy * kz + ky * kx * cz) * sy,
    cx * cz * sy,
    (ky * kz + cy * kx * cz) * sy,
    ky * cx * sz,
    -kx * sz,
    cy * cx * sz,
    at[0],
    at[1],
    at[2],
  ];
}

export function multiplyFrames(a: Frame, b: Frame): Frame {
  const out = new Array<number>(12);
  for (let column = 0; column < 4; column++) {
    const x = b[column * 3];
    const y = b[column * 3 + 1];
    const z = b[column * 3 + 2];
    for (let row = 0; row < 3; row++) {
      out[column * 3 + row] = a[row] * x + a[3 + row] * y + a[6 + row] * z + (column === 3 ? a[9 + row] : 0);
    }
  }
  return out;
}

export const applyPoint = (m: Frame, x: number, y: number, z: number): Vec3 => [
  m[0] * x + m[3] * y + m[6] * z + m[9],
  m[1] * x + m[4] * y + m[7] * z + m[10],
  m[2] * x + m[5] * y + m[8] * z + m[11],
];

export const applyDirection = (m: Frame, x: number, y: number, z: number): Vec3 => [
  m[0] * x + m[3] * y + m[6] * z,
  m[1] * x + m[4] * y + m[7] * z,
  m[2] * x + m[5] * y + m[8] * z,
];

type V = readonly number[];
export const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V, b: V): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const add = (a: V, b: V, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const subtract = (a: V, b: V): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const length = (a: V): number => Math.hypot(a[0], a[1], a[2]);
export const normalize = (a: V): Vec3 => {
  const l = length(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/**
 * Orthonormal frame whose Y axis is `up`. Z points to the viewer (+z); on surfaces that already face the
 * viewer, where that is impossible, Z runs down the skin instead, above and below the middle alike.
 */
export function frameFromUp(up: V, at: V = [0, 0, 0]): Frame {
  const y = normalize(up);
  let toViewer: Vec3 = [0, 0, 1];
  if (y[2] > 0.72 || y[2] < -0.985) toViewer = [0, -Math.sign(y[2]), 0];
  const z = normalize(add(toViewer, y, -dot(toViewer, y)));
  return [...cross(y, z), ...y, ...z, at[0], at[1], at[2]];
}

/** Reflection that swaps left and right as seen from inside a frame: its own x becomes -x. */
export function mirrorOf(m: Frame): Frame {
  const n = normalize(cross([m[3], m[4], m[5]], [m[6], m[7], m[8]]));
  const twice = 2 * (n[0] * m[9] + n[1] * m[10] + n[2] * m[11]);
  const column = (k: number) => [0, 1, 2].map((row) => (row === k ? 1 : 0) - 2 * n[row] * n[k]);
  return [...column(0), ...column(1), ...column(2), n[0] * twice, n[1] * twice, n[2] * twice];
}

/** Cheap smooth 3D noise in [-1,1], good enough for organic wobble. */
export function wobble(x: number, y: number, z: number, seed: number): number {
  return (
    Math.sin(x * 1.7 + seed * 1.3 + Math.sin(y * 1.1 + seed)) * 0.5 +
    Math.sin(y * 2.1 - seed * 0.7 + Math.sin(z * 1.3 + seed * 2.1)) * 0.3 +
    Math.sin(z * 1.9 + seed * 2.9 + Math.sin(x * 1.5 - seed)) * 0.2
  );
}

export const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
/** n numbers from 0 to 1. */
export const steps = (n: number): number[] => range(n).map((i) => i / (n - 1));
