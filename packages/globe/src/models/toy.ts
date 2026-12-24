/** What all toy buildings share. */

import type { OrientedBox } from '../geometry/rings.ts';
import type { Colour } from './colour.ts';
import { tone } from './colour.ts';
import type { Mesh } from './mesh.ts';
import type { Palette } from './palette.ts';

export interface HouseSite {
  /** Outline in metres, counter-clockwise. */
  p: number[];
  /** Real height. */
  h: number;
  /** Height of the ground here. */
  z: number;
  seed: number;
  box: OrientedBox;
  /** Small and nearly rectangular: gets a gabled or hipped roof. */
  cottage: boolean;
  /** Direction to the closest street: the door looks there. */
  toStreet: readonly [x: number, y: number];
}

export interface HouseMeshes {
  mesh: Mesh;
  /** Lights up by itself: windows. */
  glow: Mesh;
}

export interface HouseColours {
  wall: Colour;
  roof: Colour;
  p: Palette;
}

/** Point or direction on the ground plan of a building: s along, t across. */
export type Plan = (s: number, t: number) => [number, number];

/** Real heights would hide the streets behind them: towers become a bit higher than houses, not ten times. */
export const toyHeight = (h: number): number => 3.1 + 8 * (1 - Math.exp(-Math.max(0, h - 2.5) / 15));

/** A flat upright rectangle, `off` metres in front of a wall. x, y = middle of its foot on the wall, n = out of the wall. */
export function panel(
  mesh: Mesh,
  x: number,
  y: number,
  nx: number,
  ny: number,
  z: number,
  wide: number,
  high: number,
  off: number,
  c: Colour,
): void {
  const half = wide / 2;
  const [cx, cy] = [x + nx * off, y + ny * off];
  // seen from outside, "right" is the normal turned to the left
  const [rx, ry] = [-ny * half, nx * half];
  const a = mesh.vertex(cx - rx, cy - ry, z, nx, ny, 0, c);
  const b = mesh.vertex(cx + rx, cy + ry, z, nx, ny, 0, c);
  const d = mesh.vertex(cx + rx, cy + ry, z + high, nx, ny, 0, c);
  const e = mesh.vertex(cx - rx, cy - ry, z + high, nx, ny, 0, c);
  mesh.quad(a, b, d, e);
}

export function window(
  { mesh, glow }: HouseMeshes,
  x: number,
  y: number,
  nx: number,
  ny: number,
  z: number,
  wide: number,
  high: number,
  p: Palette,
): void {
  panel(mesh, x, y, nx, ny, z - 0.16, wide + 0.42, high + 0.32, 0.05, p.frame);
  panel(glow, x, y, nx, ny, z, wide, high, 0.1, p.glow);
}

export function door(mesh: Mesh, x: number, y: number, nx: number, ny: number, z: number, p: Palette): void {
  panel(mesh, x, y, nx, ny, z, 1.55, 2.4, 0.05, p.frame);
  panel(mesh, x, y, nx, ny, z, 1.08, 2.1, 0.1, p.door);
}

/** A small box without a bottom: chimneys. */
export function chimney(
  mesh: Mesh,
  at: Plan,
  turn: Plan,
  s: number,
  t: number,
  half: number,
  z0: number,
  z1: number,
  c: Colour,
): void {
  const dark = tone(c, -0.08);
  const lid = tone(c, -0.2);
  const corner = (u: number, v: number): [number, number] => at(s + half * u, t + half * v);
  for (const [ns, nt] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ] as const) {
    const n = turn(ns, nt);
    const [l, r] = [corner(ns + nt, nt - ns), corner(ns - nt, nt + ns)];
    mesh.quad(
      mesh.vertex(...l, z0, ...n, 0, dark),
      mesh.vertex(...r, z0, ...n, 0, dark),
      mesh.vertex(...r, z1, ...n, 0, c),
      mesh.vertex(...l, z1, ...n, 0, c),
    );
  }
  const top = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)].map((q) =>
    mesh.vertex(...q, z1, 0, 0, 1, lid),
  );
  mesh.quad(top[0]!, top[1]!, top[2]!, top[3]!);
}
