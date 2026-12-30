/** Toy houses: small ones get a gabled or hipped roof, large and odd ones a soft bevelled one. Never a grey box. */

import { hash32, Rng } from '@game/core';
import { lengthOf } from '../geometry/lines.ts';
import type { OrientedBox } from '../geometry/rings.ts';
import { contains } from '../geometry/rings.ts';
import type { Detail } from '../types.ts';
import { blockRoof, drawBlock, windowsFor } from './block.ts';
import type { Colour } from './colour.ts';
import { tone } from './colour.ts';
import type { Mesh } from './mesh.ts';
import type { Palette } from './palette.ts';
import type { HouseColours, HouseMeshes, HouseSite, Plan } from './toy.ts';
import { chimney, door, panel, toyHeight, window } from './toy.ts';

const EAVES_M = 0.5;
const ROOF_EDGE_M = 0.26;
/** On the two long sides together, and one in every gable. */
const MOST_WINDOWS = 18;
const GABLE_WINDOWS = 2;

export const isCottage = (box: OrientedBox, areaM2: number): boolean =>
  areaM2 / (4 * box.halfU * box.halfV) > 0.8 && box.halfV < 8.5 && box.halfU < 17;

/** 0 = with windows, door and chimney; 1 = walls and roof; 2 = only a roof shape, for the far distance. */
export function drawHouse(to: HouseMeshes, site: HouseSite, p: Palette, detail: Detail): void {
  const rng = new Rng(site.seed);
  const colours: HouseColours = {
    wall: tone(p.walls[rng.int(0, p.walls.length - 1)]!, rng.range(-0.02, 0.015)),
    roof: tone(
      p.roofs[Math.min(p.roofs.length - 1, Math.floor(rng.next() ** 1.3 * p.roofs.length))]!,
      rng.range(-0.03, 0.04),
    ),
    p,
  };
  if (site.cottage) cottage(to, site, colours, rng, detail);
  else drawBlock(to, site, colours, rng, detail);
}

/** The most triangles that `drawHouse` can need. */
export function costOf(site: HouseSite, detail: Detail): number {
  const n = site.p.length / 2;
  if (site.cottage) return [72 + 4 * (MOST_WINDOWS + GABLE_WINDOWS), 18, 6][detail]!;
  // windows on all sides, a door, a garden with bushes or chimneys on the roof
  return [4 * windowsFor(lengthOf([...site.p, site.p[0]!, site.p[1]!])) + 88 + 6 * n, 6 * n, 3 * n][detail]!;
}

const eavesOf = ({ z, h }: Pick<HouseSite, 'z' | 'h'>): number => z + toyHeight(h) * 0.82;
/** With dice of its own: somebody may ask before the house is drawn. */
const riseOf = ({ seed, box }: Pick<HouseSite, 'seed' | 'box'>): number =>
  Math.min(4.4, Math.max(1.5, box.halfV * new Rng(hash32(seed, 'rise')).range(0.78, 0.98)));
/** A roof begins a little below the end of the walls. */
const OVERLAP_M = 0.12;

/** The highest place in the middle of a roof, for whatever wants to stand there. null = nothing can. */
export function roofTopOf(site: HouseSite): { x: number; y: number; z: number } | null {
  const { cx: x, cy: y } = site.box;
  if (site.cottage) return { x, y, z: eavesOf(site) - OVERLAP_M + riseOf(site) };
  const roof = blockRoof(site, 0);
  return roof && contains(roof.inner ?? roof.ring, x, y) ? { x, y, z: roof.high } : null;
}

