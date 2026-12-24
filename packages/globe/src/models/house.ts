/** Toy houses: small ones get a gabled or hipped roof, large and odd ones a soft bevelled one. Never a grey box. */
import type { Detail } from '../types.ts';
import type { Colour } from './colour.ts';
import type { Mesh } from './mesh.ts';
import type { Palette } from './palette.ts';
import type { HouseColours, HouseMeshes, HouseSite, Plan } from './toy.ts';
import type { OrientedBox } from '../geometry/rings.ts';
import { Rng } from '@game/core';
import { orientedBox, signedArea } from '../geometry/rings.ts';
import { drawBlock } from './block.ts';
import { tone } from './colour.ts';
import { box, toyHeight } from './toy.ts';

const EAVES_M = 0.5;
const ROOF_EDGE_M = 0.26;

export function drawHouse(to: HouseMeshes, site: HouseSite, p: Palette, detail: Detail): void {
  const rng = new Rng(site.seed);
  const box = orientedBox(site.p);
  const full = Math.abs(signedArea(site.p)) / (4 * box.halfU * box.halfV);
  const colours: HouseColours = {
    wall: tone(p.walls[rng.int(0, p.walls.length - 1)]!, rng.range(-0.02, 0.015)),
    roof: tone(p.roofs[Math.min(p.roofs.length - 1, Math.floor(rng.next() ** 1.3 * p.roofs.length))]!, rng.range(-0.03, 0.04)),
    p,
  };
  if (full > 0.8 && box.halfV < 8.5 && box.halfU < 17) cottage(to, site, box, colours, rng, detail);
  else drawBlock(to, site, box, colours, rng, detail);
}

function cottage({ mesh, glow }: HouseMeshes, site: HouseSite, b: OrientedBox, c: HouseColours, rng: Rng, detail: Detail): void {
  const at: Plan = (s, t) => [b.cx + b.ux * s - b.uy * t, b.cy + b.uy * s + b.ux * t];
  const turn: Plan = (s, t) => [b.ux * s - b.uy * t, b.uy * s + b.ux * t];
  const [A, B] = [b.halfU, b.halfV];
  const top = site.z + toyHeight(site.h) * 0.82;
  const rise = Math.min(4.4, Math.max(1.5, B * rng.range(0.78, 0.98)));
  const hip = A / B < 1.18 || rng.chance(0.3);

  walls(mesh, at, turn, A, B, site.z - 0.25, top, c.wall, detail);
  roof(mesh, at, turn, A, B, top, rise, hip, c, detail);
  if (detail) return;

  const doorSide = turn(0, 1)[0] * site.toStreet[0] + turn(0, 1)[1] * site.toStreet[1] >= 0 ? 1 : -1;
  const panel = (into: Mesh, s: number, side: number, z: number, w: number, h: number, off: number, colour: Colour): void => {
    const [nx, ny] = turn(0, side);
    const v = [-w / 2, w / 2].flatMap((d) => [z, z + h].map((y) => into.vertex(...at(s + d * -side, side * (B + off)), y, nx, ny, 0, colour)));
    into.quad(v[0]!, v[2]!, v[3]!, v[1]!);
  };
  const n = Math.max(1, Math.floor((2 * A - 1.4) / 2.7));
  const rows = top - site.z > 5.6 ? 2 : 1;
  for (const side of [-1, 1]) {
    const door = side === doorSide ? Math.floor(n / 2) : -1;
    for (let i = 0; i < n; i++) {
      const s = ((i + 0.5) / n - 0.5) * (2 * A - 1.4);
      for (let row = 0; row < rows; row++) {
        if (i === door && row === 0) {
          panel(mesh, s, side, site.z, 1.5, 2.35, 0.05, c.p.frame);
          panel(mesh, s, side, site.z, 1.05, 2.05, 0.1, c.p.door);
          continue;
        }
        const z = site.z + 1.05 + row * 2.6;
        panel(mesh, s, side, z - 0.15, 1.35, 1.5, 0.05, c.p.frame);
        panel(glow, s, side, z, 0.95, 1.2, 0.1, c.p.glow);
      }
    }
  }
  const s = A * rng.range(0.3, 0.6) * (rng.chance(0.5) ? 1 : -1);
  const t = B * 0.36 * -doorSide;
  box(mesh, at, turn, s, t, 0.42, top + rise * 0.35, top + rise + rng.range(0.35, 0.8), c.p.chimney);
}

