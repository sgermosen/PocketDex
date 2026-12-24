/** The island itself: ground below everything, a soft raised edge and gentle hills outside that fall into the sky. */
import type { Ground } from '../map/ground.ts';
import type { Colour } from './colour.ts';
import type { Mesh } from './mesh.ts';
import type { Palette } from './palette.ts';
import { hash01, hash32 } from '@game/core';
import { RIM_M } from '../map/relief.ts';
import { mix, tone } from './colour.ts';
import { puff } from './plants.ts';

/** Below all chunks: seen only through the finest gaps, therefore in the colour of the ground. */
const FLOOR_Z = -1.3;

interface Ring {
  /** Metres from the edge of the globe. */
  at: number;
  z: number;
  /** How much the hills lift this ring. */
  wave: number;
  c: Colour;
}

export function drawIsland(mesh: Mesh, ground: Ground, p: Palette, seed: number): void {
  const R = ground.radiusM;
  const n = Math.max(56, Math.min(120, Math.round(R / 11)));
  const wide = Math.min(260, 70 + R * 0.16);
  const [near, second, far, last] = p.hills as [Colour, Colour, Colour, Colour];
  const rings: Ring[] = [
    { at: -RIM_M - 1, z: -0.5, wave: 0, c: p.greenRim },
    { at: -RIM_M + 1.5, z: 0.7, wave: 0, c: tone(p.green, -0.03) },
    { at: -1, z: 2, wave: 0, c: p.green },
    { at: 4, z: 2.3, wave: 0.02, c: tone(p.green, 0.02) },
    { at: 12, z: 1.5, wave: 0.1, c: tone(near, -0.05) },
    { at: wide * 0.2, z: 3, wave: 0.5, c: near },
    { at: wide * 0.42, z: 7, wave: 1, c: second },
    { at: wide * 0.64, z: 8, wave: 1, c: mix(second, far, 0.5) },
    { at: wide * 0.84, z: 3, wave: 0.7, c: far },
    { at: wide, z: -9, wave: 0.3, c: last },
    { at: wide * 1.04, z: -30, wave: 0, c: tone(last, -0.06) },
    { at: wide * 0.9, z: -75, wave: 0, c: tone(last, -0.12) },
  ];

  // floor
  const middle = mesh.vertex(0, 0, FLOOR_Z, 0, 0, 1, p.ground);
  const edge = Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2;
    return mesh.vertex(Math.cos(a) * (R + 2), Math.sin(a) * (R + 2), FLOOR_Z, 0, 0, 1, p.ground);
  });
  for (let k = 0; k < n; k++) mesh.triangle(middle, edge[k]!, edge[(k + 1) % n]!);

  const lift = wide * 0.13;
  const height = (ring: Ring, k: number): number => {
    if (!ring.wave) return ring.z;
    const a = (k / n) * Math.PI * 2;
    const hill = 0.5 + 0.5 * Math.sin(a * 5 + (seed % 7) + ring.at * 0.012) * Math.cos(a * 3 - ring.at * 0.02 + (seed % 5)) + 0.25 * Math.sin(a * 13 + ring.at * 0.05 + (seed % 11));
    return ring.z + ring.wave * lift * hill;
  };
  const point = (r: number, k: number): [number, number, number] => {
    const ring = rings[r]!;
    // a round edge near the globe, wavy lines farther out
    const wobble = ring.wave * wide * 0.035 * Math.sin((k / n) * Math.PI * 14 + r * 1.9);
    const far = R + ring.at + wobble;
    const a = (k / n) * Math.PI * 2;
    return [Math.cos(a) * far, Math.sin(a) * far, height(ring, k)];
  };
  const grid = rings.map((ring, r) =>
    Array.from({ length: n }, (_, k) => {
      const [x, y, z] = point(r, k);
      const [ax, ay, az] = point(Math.max(0, r - 1), k);
      const [bx, by, bz] = point(Math.min(rings.length - 1, r + 1), k);
      const [cx, cy, cz] = point(r, (k + n - 1) % n);
      const [dx, dy, dz] = point(r, (k + 1) % n);
      const [ux, uy, uz] = [bx - ax, by - ay, bz - az];
      const [vx, vy, vz] = [dx - cx, dy - cy, dz - cz];
      const light = 1 + 0.05 * Math.sin(k * 2.4 + r);
      return mesh.vertex(x, y, z, uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx, ring.c, light);
    }),
  );
  for (let r = 1; r < rings.length; r++) {
    for (let k = 0; k < n; k++) {
      const m = (k + 1) % n;
      mesh.quad(grid[r - 1]![k]!, grid[r]![k]!, grid[r]![m]!, grid[r - 1]![m]!);
    }
  }

  // little woods on the hills
  const trees = Math.round(n * 1.1);
  for (let i = 0; i < trees; i++) {
    const h = hash32(seed, 'hill', i);
    const k = Math.floor(hash01(h, 1) * n);
    const r = 4 + Math.floor(hash01(h, 2) * 4);
    const [ax, ay, az] = point(r, k);
    const [bx, by, bz] = point(r + 1, k);
    const t = hash01(h, 3);
    const size = wide * (0.02 + 0.024 * hash01(h, 4));
    puff(mesh, ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t + size * 0.55, size, 0.95, h % 6, mix(p.leaves[h % p.leaves.length]!, p.mist, 0.12 + 0.1 * (r - 4)));
  }
}