function cottage(to: HouseMeshes, site: HouseSite, c: HouseColours, rng: Rng, detail: Detail): void {
  const { mesh } = to;
  const b = site.box;
  const at: Plan = (s, t) => [b.cx + b.ux * s - b.uy * t, b.cy + b.uy * s + b.ux * t];
  const turn: Plan = (s, t) => [b.ux * s - b.uy * t, b.uy * s + b.ux * t];
  const [A, B] = [b.halfU, b.halfV];
  const top = eavesOf(site);
  const rise = riseOf(site);
  const hip = A / B < 1.18 || rng.chance(0.3);
  if (detail === 2) {
    farRoof(mesh, at, turn, A, B, site.z + 0.2, (top + rise) * 0.8, c.roof);
    return;
  }
  walls(mesh, at, turn, A, B, site.z - 0.25, top, c.wall, detail);
  roof(mesh, at, turn, A, B, top, rise, hip, c, detail);

  const [fx, fy] = turn(0, 1);
  const doorSide = fx * site.toStreet[0] + fy * site.toStreet[1] >= 0 ? 1 : -1;
  if (detail) {
    // one row of light on the side that looks to the street
    const [x, y] = at(0, doorSide * B);
    panel(to.glow, x, y, fx * doorSide, fy * doorSide, site.z + 1.2, A * 1.1, 1.1, 0.12, c.p.glow);
    return;
  }
  const rows = top - site.z > 5.6 ? 2 : 1;
  const long = 2 * A - 1.4;
  const n = Math.max(1, Math.min(Math.floor(MOST_WINDOWS / 2 / rows), Math.floor(long / 2.7)));
  const wide = Math.min(1.9, Math.max(0.95, (long / n) * 0.33));
  for (const side of [doorSide, -doorSide]) {
    const [nx, ny] = [fx * side, fy * side];
    for (let row = 0; row < rows; row++) {
      for (let i = 0; i < n; i++) {
        const [x, y] = at(((i + 0.5) / n - 0.5) * long, side * B);
        if (side === doorSide && !row && i === Math.floor(n / 2)) door(mesh, x, y, nx, ny, site.z, c.p);
        else window(to, x, y, nx, ny, site.z + 1.05 + row * 2.6, wide, 1.2, c.p);
      }
    }
  }
  if (!hip) for (const side of [-1, 1]) window(to, ...at(side * A, 0), ...turn(side, 0), top - 0.5, 0.95, 1.05, c.p);
  chimney(
    mesh,
    at,
    turn,
    A * rng.range(0.3, 0.6) * (rng.chance(0.5) ? 1 : -1),
    B * 0.36 * -doorSide,
    0.42,
    top + rise * 0.35,
    top + rise + rng.range(0.35, 0.8),
    c.p.chimney,
  );
}

/** Four faces on the ground: from far away only the roofs of a town are seen. */
function farRoof(mesh: Mesh, at: Plan, turn: Plan, A: number, B: number, z: number, high: number, c: Colour): void {
  const ridge = A / B > 1.25 ? A - B * 0.8 : 0;
  const low = tone(c, -0.05);
  for (const side of [-1, 1]) {
    const n = turn(0, side);
    const v = [
      mesh.vertex(...at(side * A, side * B), z, ...n, 1, low),
      mesh.vertex(...at(-side * A, side * B), z, ...n, 1, low),
      mesh.vertex(...at(-side * ridge, 0), high, ...n, 1, c),
    ];
    if (ridge) mesh.quad(v[0]!, v[1]!, v[2]!, mesh.vertex(...at(side * ridge, 0), high, ...n, 1, c));
    else mesh.triangle(v[0]!, v[1]!, v[2]!);
    const m = turn(side, 0);
    mesh.triangle(
      mesh.vertex(...at(side * A, -side * B), z, ...m, 1, low),
      mesh.vertex(...at(side * A, side * B), z, ...m, 1, low),
      mesh.vertex(...at(side * ridge, 0), high, ...m, 1, c),
    );
  }
}

/** Walls with round corners, darker at the foot. */
function walls(
  mesh: Mesh,
  at: Plan,
  turn: Plan,
  A: number,
  B: number,
  z0: number,
  z1: number,
  wall: Colour,
  detail: Detail,
): void {
  const foot = tone(wall, -0.13);
  const r = detail ? 0 : Math.min(0.9, A * 0.2, B * 0.2);
  // two points per corner, each with the direction of its own side: the light runs round the corner
  const ring: Array<[s: number, t: number, ns: number, nt: number]> = [];
  for (const [cs, ct, first] of [
    [1, -1, 0],
    [1, 1, 1],
    [-1, 1, 0],
    [-1, -1, 1],
  ] as const) {
    const a: [number, number, number, number] = [cs * (A - r), ct * B, 0, ct];
    const b: [number, number, number, number] = [cs * A, ct * (B - r), cs, 0];
    ring.push(...(first ? [b, a] : [a, b]));
  }
  const v = ring.map(
    ([s, t, ns, nt]) =>
      [
        mesh.vertex(...at(s, t), z0, ...turn(ns, nt), 0, foot),
        mesh.vertex(...at(s, t), z1, ...turn(ns, nt), 0, wall),
      ] as const,
  );
  for (let i = 0; i < 8; i++) {
    // without rounding the short pieces have no width
    if (!r && i % 2 === 0) continue;
    const [a, b] = [v[i]!, v[(i + 1) % 8]!];
    mesh.quad(a[0], b[0], b[1], a[1]);
  }
}

