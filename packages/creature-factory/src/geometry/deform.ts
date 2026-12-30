import { crumpledBall } from './crumple.ts';
import { clamp, lerp, radians, randomFrom, range, smooth, vec3, wobble } from './math.ts';
import type { Patch } from './patch.ts';

/**
 * Deformers run in local space before a part is placed. A part lists them in order:
 *   "deform": [["bend", 20, "x"], ["taper", 0.8], ["lump", 0.04, 2.2, 7]]
 */
export type DeformStep = [name: string, ...args: unknown[]];

const extent = (patch: Patch, axis = 1): [number, number] => {
  const b = patch.bounds();
  return [b[axis], b[axis + 3]];
};

type Deformer = (patch: Patch, ...args: never[]) => void;

export const DEFORMERS = {
  /** bend degrees over the height; axis "x" leans forwards/backwards, "z" sideways */
  bend(p: Patch, degrees = 20, axis = 'z', from = 0, to = 1) {
    const [low, high] = extent(p);
    const y0 = lerp(low, high, from);
    const y1 = lerp(low, high, to);
    const total = radians(degrees);
    const len = y1 - y0;
    if (Math.abs(total) < 1e-4) return;
    const R = len / total;
    p.eachPoint((x, y, z, out) => {
      const a = total * clamp((y - y0) / len);
      const side = axis === 'z' ? x : z;
      const extra = y < y0 ? y - y0 : y > y1 ? y - y1 : 0;
      const s = R - (R - side) * Math.cos(a) + extra * Math.sin(a);
      out[0] = axis === 'z' ? s : x;
      out[1] = y0 + (R - side) * Math.sin(a) + extra * Math.cos(a);
      out[2] = axis === 'z' ? z : s;
    });
  },
  /** scale the section linearly to `top` (number or [x,z]) at the upper end */
  taper(p: Patch, top: number | number[] = 0.7, power = 1) {
    const [low, high] = extent(p);
    const [tx, tz] = Array.isArray(top) ? top : [top, top];
    p.eachPoint((x, y, z, out) => {
      const t = clamp((y - low) / (high - low)) ** power;
      out[0] = x * lerp(1, tx, t);
      out[1] = y;
      out[2] = z * lerp(1, tz, t);
    });
  },
  /** swell (or pinch) the section around a height: at 0..1, width 0..1 */
  bulge(p: Patch, amount = 0.15, at = 0.4, width = 0.4) {
    const [low, high] = extent(p);
    p.eachPoint((x, y, z, out) => {
      const t = ((y - low) / (high - low) - at) / width;
      const k = 1 + amount * Math.exp(-t * t);
      out[0] = x * k;
      out[1] = y;
      out[2] = z * k;
    });
  },
  /** turn the upper end against the lower one */
  twist(p: Patch, degrees = 30) {
    const [low, high] = extent(p);
    p.eachPoint((x, y, z, out) => {
      const a = radians(degrees) * ((y - low) / (high - low));
      const c = Math.cos(a);
      const s = Math.sin(a);
      out[0] = x * c + z * s;
      out[1] = y;
      out[2] = -x * s + z * c;
    });
  },
  /** organic irregularity: amount, frequency, seed */
  lump(p: Patch, amount = 0.04, frequency = 2, seed = 1) {
    p.eachPoint((x, y, z, out) => {
      const l = Math.hypot(x, y, z) || 1;
      const k = 1 + (amount * wobble(x * frequency, y * frequency, z * frequency, seed)) / Math.max(l, 0.2);
      out[0] = x * k;
      out[1] = y * k;
      out[2] = z * k;
    });
  },
  /** straight folds all over, like crumpled paper or foil: height, how many, seed, roundness of the folds */
  crumple(p: Patch, amount = 0.06, folds = 14, seed = 1, softness = 0.05) {
    const b = p.computeNormals().bounds();
    const half = Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / 2 || 1;
    const random = randomFrom(seed);
    const lines = range(folds).map((i) => {
      const up = 1 - (2 * (i + 0.5)) / folds;
      const turn = i * 2.39996 + random() * 2;
      const flat = Math.sqrt(1 - up * up);
      return [Math.cos(turn) * flat, up, Math.sin(turn) * flat, (random() - 0.5) * 1.1, i % 2 ? 1 : -1];
    });
    const { positions, normals } = p;
    const valley = p.valley ?? new Float32Array(p.count);
    const share = amount / Math.sqrt(folds) / 0.3;
    for (let k = 0; k < positions.length; k += 3) {
      let height = 0;
      for (const [x, y, z, from, direction] of lines) {
        const far = [x, y, z].reduce(
          (sum, n, axis) => sum + (n * (positions[k + axis] - (b[axis] + b[axis + 3]) / 2)) / half,
          -from,
        );
        height += direction * (Math.hypot(far, softness) - 0.45);
        if (direction > 0) valley[k / 3] = Math.max(valley[k / 3], Math.exp(-((far / softness / 1.6) ** 2)));
      }
      for (let axis = 0; axis < 3; axis++) positions[k + axis] += normals[k + axis] * height * share;
    }
    p.valley = valley;
  },
  /** flat facets with sharp folds between them, like crumpled paper: height of the folds, how many corners, seed, how much of it */
  crinkle(p: Patch, height = 0.14, corners = 70, seed = 1, share = 1) {
    const b = p.bounds();
    const middle = [0, 1, 2].map((k) => (b[k] + b[k + 3]) / 2);
    const half = [0, 1, 2].map((k) => (b[k + 3] - b[k]) / 2 || 1);
    const ball = crumpledBall(corners, height, seed);
    const { positions } = p;
    const valley = p.valley ?? new Float32Array(p.count);
    for (let k = 0; k < positions.length; k += 3) {
      const [x, y, z] = half.map((h, axis) => (positions[k + axis] - middle[axis]) / h);
      const size = Math.hypot(x, y, z) || 1;
      const reach = ball([x / size, y / size, z / size]);
      const factor = 1 + (reach - 1) * share;
      for (let axis = 0; axis < 3; axis++) positions[k + axis] = lerp(middle[axis], positions[k + axis], factor);
      valley[k / 3] = Math.max(valley[k / 3], clamp((1 - reach) / (height * 1.6 || 1)) * share);
    }
    p.valley = valley;
  },
  /** flatten everything below a height (0..1 of the part) so that it sits on the ground */
  sit(p: Patch, at = 0.15, softness = 0.12) {
    const [low, high] = extent(p);
    const y0 = lerp(low, high, at);
    const k = (high - low) * softness;
    p.eachPoint((x, y, z, out) => {
      out[0] = x;
      out[1] = y > y0 + k ? y : y0 + k * Math.exp((y - y0 - k) / k);
      out[2] = z;
    });
  },
  /** shear sideways and forwards by height */
  lean(p: Patch, dx = 0.1, dz = 0, power = 1.6) {
    const [low, high] = extent(p);
    p.eachPoint((x, y, z, out) => {
      const t = clamp((y - low) / (high - low)) ** power;
      out[0] = x + dx * t;
      out[1] = y;
      out[2] = z + dz * t;
    });
  },
  /** bends x around the y axis with radius R (keeps +z outside) */
  wrap(p: Patch, R = 0.6) {
    p.eachPoint((x, y, z, out) => {
      const a = x / R;
      out[0] = Math.sin(a) * (R + z);
      out[1] = y;
      out[2] = Math.cos(a) * (R + z) - R;
    });
  },
  /** curls a flat part along y (positive = tips towards the viewer) */
  curl(p: Patch, R = 0.6) {
    p.eachPoint((x, y, z, out) => {
      const a = y / R;
      out[0] = x;
      out[1] = Math.sin(a) * (R - z);
      out[2] = R - Math.cos(a) * (R - z);
    });
  },
  /** ripple a flat part: amplitude, waves over the width, phase */
  wave(p: Patch, amplitude = 0.03, n = 2, phase = 0, axis = 'x') {
    const [low, high] = extent(p, axis === 'x' ? 0 : 1);
    p.eachPoint((x, y, z, out) => {
      const t = ((axis === 'x' ? x : y) - low) / (high - low);
      out[0] = x;
      out[1] = y;
      out[2] = z + amplitude * Math.sin(t * n * Math.PI * 2 + phase);
    });
  },
  /** push the front in inside an ellipse: centre [x,y], radii [x,y], depth */
  dent(p: Patch, at: number[] = [0, 0], r: number[] = [0.3, 0.3], depth = 0.1, edge = 0.35) {
    p.eachPoint((x, y, z, out) => {
      const d = Math.hypot((x - at[0]) / r[0], (y - at[1]) / r[1]);
      out[0] = x;
      out[1] = y;
      out[2] = z > 0 ? z - depth * (1 - smooth(1 - edge, 1, d)) : z;
    });
  },
  /** melting edge: pulls the lower rim down in uneven tongues: amount, how many, seed */
  drip(p: Patch, amount = 0.12, n = 7, seed = 1, reach = 0.45) {
    const [low, high] = extent(p);
    p.eachPoint((x, y, z, out) => {
      const t = 1 - clamp((y - low) / ((high - low) * reach));
      out[0] = x;
      out[1] = y - amount * tongue(Math.atan2(x, z), n, seed) * t * t;
      out[2] = z;
    });
  },
  /** non-uniform scale about the origin */
  scale(p: Patch, factor: number | number[] = 1) {
    const [sx, sy, sz] = vec3(factor, 1);
    p.eachPoint((x, y, z, out) => {
      out[0] = x * sx;
      out[1] = y * sy;
      out[2] = z * sz;
    });
  },
};

/** How far a melting edge has run down at an angle, 0.25..1.25. */
function tongue(angle: number, n: number, seed: number): number {
  let d = 0.25;
  for (let i = 0; i < n; i++) {
    const centre = ((i + 0.5 + 0.28 * Math.sin(seed * 7.3 + i * 2.7)) / n) * Math.PI * 2 - Math.PI;
    const w = (Math.PI / n) * (0.62 + 0.22 * Math.sin(seed + i * 4.1));
    let e = Math.abs(angle - centre);
    if (e > Math.PI) e = Math.PI * 2 - e;
    const long = 0.66 + 0.34 * Math.sin(seed * 3.1 + i * 5.3);
    if (e < w) d = Math.max(d, 0.25 + long * Math.cos(((e / w) * Math.PI) / 2) ** 0.8);
  }
  return d;
}

export function deform(patch: Patch, list: readonly DeformStep[] | undefined): Patch {
  for (const [name, ...args] of list ?? []) {
    const run = (DEFORMERS as Record<string, Deformer>)[name];
    if (!run) throw new Error(`Unknown deformer "${name}"`);
    run(patch, ...(args as never[]));
  }
  return patch;
}
