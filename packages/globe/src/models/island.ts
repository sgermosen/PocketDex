/** The island itself: ground below everything, a soft raised edge and gentle hills outside that fall into the sky. */

import { hash32, Rng } from '@game/core';
import type { Ground } from '../map/ground.ts';
import { RIM_M } from '../map/relief.ts';
import type { Colour } from './colour.ts';
import { mix, tone } from './colour.ts';
import type { Mesh } from './mesh.ts';
import { Noise } from './noise.ts';
import type { Palette } from './palette.ts';
import { tree } from './plants.ts';

/** Below all chunks: seen only through the finest gaps, therefore in the colour of the ground. */
const FLOOR_Z = -1.3;
const HILL_SCALE_M = 110;
const WOODS = 38;
const TREES_IN_WOOD = 4;

interface Ring {
  /** Metres from the edge of the globe. */
  at: number;
  z: number;
  /** How much the hills lift this ring. */
  wave: number;
  c: Colour;
}
type Point = readonly [x: number, y: number, z: number];

/** How far the hills reach beyond the edge of the globe, in metres. Their coast is wavy: up to a tenth more or less. */
export const hillsWidth = (radiusM: number): number => Math.min(280, Math.max(60, radiusM * 0.27));

export function drawIsland(mesh: Mesh, ground: Ground, p: Palette, seed: number): void {
  const R = ground.radiusM;
  const n = Math.max(56, Math.min(104, Math.round(R / 8)));
  const wide = hillsWidth(R);
  const rings = profile(p, wide);
  floor(mesh, R, n, p.ground);

  const scale = Math.max(HILL_SCALE_M, ((2 * Math.PI * R) / n) * 2.2);
  const [large, small] = [new Noise(seed + 11, scale), new Noise(seed + 12, scale * 0.41)];
  const lift = wide * 0.22;
  // the waves of the coast are read along a circle too, so that they close without a jump
  const around = (n * scale * 0.21) / (2 * Math.PI);
  const grid: Point[][] = rings.map(({ at, z, wave }) =>
    Array.from({ length: n }, (_, k): Point => {
      const a = (k / n) * Math.PI * 2;
      // a perfect circle next to the globe, a wavy coast at the end
      const r = R + at + wave * wide * 0.09 * small.at(Math.cos(a) * around, Math.sin(a) * around + at);
      const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
      return [x, y, z + wave * lift * (0.5 + 0.7 * large.at(x, y) + 0.16 * small.at(x, y))];
    }),
  );
  const middle = lift * 0.5;
  const corners = grid.map((ring, r) =>
    ring.map(([x, y, z], k) => {
      const [low, high] = [grid[Math.max(0, r - 1)]![k]!, grid[Math.min(grid.length - 1, r + 1)]![k]!];
      const [before, after] = [ring[(k + n - 1) % n]!, ring[(k + 1) % n]!];
      const [ux, uy, uz] = [high[0] - low[0], high[1] - low[1], high[2] - low[2]];
      const [vx, vy, vz] = [after[0] - before[0], after[1] - before[1], after[2] - before[2]];
      const { c, wave } = rings[r]!;
      // valleys lie in soft shade, hilltops in the light
      const shade = wave ? tone(c, Math.max(-0.05, Math.min(0.05, ((z - middle) / lift) * 0.09))) : c;
      return mesh.vertex(x, y, z, uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx, shade);
    }),
  );
  for (let r = 1; r < rings.length; r++) {
    const [a, b] = [corners[r - 1]!, corners[r]!];
    for (let k = 0; k < n; k++) mesh.quad(a[k]!, b[k]!, b[(k + 1) % n]!, a[(k + 1) % n]!);
  }
  woods(mesh, { grid, rings, R }, p, seed, wide);
}

