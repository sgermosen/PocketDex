/** What all toy buildings share. */
import type { Colour } from './colour.ts';
import type { Mesh } from './mesh.ts';
import type { Palette } from './palette.ts';
import { tone } from './colour.ts';

export interface HouseSite {
  /** Outline in metres, counter-clockwise. */
  p: number[];
  /** Real height. */
  h: number;
  /** Height of the ground here. */
  z: number;
  seed: number;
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

/** Real heights would hide the streets behind them: towers become a bit higher than houses, not ten times. */
export const toyHeight = (h: number): number => 3.1 + 8 * (1 - Math.exp(-Math.max(0, h - 2.5) / 15));

/** Point and direction on the ground plan of a cottage: s along, t across. */
export type Plan = (s: number, t: number) => [number, number];

/** A small box without a bottom: chimneys. */
export function box(mesh: Mesh, at: Plan, turn: Plan, s: number, t: number, half: number, z0: number, z1: number, c: Colour): void {
  const dark = tone(c, -0.08);
  for (const [ns, nt] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) {
    const n = turn(ns, nt);
    const corner = (k: number): Plan => () => at(s + half * (ns - nt * k), t + half * (nt + ns * k));
    const [l, r] = [corner(-1)(0, 0), corner(1)(0, 0)];
    mesh.quad(mesh.vertex(...l, z0, ...n, 0, dark), mesh.vertex(...r, z0, ...n, 0, dark), mesh.vertex(...r, z1, ...n, 0, c), mesh.vertex(...l, z1, ...n, 0, c));
  }
  const lid = tone(c, -0.2);
  mesh.quad(mesh.vertex(...at(s - half, t - half), z1, 0, 0, 1, lid), mesh.vertex(...at(s + half, t - half), z1, 0, 0, 1, lid), mesh.vertex(...at(s + half, t + half), z1, 0, 0, 1, lid), mesh.vertex(...at(s - half, t + half), z1, 0, 0, 1, lid));
}