interface Level {
  s: number;
  t: number;
  z: number;
  c: Colour;
}

function roof(
  mesh: Mesh,
  at: Plan,
  turn: Plan,
  A: number,
  B: number,
  z: number,
  rise: number,
  hip: boolean,
  c: HouseColours,
  detail: Detail,
): void {
  const [a, b] = [A + EAVES_M, B + EAVES_M];
  const down = z - OVERLAP_M;
  const ridge = hip ? Math.max(0, a - b * 0.95) : a;
  const levels: Level[] = [{ s: a, t: b, z: down, c: tone(c.roof, -0.07) }];
  // the roof is a little flatter at the eaves, like a hat
  if (!detail) levels.push({ s: hip ? a - (a - ridge) * 0.42 : a, t: b * 0.58, z: down + rise * 0.36, c: c.roof });
  levels.push({ s: ridge, t: 0, z: down + rise, c: tone(c.roof, 0.05) });

  for (let i = 1; i < levels.length; i++) {
    const [l, u] = [levels[i - 1]!, levels[i]!];
    const out = u.z - l.z;
    for (const side of [-1, 1]) {
      const n = turn(0, side * out);
      const nz = l.t - u.t;
      const corner = (s: number, v: Level): number => mesh.vertex(...at(s * v.s, side * v.t), v.z, ...n, nz, v.c);
      mesh.quad(corner(side, l), corner(-side, l), corner(-side, u), corner(side, u));
      if (!hip) continue;
      const m = turn(side * out, 0);
      const end = (t: number, v: Level): number => mesh.vertex(...at(side * v.s, t * v.t), v.z, ...m, l.s - u.s, v.c);
      const [e, f, g] = [end(-side, l), end(side, l), end(side, u)];
      mesh.triangle(e, f, g);
      if (u.t > 0) mesh.triangle(e, g, end(-side, u));
    }
  }
  if (!hip) gables(mesh, at, turn, A, B, z, levels, c.wall);
  if (!detail) roofEdge(mesh, at, turn, levels, hip, tone(c.roof, -0.13));
}

/** The walls between the slopes of a gabled roof. */
function gables(
  mesh: Mesh,
  at: Plan,
  turn: Plan,
  A: number,
  B: number,
  z: number,
  levels: Level[],
  wall: Colour,
): void {
  const middle = levels.slice(1, -1);
  const peak = levels[levels.length - 1]!;
  const outline = [
    [-B, z - 0.1],
    [B, z - 0.1],
    ...middle.map((l) => [l.t, l.z - 0.1]),
    [0, peak.z - 0.1],
    ...middle.map((l) => [-l.t, l.z - 0.1]),
  ];
  for (const side of [-1, 1]) {
    const n = turn(side, 0);
    const v = outline.map(([t, y]) => mesh.vertex(...at(A * side, t! * side), y!, ...n, 0, wall));
    for (let i = 2; i < v.length; i++) mesh.triangle(v[0]!, v[i - 1]!, v[i]!);
  }
}

/** The thickness of the roof, all around. */
function roofEdge(mesh: Mesh, at: Plan, turn: Plan, levels: Level[], hip: boolean, c: Colour): void {
  const strip = (
    s0: number,
    t0: number,
    z0: number,
    s1: number,
    t1: number,
    z1: number,
    ns: number,
    nt: number,
  ): void => {
    const n = turn(ns, nt);
    mesh.quad(
      mesh.vertex(...at(s0, t0), z0 - ROOF_EDGE_M, ...n, 0, c),
      mesh.vertex(...at(s1, t1), z1 - ROOF_EDGE_M, ...n, 0, c),
      mesh.vertex(...at(s1, t1), z1, ...n, 0, c),
      mesh.vertex(...at(s0, t0), z0, ...n, 0, c),
    );
  };
  const { s: a, t: b, z } = levels[0]!;
  for (const side of [-1, 1]) {
    strip(a * side, b * side, z, -a * side, b * side, z, 0, side);
    if (hip) {
      strip(a * side, -b * side, z, a * side, b * side, z, side, 0);
      continue;
    }
    for (let i = 1; i < levels.length; i++) {
      const [l, u] = [levels[i - 1]!, levels[i]!];
      strip(a * side, -l.t * side, l.z, a * side, -u.t * side, u.z, side, 0);
      strip(a * side, u.t * side, u.z, a * side, l.t * side, l.z, side, 0);
    }
  }
}
