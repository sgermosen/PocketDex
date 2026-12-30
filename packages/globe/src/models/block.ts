/** Large or odd buildings: the real outline, a sloping roof edge and a flat top, sometimes with a garden on it. */
import type { Rng } from '@game/core';
import { hypot, simplifyRing } from '../geometry/lines.ts';
import { contains, isSimple, signedArea } from '../geometry/rings.ts';
import type { Detail } from '../types.ts';
import type { Colour } from './colour.ts';
import { tone } from './colour.ts';
import type { Mesh } from './mesh.ts';
import { puff } from './plants.ts';
import type { HouseColours, HouseMeshes, HouseSite } from './toy.ts';
import { chimney, door, toyHeight, window } from './toy.ts';
import { triangulate } from './triangulate.ts';

const FLOOR_M = 2.7;
/** Metres around the building. */
const LARGE_M = 130;
/** Half of the narrow side: below this it is a small house with an odd outline. */
const SMALL_M = 7;
/** The most windows for a building with this many metres around. */
export const windowsFor = (around: number): number => Math.min(80, Math.round(26 + around / 4.5));

interface Side {
  x: number;
  y: number;
  /** Direction along the wall, length 1. The normal is [uy, -ux]. */
  ux: number;
  uy: number;
  length: number;
}

const sidesOf = (ring: readonly number[]): Side[] =>
  Array.from({ length: ring.length / 2 }, (_, i) => {
    const [x, y] = [ring[i * 2]!, ring[i * 2 + 1]!];
    const [dx, dy] = [ring[(i * 2 + 2) % ring.length]! - x, ring[(i * 2 + 3) % ring.length]! - y];
    const length = hypot(dx, dy) || 1;
    return { x, y, ux: dx / length, uy: dy / length, length };
  });

interface BlockRoof {
  /** The outline as it is drawn. */
  ring: number[];
  /** Where the walls end. */
  top: number;
  /** Outline of the flat top, or null where the building is too narrow for a sloping edge. */
  inner: number[] | null;
  /** Height of the flat top. */
  high: number;
}

/** The roof goes up in a steep slope and ends in a light flat top. */
export function blockRoof(site: Pick<HouseSite, 'p' | 'h' | 'z' | 'box'>, detail: Detail): BlockRoof | null {
  const ring = simplifyRing(site.p, [0.4, 1.2, 2.5][detail]!);
  if (ring.length < 6 || signedArea(ring) <= 0) return null;
  const { halfV } = site.box;
  const top = site.z + toyHeight(site.h) * (halfV < SMALL_M ? 0.85 : 0.94);
  if (detail === 2) return { ring, top, inner: null, high: top };
  let slope = Math.min(3, halfV * 0.34);
  let inner = inset(ring, slope);
  while (!inner && slope > 0.7) {
    slope *= 0.55;
    inner = inset(ring, slope);
  }
  return { ring, top, inner, high: top + (inner ? slope * 0.9 : 0) };
}

export function drawBlock(to: HouseMeshes, site: HouseSite, c: HouseColours, rng: Rng, detail: Detail): void {
  const { mesh } = to;
  const b = site.box;
  const roof = blockRoof(site, detail);
  if (!roof) return;
  const { ring, top, inner, high } = roof;
  const small = b.halfV < SMALL_M;
  const sides = sidesOf(ring);
  walls(mesh, sides, site.z - 0.25, top, tone(c.wall, -0.13), c.wall);
  if (detail === 2) {
    lid(mesh, ring, top, c.roof);
    return;
  }
  if (inner) roofSlope(mesh, inner, sides, top, high, tone(c.roof, -0.08), tone(c.roof, 0.01));
  lid(mesh, inner ?? ring, high, tone(c.roof, 0.05));
  if (detail) return;

  openings(to, sides, site, top, c);
  const at = (s: number, t: number): [number, number] => [b.cx + b.ux * s - b.uy * t, b.cy + b.uy * s + b.ux * t];
  const turn = (s: number, t: number): [number, number] => [b.ux * s - b.uy * t, b.uy * s + b.ux * t];
  const garden = !small && inner && rng.chance(0.45) ? inset(inner, 2.3) : null;
  if (garden) lid(mesh, garden, high + 0.12, c.p.green);
  for (let i = 0; i < (small ? 1 : 4); i++) {
    const [s, t] = [b.halfU * rng.range(-0.7, 0.7), b.halfV * rng.range(-0.6, 0.6)];
    const [x, y] = at(s, t);
    if (!contains(garden ?? inner ?? ring, x, y)) continue;
    if (garden) puff(mesh, x, y, high + 0.5, rng.range(0.7, 1.2), 0.85, i, c.p.leaves[i % c.p.leaves.length]!);
    else chimney(mesh, at, turn, s, t, small ? 0.45 : 0.7, high - 0.3, high + (small ? 1 : 1.3), c.p.chimney);
  }
}