function profile(p: Palette, wide: number): Ring[] {
  const [near, second, far, coast] = p.hills as [Colour, Colour, Colour, Colour];
  return [
    { at: -RIM_M - 1, z: -0.5, wave: 0, c: p.greenRim },
    { at: -RIM_M + 1.5, z: 0.7, wave: 0, c: tone(p.green, -0.03) },
    { at: -1, z: 2, wave: 0, c: p.green },
    { at: 4, z: 2.2, wave: 0, c: tone(p.green, 0.02) },
    { at: Math.min(15, wide * 0.15), z: 0.8, wave: 0.06, c: tone(near, -0.05) },
    { at: wide * 0.26, z: 3, wave: 0.62, c: near },
    { at: wide * 0.42, z: 2, wave: 0.6, c: mix(near, second, 0.6) },
    { at: wide * 0.68, z: 6, wave: 1, c: mix(second, far, 0.35) },
    { at: wide * 0.92, z: -2, wave: 0.7, c: far },
    { at: wide * 1.02, z: -16, wave: 0.3, c: coast },
    { at: wide * 0.9, z: -70, wave: 0, c: tone(coast, -0.1) },
  ];
}

/** It comes up behind the raised edge. Far away no chunk is drawn, and a low camera would see a line of sky between the two. */
function floor(mesh: Mesh, R: number, n: number, c: Colour): void {
  const middle = mesh.vertex(0, 0, FLOOR_Z, 0, 0, 1, c);
  const circle = (r: number, z: number): number[] =>
    Array.from({ length: n }, (_, k) => {
      const a = (k / n) * Math.PI * 2;
      return mesh.vertex(Math.cos(a) * r, Math.sin(a) * r, z, 0, 0, 1, c);
    });
  const [flat, high] = [circle(R - RIM_M - 1, FLOOR_Z), circle(R - RIM_M, -0.05)];
  for (let k = 0; k < n; k++) {
    const next = (k + 1) % n;
    mesh.triangle(middle, flat[k]!, flat[next]!);
    mesh.quad(flat[k]!, high[k]!, high[next]!, flat[next]!);
  }
}

interface Slope {
  /** Corners of the surface: `grid[ring][corner]`. */
  grid: Point[][];
  rings: readonly Ring[];
  R: number;
}

/** Little woods all around, in the valley behind the raised edge and on the hills. */
function woods(mesh: Mesh, { grid, rings, R }: Slope, p: Palette, seed: number, wide: number): void {
  const n = grid[0]!.length;
  const around = (2 * Math.PI * (R + rings[5]!.at)) / n;
  for (let i = 0; i < WOODS; i++) {
    const rng = new Rng(hash32(seed, 'wood', i));
    const angle = ((i + rng.range(0.1, 0.9)) / WOODS) * n;
    const band = rng.range(4.7, 7.3);
    const r = Math.floor(band);
    const across = rings[r + 1]!.at - rings[r]!.at;
    const high = Math.min(14, wide * 0.08) * rng.range(0.8, 1.1);
    const turn = rng.range(0, 6.28);
    for (let t = 0; t < TREES_IN_WOOD; t++) {
      // one tree in the middle, the smaller ones around it
      const away = t ? high * rng.range(0.6, 1.1) : 0;
      const a = turn + (t / (TREES_IN_WOOD - 1)) * 6.28 + rng.range(-0.5, 0.5);
      const k = angle + (Math.cos(a) * away) / around;
      const [x, y, z] = onSlope(grid, band + (Math.sin(a) * away) / across, k);
      tree(mesh, x, y, z - 0.4, high * (t ? rng.range(0.55, 0.85) : 1), rng, p, 'simple');
    }
  }
}

/** Point of the surface between four corners: `r` counts rings, `k` counts corners along a ring. */
function onSlope(grid: Point[][], r: number, k: number): Point {
  const n = grid[0]!.length;
  const [i, j] = [Math.floor(r), Math.floor(k)];
  const [s, t] = [r - i, k - j];
  const [a, b] = [grid[i]!, grid[i + 1]!];
  const [one, two] = [(j + n) % n, (j + n + 1) % n];
  const at = (axis: 0 | 1 | 2): number =>
    (a[one]![axis] * (1 - t) + a[two]![axis] * t) * (1 - s) + (b[one]![axis] * (1 - t) + b[two]![axis] * t) * s;
  return [at(0), at(1), at(2)];
}