/** Walls with round corners, darker at the foot. */
function walls(mesh: Mesh, at: Plan, turn: Plan, A: number, B: number, z0: number, z1: number, wall: Colour, detail: Detail): void {
  const foot = tone(wall, -0.13);
  const r = detail ? 0 : Math.min(0.9, A * 0.2, B * 0.2);
  // two points per corner, each with the direction of its own side: the light runs round the corner
  const ring: Array<[s: number, t: number, ns: number, nt: number]> = [];
  for (const [cs, ct, first] of [[1, -1, 0], [1, 1, 1], [-1, 1, 0], [-1, -1, 1]] as const) {
    const a: [number, number, number, number] = [cs * (A - r), ct * B, 0, ct];
    const b: [number, number, number, number] = [cs * A, ct * (B - r), cs, 0];
    ring.push(...(first ? [b, a] : [a, b]));
  }
  const v = ring.map(([s, t, ns, nt]) => [mesh.vertex(...at(s, t), z0, ...turn(ns, nt), 0, foot), mesh.vertex(...at(s, t), z1, ...turn(ns, nt), 0, wall)] as const);
  for (let i = 0; i < 8; i++) {
    // without rounding the short pieces have no width
    if (!r && i % 2 === 0) continue;
    const [a, b] = [v[i]!, v[(i + 1) % 8]!];
    mesh.quad(a[0], b[0], b[1], a[1]);
  }
}

function roof(mesh: Mesh, at: Plan, turn: Plan, A: number, B: number, z: number, rise: number, hip: boolean, c: HouseColours, detail: Detail): void {
  const low = tone(c.roof, -0.07);
  const high = tone(c.roof, 0.05);
  const [a, b] = [A + EAVES_M, B + EAVES_M];
  const down = z - 0.12;
  // the roof is a little flatter at the eaves, like a hat
  const bend = detail ? null : { t: b * 0.58, z: down + rise * 0.36 };
  const ridge = hip ? Math.max(0, a - b * 0.95) : a;
  const levels: Array<{ s: number; t: number; z: number; c: Colour }> = [{ s: a, t: b, z: down, c: low }];
  if (bend) levels.push({ s: hip ? a - (a - ridge) * 0.42 : a, t: bend.t, z: bend.z, c: c.roof });
  levels.push({ s: ridge, t: 0, z: down + rise, c: high });

  for (let i = 1; i < levels.length; i++) {
    const [l, u] = [levels[i - 1]!, levels[i]!];
    const out = u.z - l.z;
    for (const side of [-1, 1]) {
      const [nx, ny] = turn(0, side * out);
      const nz = l.t - u.t;
      const q = [mesh.vertex(...at(-l.s * side, side * l.t), l.z, nx, ny, nz, l.c), mesh.vertex(...at(l.s * side, side * l.t), l.z, nx, ny, nz, l.c), mesh.vertex(...at(u.s * side, side * u.t), u.z, nx, ny, nz, u.c), mesh.vertex(...at(-u.s * side, side * u.t), u.z, nx, ny, nz, u.c)];
      // side 1 looks to +t: counter-clockwise from outside is from +s to -s
      mesh.quad(q[1]!, q[0]!, q[3]!, q[2]!);
      if (!hip) continue;
      const [mx, my] = turn(side * out, 0);
      const mz = l.s - u.s;
      const e = [mesh.vertex(...at(side * l.s, -side * l.t), l.z, mx, my, mz, l.c), mesh.vertex(...at(side * l.s, side * l.t), l.z, mx, my, mz, l.c), mesh.vertex(...at(side * u.s, side * u.t), u.z, mx, my, mz, u.c)];
      mesh.triangle(e[0]!, e[1]!, e[2]!);
      if (u.t > 0) mesh.triangle(e[0]!, e[2]!, mesh.vertex(...at(side * u.s, -side * u.t), u.z, mx, my, mz, u.c));
    }
  }
  // edge of the roof all around
  const edge = tone(c.roof, -0.13);
  const drop = detail ? ROOF_EDGE_M * 1.6 : ROOF_EDGE_M;
  const strip = (s0: number, t0: number, z0: number, s1: number, t1: number, z1: number, ns: number, nt: number): void => {
    const n = turn(ns, nt);
    mesh.quad(mesh.vertex(...at(s0, t0), z0 - drop, ...n, 0, edge), mesh.vertex(...at(s1, t1), z1 - drop, ...n, 0, edge), mesh.vertex(...at(s1, t1), z1, ...n, 0, edge), mesh.vertex(...at(s0, t0), z0, ...n, 0, edge));
  };
  if (detail === 2) return;
  for (const side of [-1, 1]) {
    strip(a * side, b * side, down, -a * side, b * side, down, 0, side);
    if (hip) {
      strip(a * side, -b * side, down, a * side, b * side, down, side, 0);
      continue;
    }
    for (let i = 1; i < levels.length; i++) {
      const [l, u] = [levels[i - 1]!, levels[i]!];
      strip(a * side, -l.t * side, l.z, a * side, -u.t * side, u.z, side, 0);
      strip(a * side, u.t * side, u.z, a * side, l.t * side, l.z, side, 0);
    }
    // wall below the gable
    const n = turn(side, 0);
    const g = [[-B, z - 0.1], [B, z - 0.1], ...(bend ? [[bend.t, bend.z - 0.1]] : []), [0, down + rise - 0.1], ...(bend ? [[-bend.t, bend.z - 0.1]] : [])].map(([t, y]) => mesh.vertex(...at(A * side, t! * side), y!, ...n, 0, c.wall));
    for (let i = 2; i < g.length; i++) mesh.triangle(g[0]!, g[i - 1]!, g[i]!);
  }
}
