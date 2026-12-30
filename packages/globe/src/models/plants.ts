/** Round trees and bushes, flowers, stepping stones, waves and road markings. */

import type { Rng } from '@game/core';
import { hypot } from '../geometry/lines.ts';
import type { Colour } from './colour.ts';
import { tone } from './colour.ts';
import type { Mesh } from './mesh.ts';
import type { Palette } from './palette.ts';

/** Corners and faces of a ball with 20 triangles. */
const G = (1 + Math.sqrt(5)) / 2;
const L = hypot(1, G);
const CORNERS = [
  [-1, 0, G],
  [1, 0, G],
  [-1, 0, -G],
  [1, 0, -G],
  [0, G, 1],
  [0, G, -1],
  [0, -G, 1],
  [0, -G, -1],
  [G, 1, 0],
  [-G, 1, 0],
  [G, -1, 0],
  [-G, -1, 0],
].map(([x, y, z]) => [x! / L, y! / L, z! / L] as const);
const FACES = [
  [0, 1, 4],
  [0, 4, 9],
  [9, 4, 5],
  [4, 8, 5],
  [4, 1, 8],
  [8, 1, 10],
  [8, 10, 3],
  [5, 8, 3],
  [5, 3, 2],
  [2, 3, 7],
  [7, 3, 10],
  [7, 10, 6],
  [7, 6, 11],
  [11, 6, 0],
  [0, 6, 1],
  [6, 10, 1],
  [9, 11, 0],
  [9, 2, 11],
  [9, 5, 2],
  [7, 11, 2],
] as const;

/** A soft ball, darker below, lighter above. */
export function puff(
  mesh: Mesh,
  x: number,
  y: number,
  z: number,
  r: number,
  flat: number,
  turn: number,
  c: Colour,
): void {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const shades = [tone(c, -0.15), tone(c, -0.05), c, tone(c, 0.06)];
  const first = mesh.vertices;
  for (const [u, v, w] of CORNERS) {
    const [nx, ny] = [u * cos - v * sin, u * sin + v * cos];
    mesh.vertex(
      x + nx * r,
      y + ny * r,
      z + w * r * flat,
      nx,
      ny,
      w / flat,
      shades[w < -0.6 ? 0 : w < 0 ? 1 : w < 0.6 ? 2 : 3]!,
    );
  }
  for (const [a, b, d] of FACES) mesh.triangle(first + a, first + b, first + d);
}

/** How a crown is built: heights of its rings, from below, and how many corners each of them has. */
const CROWNS = {
  /** 48 triangles. */
  round: { rings: [-0.6, 0.08, 0.7], sides: 8 },
  /** 112 triangles, for the few trees right beside the player. */
  full: { rings: [-0.8, -0.32, 0.24, 0.72], sides: 14 },
  /** 60 triangles. */
  small: { rings: [-0.55, 0.12, 0.72], sides: 10 },
} as const;

/** A rounder ball for the crowns close to the player. */
function crown(
  mesh: Mesh,
  at: readonly [x: number, y: number, z: number],
  r: number,
  flat: number,
  turn: number,
  c: Colour,
  { rings: heights, sides }: (typeof CROWNS)[keyof typeof CROWNS],
): void {
  const [x, y, z] = at;
  const bottom = mesh.vertex(x, y, z - r * flat, 0, 0, -1, tone(c, -0.17));
  const top = mesh.vertex(x, y, z + r * flat, 0, 0, 1, tone(c, 0.08));
  const rings = heights.map((w, ring) => {
    const wide = Math.sqrt(1 - w * w);
    // dark below and light above, as if the sun shone through its upper half
    const shade = tone(c, w < 0 ? w * 0.19 : w * 0.075);
    return Array.from({ length: sides }, (_, k) => {
      const a = turn + ((k + ring / 2) * 2 * Math.PI) / sides;
      const [nx, ny] = [Math.cos(a) * wide, Math.sin(a) * wide];
      return mesh.vertex(x + nx * r * 1.04, y + ny * r * 1.04, z + w * r * flat, nx, ny, w / flat, shade);
    });
  });
  for (let k = 0; k < sides; k++) {
    const n = (k + 1) % sides;
    mesh.triangle(bottom, rings[0]![n]!, rings[0]![k]!);
    for (let ring = 1; ring < rings.length; ring++) {
      const [low, high] = [rings[ring - 1]!, rings[ring]!];
      mesh.triangle(low[k]!, low[n]!, high[k]!);
      mesh.triangle(low[n]!, high[n]!, high[k]!);
    }
    mesh.triangle(rings.at(-1)![k]!, rings.at(-1)![n]!, top);
  }
}

export type TreeLook = 'full' | 'round' | 'simple' | 'ball';

