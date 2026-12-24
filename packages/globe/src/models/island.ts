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
const HILL_SCALE_M = 150;

interface Ring {
  /** Metres from the edge of the globe. */
  at: number;
  z: number;
  /** How much the hills lift this ring. */
  wave: number;
  c: Colour;
}
type Point = readonly [x: number, y: number, z: number];

export function drawIsland(mesh: Mesh, ground: Ground, p: Palette, seed: number): void {
  const R = ground.radiusM;
  const n = Math.max(56, Math.min(104, Math.round(R / 8)));
  const wide = Math.min(280, 80 + R * 0.17);
  const rings = profile(p, wide);
  floor(mesh, R, n, p.ground);

  const scale = Math.max(HILL_SCALE_M, ((2 * Math.PI * R) / n) * 2.2);
  const [large, small] = [new Noise(seed + 11, scale), new Noise(seed + 12, scale * 0.41)];
  const lift = wide * 0.15;
  const grid: Point[][] = rings.map(({ at, z, wave }) =>
    Array.from({ length: n }, (_, k): Point => {
      const a = (k / n) * Math.PI * 2;
      // a perfect circle next to the globe, a wavy coast at the end
      const r = R + at + wave * wide * 0.09 * small.at(k * scale * 0.21, at);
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
  woods(mesh, grid, p, seed, wide);
}

function profile(p: Palette, wide: number): Ring[] {
  const [near, second, far, coast] = p.hills as [Colour, Colour, Colour, Colour];
  return [
    { at: -RIM_M - 1, z: -0.5, wave: 0, c: p.greenRim },
    { at: -RIM_M + 1.5, z: 0.7, wave: 0, c: tone(p.green, -0.03) },
    { at: -1, z: 2, wave: 0, c: p.green },
    { at: 4, z: 2.2, wave: 0, c: tone(p.green, 0.02) },
    { at: 15, z: 0.8, wave: 0.06, c: tone(near, -0.05) },
    { at: wide * 0.26, z: 3, wave: 0.62, c: near },
    { at: wide * 0.42, z: 2, wave: 0.6, c: mix(near, second, 0.6) },
    { at: wide * 0.68, z: 6, wave: 1, c: mix(second, far, 0.35) },
    { at: wide * 0.92, z: -2, wave: 0.7, c: far },
    { at: wide * 1.02, z: -16, wave: 0.3, c: coast },
    { at: wide * 0.9, z: -70, wave: 0, c: tone(coast, -0.1) },
  ];
}

function floor(mesh: Mesh, R: number, n: number, c: Colour): void {
  const middle = mesh.vertex(0, 0, FLOOR_Z, 0, 0, 1, c);
  const edge = Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2;
    return mesh.vertex(Math.cos(a) * (R + 2), Math.sin(a) * (R + 2), FLOOR_Z, 0, 0, 1, c);
  });
  for (let k = 0; k < n; k++) mesh.triangle(middle, edge[k]!, edge[(k + 1) % n]!);
}

/** Little groups of trees on the slopes. */
function woods(mesh: Mesh, grid: Point[][], p: Palette, seed: number, wide: number): void {
  const n = grid[0]!.length;
  for (let i = 0; i < n * 0.3; i++) {
    const rng = new Rng(hash32(seed, 'wood', i));
    const k = rng.int(0, n - 1);
    // the bands between the first hill and the top of the second one
    const r = rng.int(5, 7);
    for (let i = 0; i < 3; i++) {
      const side = (k + i) % n;
      const [a, b] = [grid[r - 1]![side]!, grid[r]![side]!];
      const t = rng.range(0.1, 0.9);
      const size = Math.min(14, wide * 0.08) * rng.range(0.7, 1.15);
      tree(mesh, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, size, rng, p, 'simple');
    }
  }
}
