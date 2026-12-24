/** Large or odd buildings: the real outline with a soft bevelled roof. */
import earcut from 'earcut';
import type { Rng } from '@game/core';
import type { Detail } from '../types.ts';
import type { OrientedBox } from '../geometry/rings.ts';
import type { HouseColours, HouseMeshes, HouseSite } from './toy.ts';
import type { Mesh } from './mesh.ts';
import type { Colour } from './colour.ts';
import { contains, isSimple, signedArea } from '../geometry/rings.ts';
import { simplifyRing } from '../geometry/lines.ts';
import { tone } from './colour.ts';
import { box, toyHeight } from './toy.ts';

const FLOOR_M = 2.7;
const WINDOW_EVERY_M = 3.3;
const MOST_WINDOWS = 22;

export function drawBlock({ mesh, glow }: HouseMeshes, site: HouseSite, b: OrientedBox, c: HouseColours, rng: Rng, detail: Detail): void {
  const ring = simplifyRing(site.p, detail ? 1.2 : 0.45);
  if (ring.length < 6) return;
  const small = b.halfV < 7;
  const top = site.z + toyHeight(site.h) * (small ? 0.85 : 1);
  const bevel = detail === 2 ? 0 : small ? Math.min(2.4, b.halfV * 0.36) : 0.9;
  const inner = bevel ? inset(ring, bevel) : null;
  const foot = tone(c.wall, -0.13);
  const lip = inner ? tone(c.roof, -0.07) : c.roof;
  const n = ring.length / 2;
  const side = (i: number): { x: number; y: number; dx: number; dy: number; l: number } => {
    const [x, y] = [ring[i * 2]!, ring[i * 2 + 1]!];
    const [dx, dy] = [ring[((i + 1) % n) * 2]! - x, ring[((i + 1) % n) * 2 + 1]! - y];
    return { x, y, dx, dy, l: Math.hypot(dx, dy) || 1 };
  };
  for (let i = 0; i < n; i++) {
    const { x, y, dx, dy } = side(i);
    const [nx, ny] = [dy, -dx];
    mesh.quad(mesh.vertex(x, y, site.z - 0.25, nx, ny, 0, foot), mesh.vertex(x + dx, y + dy, site.z - 0.25, nx, ny, 0, foot), mesh.vertex(x + dx, y + dy, top, nx, ny, 0, c.wall), mesh.vertex(x, y, top, nx, ny, 0, c.wall));
    if (!inner) continue;
    const rise = top + bevel * (small ? 0.95 : 0.7);
    const [ax, ay, bx, by] = [inner[i * 2]!, inner[i * 2 + 1]!, inner[((i + 1) % n) * 2]!, inner[((i + 1) % n) * 2 + 1]!];
    const l = Math.hypot(nx, ny) || 1;
    mesh.quad(mesh.vertex(x, y, top, nx / l, ny / l, 0.7, lip), mesh.vertex(x + dx, y + dy, top, nx / l, ny / l, 0.7, lip), mesh.vertex(bx, by, rise, nx / l, ny / l, 1.6, c.roof), mesh.vertex(ax, ay, rise, nx / l, ny / l, 1.6, c.roof));
  }
  const height = inner ? top + bevel * (small ? 0.95 : 0.7) : top;
  lid(mesh, inner ?? ring, height, inner ? tone(c.roof, 0.035) : c.roof);
  if (detail) return;
  windows(mesh, glow, side, n, site, top, c);
  for (let i = 0; i < (small ? 1 : 3); i++) {
    const [s, t] = [b.halfU * rng.range(-0.6, 0.6), b.halfV * rng.range(-0.6, 0.6)];
    const [x, y] = [b.cx + b.ux * s - b.uy * t, b.cy + b.uy * s + b.ux * t];
    if (!contains(inner ?? ring, x, y)) continue;
    box(mesh, (u, v) => [b.cx + b.ux * u - b.uy * v, b.cy + b.uy * u + b.ux * v], (u, v) => [b.ux * u - b.uy * v, b.uy * u + b.ux * v], s, t, small ? 0.45 : 0.75, height - 0.3, height + (small ? 1 : 1.3), c.p.chimney);
  }
}