/** size = height of the tree in metres. full = up to 184 triangles, round = 76, simple = 26, ball = 20. */
export function tree(
  mesh: Mesh,
  x: number,
  y: number,
  z: number,
  size: number,
  rng: Rng,
  p: Palette,
  look: TreeLook,
): void {
  const leaf = tone(
    p.leaves[Math.min(p.leaves.length - 1, Math.floor(rng.next() ** 1.4 * p.leaves.length))]!,
    rng.range(-0.02, 0.03),
  );
  const r = size * rng.range(0.3, 0.36);
  const turn = rng.range(0, 6.28);
  if (look !== 'ball')
    trunk(mesh, x, y, z, size - r * 1.5, size * 0.045, look === 'full' ? 6 : look === 'round' ? 4 : 3, turn, p.trunk);
  if (look !== 'round' && look !== 'full') {
    puff(mesh, x, y, z + size - r * 1.05, r * 1.12, 1, turn, leaf);
    return;
  }
  crown(mesh, [x, y, z + size - r], r, 0.95, turn, leaf, CROWNS[look]);
  if (rng.chance(0.3)) return;
  const a = turn + rng.range(1, 2);
  const [px, py, pz] = [x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, z + size - r * 1.55];
  const [small, c] = [r * rng.range(0.6, 0.72), tone(leaf, -0.02)];
  if (look === 'full') crown(mesh, [px, py, pz], small, 0.92, turn + 1, c, CROWNS.small);
  else puff(mesh, px, py, pz, small, 0.92, turn + 1, c);
}

function trunk(
  mesh: Mesh,
  x: number,
  y: number,
  z: number,
  high: number,
  half: number,
  sides: number,
  turn: number,
  c: Colour,
): void {
  const foot = tone(c, -0.08);
  const ring = Array.from({ length: sides }, (_, k) => {
    const a = turn + (k * 2 * Math.PI) / sides;
    const [nx, ny] = [Math.cos(a), Math.sin(a)];
    return [
      mesh.vertex(x + nx * half * 1.5, y + ny * half * 1.5, z - 0.15, nx, ny, 0, foot),
      mesh.vertex(x + nx * half, y + ny * half, z + high, nx, ny, 0, c),
    ] as const;
  });
  ring.forEach((a, k) => {
    const b = ring[(k + 1) % sides]!;
    mesh.quad(a[0], b[0], b[1], a[1]);
  });
}

export function bush(mesh: Mesh, x: number, y: number, z: number, r: number, rng: Rng, p: Palette, full = false): void {
  const [turn, leaf] = [rng.range(0, 6.28), p.leaves[rng.int(0, p.leaves.length - 1)]!];
  if (full) crown(mesh, [x, y, z + r * 0.45], r, 0.75, turn, leaf, CROWNS.small);
  else puff(mesh, x, y, z + r * 0.45, r, 0.75, turn, leaf);
}

/** For the far distance: four triangles. */
export function farTree(mesh: Mesh, x: number, y: number, z: number, size: number, rng: Rng, p: Palette): void {
  const c = tone(p.leaves[rng.int(0, p.leaves.length - 1)]!, rng.range(-0.02, 0.03));
  const turn = rng.range(0, 1.57);
  const top = mesh.vertex(x, y, z + size, 0, 0, 1, tone(c, 0.05));
  const foot = [0, 1, 2, 3].map((k) => {
    const [nx, ny] = [Math.cos(turn + (k * Math.PI) / 2), Math.sin(turn + (k * Math.PI) / 2)];
    return mesh.vertex(x + nx * size * 0.42, y + ny * size * 0.42, z, nx, ny, 0.6, tone(c, -0.08));
  });
  for (let k = 0; k < 4; k++) mesh.triangle(foot[k]!, foot[(k + 1) % 4]!, top);
}

/** A small round patch that follows the ground, in one colour: the shadow below a tree. */
export function spot(
  mesh: Mesh,
  x: number,
  y: number,
  r: number,
  height: (x: number, y: number) => number,
  c: Colour,
): void {
  const middle = mesh.vertex(x, y, height(x, y) + 0.12, 0, 0, 1, c);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const [px, py] = [x + Math.cos(a) * r, y + Math.sin(a) * r];
    mesh.vertex(px, py, height(px, py) + 0.09, 0, 0, 1, c);
  }
  for (let k = 0; k < 8; k++) mesh.triangle(middle, middle + 1 + k, middle + 1 + ((k + 1) % 8));
}

/** A handful of flowers in one colour. */
export function flowers(
  mesh: Mesh,
  x: number,
  y: number,
  height: (x: number, y: number) => number,
  rng: Rng,
  c: Colour,
): void {
  const petal = tone(c, 0.05);
  for (let i = rng.int(4, 6); i > 0; i--) {
    const [a, far] = [rng.range(0, 6.28), Math.sqrt(rng.next()) * 1.9];
    const [fx, fy] = [x + Math.cos(a) * far, y + Math.sin(a) * far];
    const r = rng.range(0.24, 0.4);
    const z = height(fx, fy);
    const top = mesh.vertex(fx, fy, z + r * 1.6, 0, 0, 1, petal);
    const rim = [0, 1, 2, 3].map((k) => {
      const [nx, ny] = [Math.cos(a + k * 1.571), Math.sin(a + k * 1.571)];
      return mesh.vertex(fx + nx * r, fy + ny * r, z + r * 0.7, nx, ny, 0.8, c);
    });
    for (let k = 0; k < 4; k++) mesh.triangle(rim[k]!, rim[(k + 1) % 4]!, top);
  }
}

