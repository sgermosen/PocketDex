/** Round trees and bushes, stepping stones and road markings. */
import type { Colour } from './colour.ts';
import type { Mesh } from './mesh.ts';
import type { Palette } from './palette.ts';
import type { Rng } from '@game/core';
import { tone } from './colour.ts';

/** Corners and faces of a ball with 20 triangles. */
const G = (1 + Math.sqrt(5)) / 2;
const L = Math.hypot(1, G);
const CORNERS = [[-1, 0, G], [1, 0, G], [-1, 0, -G], [1, 0, -G], [0, G, 1], [0, G, -1], [0, -G, 1], [0, -G, -1], [G, 1, 0], [-G, 1, 0], [G, -1, 0], [-G, -1, 0]].map(([x, y, z]) => [x! / L, y! / L, z! / L] as const);
const FACES = [[0, 1, 4], [0, 4, 9], [9, 4, 5], [4, 8, 5], [4, 1, 8], [8, 1, 10], [8, 10, 3], [5, 8, 3], [5, 3, 2], [2, 3, 7], [7, 3, 10], [7, 10, 6], [7, 6, 11], [11, 6, 0], [0, 6, 1], [6, 10, 1], [9, 11, 0], [9, 2, 11], [9, 5, 2], [7, 11, 2]] as const;

/** A soft ball, darker below, lighter above. */
export function puff(mesh: Mesh, x: number, y: number, z: number, r: number, flat: number, turn: number, c: Colour): void {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const shades = [tone(c, -0.15), tone(c, -0.05), c, tone(c, 0.06)];
  const first = mesh.vertices;
  for (const [u, v, w] of CORNERS) {
    const [nx, ny] = [u * cos - v * sin, u * sin + v * cos];
    mesh.vertex(x + nx * r, y + ny * r, z + w * r * flat, nx, ny, w / flat, shades[w < -0.6 ? 0 : w < 0 ? 1 : w < 0.6 ? 2 : 3]!);
  }
  for (const [a, b, d] of FACES) mesh.triangle(first + a, first + b, first + d);
}

/** A rounder ball for the crowns close to the player, 48 triangles. */
function crown(mesh: Mesh, x: number, y: number, z: number, r: number, flat: number, turn: number, c: Colour): void {
  const bottom = mesh.vertex(x, y, z - r * flat, 0, 0, -1, tone(c, -0.17));
  const top = mesh.vertex(x, y, z + r * flat, 0, 0, 1, tone(c, 0.07));
  const rings = [-0.6, 0.08, 0.7].map((w, ring) => {
    const wide = Math.sqrt(1 - w * w);
    const shade = tone(c, [-0.12, -0.01, 0.045][ring]!);
    return Array.from({ length: 8 }, (_, k) => {
      const a = turn + ((k + ring / 2) * Math.PI) / 4;
      const [nx, ny] = [Math.cos(a) * wide, Math.sin(a) * wide];
      return mesh.vertex(x + nx * r * 1.04, y + ny * r * 1.04, z + w * r * flat, nx, ny, w / flat, shade);
    });
  });
  for (let k = 0; k < 8; k++) {
    const n = (k + 1) % 8;
    mesh.triangle(bottom, rings[0]![n]!, rings[0]![k]!);
    for (const ring of [0, 1]) {
      mesh.triangle(rings[ring]![k]!, rings[ring]![n]!, rings[ring + 1]![k]!);
      mesh.triangle(rings[ring]![n]!, rings[ring + 1]![n]!, rings[ring + 1]![k]!);
    }
    mesh.triangle(rings[2]![k]!, rings[2]![n]!, top);
  }
}

/** size = height of the tree in metres. */
export function tree(mesh: Mesh, x: number, y: number, z: number, size: number, rng: Rng, p: Palette, simple: boolean): void {
  const leaf = tone(p.leaves[Math.min(p.leaves.length - 1, Math.floor(rng.next() ** 1.4 * p.leaves.length))]!, rng.range(-0.02, 0.03));
  const r = size * rng.range(0.3, 0.36);
  const turn = rng.range(0, 6.28);
  if (simple) {
    puff(mesh, x, y, z + size - r * 1.05, r * 1.12, 1.05, turn, leaf);
    return;
  }
  const stem = size - r * 1.5;
  const foot = tone(p.trunk, -0.08);
  const half = size * 0.045;
  const ring = [0, 1, 2, 3].map((k) => {
    const a = turn + (k * Math.PI) / 2;
    const [nx, ny] = [Math.cos(a), Math.sin(a)];
    return [mesh.vertex(x + nx * half * 1.5, y + ny * half * 1.5, z - 0.15, nx, ny, 0, foot), mesh.vertex(x + nx * half, y + ny * half, z + stem, nx, ny, 0, p.trunk)] as const;
  });
  ring.forEach((a, k) => {
    const b = ring[(k + 1) % 4]!;
    mesh.quad(a[0], b[0], b[1], a[1]);
  });
  crown(mesh, x, y, z + size - r, r, 0.95, turn, leaf);
  const a = turn + rng.range(1, 2);
  const s = r * rng.range(0.6, 0.72);
  puff(mesh, x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, z + size - r * 1.55, s, 0.92, turn + 1, tone(leaf, -0.02));
}

export const bush = (mesh: Mesh, x: number, y: number, z: number, r: number, rng: Rng, p: Palette): void => puff(mesh, x, y, z + r * 0.45, r, 0.75, rng.range(0, 6.28), p.leaves[rng.int(0, p.leaves.length - 1)]!);

/** A flat round stone with 6 triangles. */
export function stone(mesh: Mesh, x: number, y: number, z: number, r: number, turn: number, c: Colour): void {
  const middle = mesh.vertex(x, y, z + 0.1, 0, 0, 1, c);
  const rim = tone(c, -0.05);
  for (let k = 0; k < 6; k++) {
    const a = turn + (k * Math.PI) / 3;
    const [nx, ny] = [Math.cos(a), Math.sin(a)];
    mesh.vertex(x + nx * r, y + ny * r, z - 0.03, nx * 0.35, ny * 0.35, 1, rim);
  }
  for (let k = 0; k < 6; k++) mesh.triangle(middle, middle + 1 + k, middle + 1 + ((k + 1) % 6));
}

/** A painted line on the road. */
export function dash(mesh: Mesh, x: number, y: number, z: number, ux: number, uy: number, long: number, wide: number, c: Colour): void {
  const [a, b] = [long / 2, wide / 2];
  const v = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([s, t]) => mesh.vertex(x + ux * s! - uy * t!, y + uy * s! + ux * t!, z, 0, 0, 1, c));
  mesh.quad(v[0]!, v[1]!, v[2]!, v[3]!);
}