function walls(mesh: Mesh, sides: Side[], z0: number, z1: number, foot: Colour, wall: Colour): void {
  for (const { x, y, ux, uy, length } of sides) {
    const [ex, ey] = [x + ux * length, y + uy * length];
    mesh.quad(
      mesh.vertex(x, y, z0, uy, -ux, 0, foot),
      mesh.vertex(ex, ey, z0, uy, -ux, 0, foot),
      mesh.vertex(ex, ey, z1, uy, -ux, 0, wall),
      mesh.vertex(x, y, z1, uy, -ux, 0, wall),
    );
  }
}

function roofSlope(mesh: Mesh, inner: number[], sides: Side[], z0: number, z1: number, low: Colour, up: Colour): void {
  sides.forEach(({ x, y, ux, uy, length }, i) => {
    const k = (i + 1) % sides.length;
    const corner = (px: number, py: number, z: number, nz: number, c: Colour): number =>
      mesh.vertex(px, py, z, uy, -ux, nz, c);
    mesh.quad(
      corner(x, y, z0, 0.9, low),
      corner(x + ux * length, y + uy * length, z0, 0.9, low),
      corner(inner[k * 2]!, inner[k * 2 + 1]!, z1, 1.3, up),
      corner(inner[i * 2]!, inner[i * 2 + 1]!, z1, 1.3, up),
    );
  });
}

/** Windows in even rows on all sides, and a door to the street. */
function openings(to: HouseMeshes, sides: Side[], site: HouseSite, top: number, c: HouseColours): void {
  const around = sides.reduce((sum, s) => sum + s.length, 0);
  const high = top - site.z - 0.75;
  // large buildings get fewer but larger windows
  const rows = Math.min(around > LARGE_M ? 2 : 9, Math.max(1, Math.floor(high / FLOOR_M)));
  const floor = high / rows;
  const front = sides.reduce((best, s) => (toStreet(s, site) > toStreet(best, site) ? s : best));
  const perRow = (every: number): number =>
    sides.reduce((sum, s) => sum + Math.max(0, Math.floor((s.length - 1) / every)), 0);
  const most = windowsFor(around);
  let every = 3.1;
  while (perRow(every) * rows > most) every *= 1.1;
  const [wide, tall] = [Math.min(3.6, Math.max(1.05, every * 0.44)), Math.min(1.9, floor * 0.5)];
  for (const s of sides) {
    const count = Math.floor((s.length - 1) / every);
    const hasDoor = s === front && s.length > 3;
    if (hasDoor) door(to.mesh, s.x + (s.ux * s.length) / 2, s.y + (s.uy * s.length) / 2, s.uy, -s.ux, site.z, c.p);
    for (let k = 0; k < count; k++) {
      const along = ((k + 0.5) / count) * s.length;
      for (let row = 0; row < rows; row++) {
        if (hasDoor && !row && Math.abs(along - s.length / 2) < 1.1 + wide / 2) continue;
        window(
          to,
          s.x + s.ux * along,
          s.y + s.uy * along,
          s.uy,
          -s.ux,
          site.z + 0.55 + row * floor + (floor - tall) * 0.45,
          wide,
          tall,
          c.p,
        );
      }
    }
  }
}

const toStreet = (s: Side, { toStreet: [x, y] }: HouseSite): number => (s.uy * x - s.ux * y) * Math.min(12, s.length);

function lid(mesh: Mesh, ring: number[], z: number, c: Colour): void {
  const first = mesh.vertices;
  for (let i = 0; i < ring.length; i += 2) mesh.vertex(ring[i]!, ring[i + 1]!, z, 0, 0, 1, c);
  const t = triangulate(ring);
  for (let k = 0; k < t.length; k += 3) mesh.triangle(first + t[k]!, first + t[k + 1]!, first + t[k + 2]!);
}

/** The outline moved inwards with the same number of points, or null where the building is too narrow for that. */
export function inset(ring: readonly number[], by: number): number[] | null {
  const sides = sidesOf(ring);
  const n = sides.length;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = [sides[(i + n - 1) % n]!, sides[i]!];
    const k = by / Math.max(0.3, 1 + a.ux * b.ux + a.uy * b.uy);
    out.push(b.x - (a.uy + b.uy) * k, b.y + (a.ux + b.ux) * k);
  }
  return signedArea(out) > signedArea(ring) * 0.08 && isSimple(out) && sameWay(ring, out) ? out : null;
}

/** Every side still points in its old direction: the outline has not turned inside out anywhere. */
function sameWay(a: readonly number[], b: readonly number[]): boolean {
  for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
    if ((a[i]! - a[j]!) * (b[i]! - b[j]!) + (a[i + 1]! - a[j + 1]!) * (b[i + 1]! - b[j + 1]!) < 0) return false;
  }
  return true;
}