/** Three blades of grass. */
export function tuft(mesh: Mesh, x: number, y: number, z: number, rng: Rng, c: Colour): void {
  const foot = tone(c, -0.06);
  const first = rng.range(0, 6.28);
  for (let k = 0; k < 3; k++) {
    const a = first + k * 2.1;
    const [ux, uy] = [Math.cos(a), Math.sin(a)];
    const [half, high] = [0.2, rng.range(0.65, 1.1)];
    const l = mesh.vertex(x - uy * half, y + ux * half, z - 0.05, ux, uy, 0.8, foot);
    const r = mesh.vertex(x + uy * half, y - ux * half, z - 0.05, ux, uy, 0.8, foot);
    mesh.triangle(r, l, mesh.vertex(x + ux * 0.5, y + uy * 0.5, z + high, ux, uy, 0.8, c));
  }
}

/** A light line on the water, pointed at both ends. u = its direction. */
export function wave(
  mesh: Mesh,
  x: number,
  y: number,
  z: number,
  ux: number,
  uy: number,
  long: number,
  c: Colour,
): void {
  const at = (s: number, t: number): number => mesh.vertex(x + ux * s - uy * t, y + uy * s + ux * t, z, 0, 0, 1, c);
  const [half, wide] = [long / 2, 0.16];
  const v = [
    at(-half, 0),
    at(-half * 0.3, -wide),
    at(half * 0.4, -wide),
    at(half, 0.1),
    at(half * 0.4, wide),
    at(-half * 0.3, wide),
  ];
  for (let k = 2; k < 6; k++) mesh.triangle(v[0]!, v[k - 1]!, v[k]!);
}

/** A flat round stone with 6 triangles. */
export function stone(mesh: Mesh, x: number, y: number, z: number, r: number, turn: number, c: Colour): void {
  const first = mesh.vertices;
  for (let k = 0; k < 8; k++) {
    const a = turn + (k * Math.PI) / 4;
    const [nx, ny] = [Math.cos(a), Math.sin(a)];
    mesh.vertex(x + nx * r, y + ny * r, z + 0.05, nx * 0.3, ny * 0.3, 1, c, k % 2 ? 0.95 : 1);
  }
  for (let k = 2; k < 8; k++) mesh.triangle(first, first + k - 1, first + k);
}

/** Distance of the border from the middle, 0 to 1, in every direction: 0 = up. */
const PICTURES: ReadonlyArray<{ corners: number; at: (turn: number, k: number) => number }> = [
  // a flower
  { corners: 30, at: (a) => 0.72 + 0.28 * Math.abs(Math.cos(a * 2.5)) },
  // a star
  { corners: 10, at: (_, k) => (k % 2 ? 0.46 : 1) },
  // the day it snowed
  { corners: 24, at: (_, k) => [1, 0.36, 0.5, 0.36][k % 4]! },
  // the sun
  { corners: 32, at: (_, k) => [1, 0.7, 0.7, 0.7][k % 4]! },
  // a heart
  { corners: 28, at: (a) => 0.94 - 0.5 * Math.max(0, Math.cos(a)) ** 5 - 0.16 * Math.sin(a) ** 2 - 0.02 * Math.cos(a) },
];

/** A picture of felt on a patch, always the right way up for whoever comes from the south. */
export function applique(mesh: Mesh, x: number, y: number, z: number, r: number, kind: number, c: Colour): void {
  const { corners, at } = PICTURES[kind % PICTURES.length]!;
  const middle = mesh.vertex(x, y, z, 0, 0, 1, tone(c, 0.02));
  for (let k = 0; k < corners; k++) {
    const a = (k / corners) * 2 * Math.PI;
    const far = r * at(a, k);
    mesh.vertex(x - Math.sin(a) * far, y + Math.cos(a) * far, z, 0, 0, 1, c);
  }
  for (let k = 0; k < corners; k++) mesh.triangle(middle, middle + 1 + k, middle + 1 + ((k + 1) % corners));
}

/** A painted line on the road. */
export function dash(
  mesh: Mesh,
  x: number,
  y: number,
  z: number,
  ux: number,
  uy: number,
  long: number,
  wide: number,
  c: Colour,
): void {
  const [a, b] = [long / 2, wide / 2];
  const v = [
    [-a, -b],
    [a, -b],
    [a, b],
    [-a, b],
  ].map(([s, t]) => mesh.vertex(x + ux * s! - uy * t!, y + uy * s! + ux * t!, z, 0, 0, 1, c));
  mesh.quad(v[0]!, v[1]!, v[2]!, v[3]!);
}
