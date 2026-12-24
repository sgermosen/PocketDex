/** Closed outlines as flat lists without a repeated last point. Counter-clockwise outlines have a positive area. */
import { crossing, hypot } from './lines.ts';

export function signedArea(ring: readonly number[]): number {
  let sum = 0;
  let px = ring[ring.length - 2]!;
  let py = ring[ring.length - 1]!;
  for (let i = 0; i < ring.length; i += 2) {
    const x = ring[i]!;
    const y = ring[i + 1]!;
    sum += px * y - x * py;
    px = x;
    py = y;
  }
  return sum / 2;
}

export function reversed(ring: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = ring.length - 2; i >= 0; i -= 2) out.push(ring[i]!, ring[i + 1]!);
  return out;
}

export function contains(ring: readonly number[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const yi = ring[i + 1]!;
    const yj = ring[j + 1]!;
    if (yi > y !== yj > y && x < ((ring[j]! - ring[i]!) * (y - yi)) / (yj - yi) + ring[i]!) inside = !inside;
  }
  return inside;
}

/** Centre of the area, or the mean of the points for outlines without area. */
export function centreOf(ring: readonly number[]): { x: number; y: number } {
  let a = 0;
  let cx = 0;
  let cy = 0;
  const ox = ring[0]!;
  const oy = ring[1]!;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const px = ring[j]! - ox;
    const py = ring[j + 1]! - oy;
    const x = ring[i]! - ox;
    const y = ring[i + 1]! - oy;
    const k = px * y - x * py;
    a += k;
    cx += (px + x) * k;
    cy += (py + y) * k;
  }
  if (Math.abs(a) > 1e-6) return { x: ox + cx / (3 * a), y: oy + cy / (3 * a) };
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < ring.length; i += 2) {
    sx += ring[i]!;
    sy += ring[i + 1]!;
  }
  return { x: (sx * 2) / ring.length, y: (sy * 2) / ring.length };
}

/** Removes repeated points, points on a straight line and spikes that go out and straight back. */
export function tidyRing(ring: readonly number[], tolerance = 0.05): number[] {
  let p = [...ring];
  for (let before = -1; p.length !== before; ) {
    before = p.length;
    const apart: number[] = [];
    for (let i = 0; i < p.length; i += 2) {
      const n = apart.length;
      if (n && hypot(p[i]! - apart[n - 2]!, p[i + 1]! - apart[n - 1]!) <= tolerance) continue;
      apart.push(p[i]!, p[i + 1]!);
    }
    while (
      apart.length > 2 &&
      hypot(apart[0]! - apart[apart.length - 2]!, apart[1]! - apart[apart.length - 1]!) <= tolerance
    )
      apart.length -= 2;
    p = [];
    for (let i = 0; i < apart.length; i += 2) {
      const last = p.length ? p : apart;
      const ax = last[last.length - 2]!;
      const ay = last[last.length - 1]!;
      const cx = apart[(i + 2) % apart.length]!;
      const cy = apart[(i + 3) % apart.length]!;
      const ac = hypot(cx - ax, cy - ay);
      const off = ac > tolerance ? Math.abs((apart[i]! - ax) * (cy - ay) - (apart[i + 1]! - ay) * (cx - ax)) / ac : 0;
      if (off > tolerance) p.push(apart[i]!, apart[i + 1]!);
    }
  }
  return p.length >= 6 ? p : [];
}

/** Does no edge cross another one? For small outlines such as buildings. */
export function isSimple(ring: readonly number[]): boolean {
  const n = ring.length / 2;
  const at = (i: number): [number, number] => [ring[(i % n) * 2]!, ring[(i % n) * 2 + 1]!];
  for (let i = 0; i < n; i++) {
    const [ax, ay] = at(i);
    const [bx, by] = at(i + 1);
    for (let k = i + 2; k < n; k++) {
      if (i === 0 && k === n - 1) continue;
      const [cx, cy] = at(k);
      const [dx, dy] = at(k + 1);
      if (crossing(ax, ay, bx, by, cx, cy, dx, dy) >= 0) return false;
    }
  }
  return true;
}

/** Counter-clockwise outline around all points (Andrew's monotone chain). */
export function convexHull(points: readonly number[]): number[] {
  const p: Array<[number, number]> = [];
  for (let i = 0; i < points.length; i += 2) p.push([points[i]!, points[i + 1]!]);
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Array<[number, number]>): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    for (const c of list) {
      while (out.length >= 2) {
        const a = out[out.length - 2]!;
        const b = out[out.length - 1]!;
        if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 1e-9) break;
        out.pop();
      }
      out.push(c);
    }
    out.pop();
    return out;
  };
  return [...half(p), ...half([...p].reverse())].flat();
}

/** Smallest rectangle around an outline. u is the long axis. */
export interface OrientedBox {
  cx: number;
  cy: number;
  ux: number;
  uy: number;
  halfU: number;
  halfV: number;
}

export function orientedBox(ring: readonly number[]): OrientedBox {
  const hull = convexHull(ring);
  let best: OrientedBox | null = null;
  for (let i = 0, j = hull.length - 2; i < hull.length; j = i, i += 2) {
    const l = hypot(hull[i]! - hull[j]!, hull[i + 1]! - hull[j + 1]!);
    if (l < 1e-6) continue;
    const ux = (hull[i]! - hull[j]!) / l;
    const uy = (hull[i + 1]! - hull[j + 1]!) / l;
    let u0 = Number.POSITIVE_INFINITY;
    let u1 = Number.NEGATIVE_INFINITY;
    let v0 = Number.POSITIVE_INFINITY;
    let v1 = Number.NEGATIVE_INFINITY;
    for (let k = 0; k < hull.length; k += 2) {
      const u = hull[k]! * ux + hull[k + 1]! * uy;
      const v = -hull[k]! * uy + hull[k + 1]! * ux;
      u0 = Math.min(u0, u);
      u1 = Math.max(u1, u);
      v0 = Math.min(v0, v);
      v1 = Math.max(v1, v);
    }
    const halfU = (u1 - u0) / 2;
    const halfV = (v1 - v0) / 2;
    if (best && halfU * halfV >= best.halfU * best.halfV - 1e-9) continue;
    const u = (u0 + u1) / 2;
    const v = (v0 + v1) / 2;
    const centre = { cx: u * ux - v * uy, cy: u * uy + v * ux };
    best =
      halfU >= halfV ? { ...centre, ux, uy, halfU, halfV } : { ...centre, ux: -uy, uy: ux, halfU: halfV, halfV: halfU };
  }
  return best ?? { cx: ring[0] ?? 0, cy: ring[1] ?? 0, ux: 1, uy: 0, halfU: 0, halfV: 0 };
}