function windows(mesh: Mesh, glow: Mesh, side: (i: number) => { x: number; y: number; dx: number; dy: number; l: number }, n: number, site: HouseSite, top: number, c: HouseColours): void {
  const rows = Math.max(1, Math.floor((top - site.z - 0.9) / FLOOR_M));
  const slots: Array<[x: number, y: number, ux: number, uy: number, z: number]> = [];
  for (let i = 0; i < n; i++) {
    const { x, y, dx, dy, l } = side(i);
    const count = Math.floor((l - 1.2) / WINDOW_EVERY_M);
    for (let k = 0; k < count; k++) {
      const s = (k + 0.5) / count;
      for (let row = 0; row < rows; row++) slots.push([x + dx * s, y + dy * s, dx / l, dy / l, site.z + 0.95 + row * FLOOR_M]);
    }
  }
  // a large building shows only some of its windows, spread evenly
  const every = Math.max(1, slots.length / MOST_WINDOWS);
  const panel = (into: Mesh, [x, y, ux, uy]: readonly number[], z: number, w: number, h: number, off: number, colour: Colour): void => {
    const [nx, ny] = [uy!, -ux!];
    const v = [-w / 2, w / 2].flatMap((d) => [z, z + h].map((up) => into.vertex(x! + ux! * d + nx * off, y! + uy! * d + ny * off, up, nx, ny, 0, colour)));
    into.quad(v[0]!, v[2]!, v[3]!, v[1]!);
  };
  for (let k = 0; k < slots.length; k += every) {
    const slot = slots[Math.floor(k)]!;
    panel(mesh, slot, slot[4] - 0.15, 1.45, 1.55, 0.05, c.p.frame);
    panel(glow, slot, slot[4], 1.05, 1.25, 0.1, c.p.glow);
  }
}

function lid(mesh: Mesh, ring: number[], z: number, c: Colour): void {
  const first = mesh.vertices;
  for (let i = 0; i < ring.length; i += 2) mesh.vertex(ring[i]!, ring[i + 1]!, z, 0, 0, 1, c);
  const t = earcut(ring, [], 2);
  for (let k = 0; k < t.length; k += 3) {
    const [a, b, d] = [t[k]!, t[k + 1]!, t[k + 2]!];
    const up = (ring[b * 2]! - ring[a * 2]!) * (ring[d * 2 + 1]! - ring[a * 2 + 1]!) - (ring[b * 2 + 1]! - ring[a * 2 + 1]!) * (ring[d * 2]! - ring[a * 2]!);
    if (up > 0) mesh.triangle(first + a, first + b, first + d);
    else mesh.triangle(first + a, first + d, first + b);
  }
}

/** The outline moved inwards with the same number of points, or null where the building is too narrow for that. */
export function inset(ring: readonly number[], by: number): number[] | null {
  const n = ring.length / 2;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const [ax, ay] = [ring[((i + n - 1) % n) * 2]!, ring[((i + n - 1) % n) * 2 + 1]!];
    const [bx, by_] = [ring[i * 2]!, ring[i * 2 + 1]!];
    const [cx, cy] = [ring[((i + 1) % n) * 2]!, ring[((i + 1) % n) * 2 + 1]!];
    const l1 = Math.hypot(bx - ax, by_ - ay) || 1;
    const l2 = Math.hypot(cx - bx, cy - by_) || 1;
    const [n1x, n1y] = [-(by_ - ay) / l1, (bx - ax) / l1];
    const [n2x, n2y] = [-(cy - by_) / l2, (cx - bx) / l2];
    const k = by / Math.max(0.35, 1 + n1x * n2x + n1y * n2y);
    out.push(bx + (n1x + n2x) * k, by_ + (n1y + n2y) * k);
  }
  const area = signedArea(out);
  return area > signedArea(ring) * 0.12 && isSimple(out) && sameWay(ring, out) ? out : null;
}

/** Every side still points in its old direction: the outline has not turned inside out anywhere. */
function sameWay(a: readonly number[], b: readonly number[]): boolean {
  for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
    if ((a[i]! - a[j]!) * (b[i]! - b[j]!) + (a[i + 1]! - a[j + 1]!) * (b[i + 1]! - b[j + 1]!) < 0) return false;
  }
  return true;
}
