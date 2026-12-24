import { add, clamp, cross, dot, length, lerp, normalize, radians, subtract, type Vec3 } from './math.ts';
import { boundsOf, Patch } from './patch.ts';

export interface SurfacePoint {
  point: Vec3;
  normal: Vec3;
}

/** Nearest hit of a ray with a list of patches. */
export function raycast(
  patches: readonly Patch[],
  origin: readonly number[],
  direction: readonly number[],
): (SurfacePoint & { distance: number; patch: Patch }) | null {
  const [ox, oy, oz] = origin;
  const [dx, dy, dz] = direction;
  let best = Infinity;
  let found: { patch: Patch; a: number; b: number; c: number; u: number; v: number } | null = null;
  for (const patch of patches) {
    const pos = patch.positions;
    patch.eachTriangle((a, b, c) => {
      const ax = pos[a * 3];
      const ay = pos[a * 3 + 1];
      const az = pos[a * 3 + 2];
      const e1x = pos[b * 3] - ax;
      const e1y = pos[b * 3 + 1] - ay;
      const e1z = pos[b * 3 + 2] - az;
      const e2x = pos[c * 3] - ax;
      const e2y = pos[c * 3 + 1] - ay;
      const e2z = pos[c * 3 + 2] - az;
      const px = dy * e2z - dz * e2y;
      const py = dz * e2x - dx * e2z;
      const pz = dx * e2y - dy * e2x;
      const determinant = e1x * px + e1y * py + e1z * pz;
      // only surfaces facing the ray
      if (determinant < 1e-12) return;
      const tx = ox - ax;
      const ty = oy - ay;
      const tz = oz - az;
      const u = (tx * px + ty * py + tz * pz) / determinant;
      if (u < -1e-6 || u > 1.000001) return;
      const qx = ty * e1z - tz * e1y;
      const qy = tz * e1x - tx * e1z;
      const qz = tx * e1y - ty * e1x;
      const v = (dx * qx + dy * qy + dz * qz) / determinant;
      if (v < -1e-6 || u + v > 1.000001) return;
      const t = (e2x * qx + e2y * qy + e2z * qz) / determinant;
      if (t < 1e-5 || t >= best) return;
      best = t;
      found = { patch, a, b, c, u, v };
    });
  }
  if (!found) return null;
  const { patch, a, b, c, u, v } = found as { patch: Patch; a: number; b: number; c: number; u: number; v: number };
  return {
    point: add(origin, direction, best),
    normal: blendNormal(patch.normals, a, b, c, u, v),
    distance: best,
    patch,
  };
}

const blendNormal = (nor: Float32Array, a: number, b: number, c: number, u: number, v: number): Vec3 => {
  const w = 1 - u - v;
  return normalize([0, 1, 2].map((k) => nor[a * 3 + k] * w + nor[b * 3 + k] * u + nor[c * 3 + k] * v));
};

export interface SocketPlace {
  /** 0 front, 90 the viewer's right, 180 back */
  az?: number;
  /** elevation seen from the centre, 90 = top */
  el?: number;
  /** height, 0..1 of the host, instead of an elevation */
  y?: number;
}

/** Finds a point on the skin of a host. */
export function socket(patches: readonly Patch[], { az = 0, el, y }: SocketPlace): SurfacePoint {
  const { centre, low, high } = boundsOf(patches);
  const a = radians(az);
  const e = radians(el ?? 0);
  const direction: Vec3 =
    y === undefined
      ? [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]
      : [Math.sin(a), 0, Math.cos(a)];
  const from: Vec3 = y === undefined ? centre : [centre[0], lerp(low[1], high[1], y), centre[2]];
  const far = length(subtract(high, low)) * 1.5;
  const hit = raycast(patches, add(from, direction, far), [-direction[0], -direction[1], -direction[2]]);
  return hit ?? { point: add(from, direction, 0.3), normal: direction };
}

interface FlatTriangle {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  cx: number;
  cy: number;
  az: number;
  bz: number;
  cz: number;
  area: number;
  a: number;
  b: number;
  c: number;
  normals: Float32Array;
}

const BINS = 10;

/**
 * Projects flat stickers onto a host skin. Collects the host triangles that face the projector once and
 * bins them, so that each of the ~100 sticker vertices is a cheap lookup.
 */
export class Projector {
  readonly x: Vec3;
  readonly y: Vec3;
  readonly z: Vec3;
  readonly centre: readonly number[];
  readonly #radius: number;
  readonly #bins: FlatTriangle[][] = Array.from({ length: BINS * BINS }, () => []);

  /** direction points from the skin to the projector */
  constructor(patches: readonly Patch[], centre: Vec3, direction: Vec3, up: readonly number[], radius: number) {
    this.z = normalize(direction);
    this.x = normalize(cross(up, this.z));
    this.y = cross(this.z, this.x);
    this.centre = centre;
    this.#radius = radius;
    for (const patch of patches) this.#collect(patch);
  }

  #collect(patch: Patch): void {
    const { positions: pos, normals } = patch;
    const flat = new Float32Array(patch.count * 3);
    for (let i = 0; i < patch.count; i++) {
      const d = [
        pos[i * 3] - this.centre[0],
        pos[i * 3 + 1] - this.centre[1],
        pos[i * 3 + 2] - this.centre[2],
      ];
      flat[i * 3] = dot(d, this.x);
      flat[i * 3 + 1] = dot(d, this.y);
      flat[i * 3 + 2] = dot(d, this.z);
    }
    const R = this.#radius;
    const cell = (v: number) => Math.floor(((v + R) / (2 * R)) * BINS);
    patch.eachTriangle((a, b, c) => {
      const [ax, ay, bx, by, cx, cy] = [a, b, c].flatMap((k) => [flat[k * 3], flat[k * 3 + 1]]);
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (area <= 1e-10) return;
      const x0 = Math.min(ax, bx, cx);
      const x1 = Math.max(ax, bx, cx);
      const y0 = Math.min(ay, by, cy);
      const y1 = Math.max(ay, by, cy);
      if (x1 < -R || x0 > R || y1 < -R || y0 > R) return;
      const [az, bz, cz] = [flat[a * 3 + 2], flat[b * 3 + 2], flat[c * 3 + 2]];
      const triangle: FlatTriangle = { ax, ay, bx, by, cx, cy, az, bz, cz, area, a, b, c, normals };
      for (let j = Math.max(0, cell(y0)); j <= Math.min(BINS - 1, cell(y1)); j++) {
        for (let i = Math.max(0, cell(x0)); i <= Math.min(BINS - 1, cell(x1)); i++) {
          this.#bins[j * BINS + i].push(triangle);
        }
      }
    });
  }

  /** Skin point under sticker coordinates (x, y), or null when the ray misses. */
  hit(x: number, y: number): (SurfacePoint & { z: number }) | null {
    const R = this.#radius;
    const i = clamp(Math.floor(((x + R) / (2 * R)) * BINS), 0, BINS - 1);
    const j = clamp(Math.floor(((y + R) / (2 * R)) * BINS), 0, BINS - 1);
    let best: { t: FlatTriangle; u: number; v: number } | null = null;
    let nearest = -Infinity;
    for (const t of this.#bins[j * BINS + i]) {
      const u = ((x - t.ax) * (t.cy - t.ay) - (t.cx - t.ax) * (y - t.ay)) / t.area;
      const v = ((t.bx - t.ax) * (y - t.ay) - (x - t.ax) * (t.by - t.ay)) / t.area;
      if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
      const z = t.az * (1 - u - v) + t.bz * u + t.cz * v;
      if (z > nearest) {
        nearest = z;
        best = { t, u, v };
      }
    }
    if (!best) return null;
    const { t, u, v } = best;
    return {
      point: add(add(add(this.centre, this.x, x), this.y, y), this.z, nearest),
      normal: blendNormal(t.normals, t.a, t.b, t.c, u, v),
      z: nearest,
    };
  }
}

export interface StickerPlace {
  at: Vec3;
  direction: Vec3;
  up?: readonly number[];
  w: number;
  h: number;
  /** degrees */
  roll?: number;
  /** distance from the skin */
  lift?: number;
  /** extra height in the middle (glass eyes) */
  dome?: number;
  res?: number;
}

/** Sticker: a small grid glued to the host, w and h in world units. */
export function sticker(patches: readonly Patch[], place: StickerPlace): Patch {
  const { at, direction, up = [0, 1, 0], w, h, roll = 0, lift = 0.006, dome = 0, res = 9 } = place;
  const R = Math.hypot(w, h) / 2 + 0.02;
  const projector = new Projector(patches, at, direction, up, R);
  const cells = (side: number) => Math.max(3, Math.round(res * Math.min(1.4, side / Math.max(w, h) + 0.25)));
  const columns = cells(w);
  const rows = cells(h);
  const us = Array.from({ length: columns + 1 }, (_, i) => i / columns);
  const vs = Array.from({ length: rows + 1 }, (_, i) => i / rows);
  const patch = new Patch(us, vs, { wrapU: false });
  // fades out where the sticker leaves the silhouette
  const alpha = new Float32Array(patch.count).fill(1);
  const c = Math.cos(radians(roll));
  const s = Math.sin(radians(roll));
  const plane = projector.hit(0, 0) ?? { point: at, normal: normalize(direction), z: 0 };
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      const a = us[i] * 2 - 1;
      const b = vs[j] * 2 - 1;
      const px = ((a * w) / 2) * c - ((b * h) / 2) * s;
      const py = ((a * w) / 2) * s + ((b * h) / 2) * c;
      const hit = projector.hit(px, py);
      const normal = hit?.normal ?? plane.normal;
      const z = hit ? Math.max(hit.z, plane.z - R * 1.4) : plane.z - R * 0.5;
      const k = j * (columns + 1) + i;
      if (z !== hit?.z) alpha[k] = 0;
      const middle = Math.max(0, 1 - (a * a + b * b) / 0.62);
      const base = add(add(add(projector.centre, projector.x, px), projector.y, py), projector.z, z);
      const [x, y, zz] = add(base, normal, lift + dome * middle ** 0.7);
      patch.set(i, j, x, y, zz);
      if (dome > 0) {
        // glassy bulge: tilt the normal outwards towards the rim
        const outwards = add(add([0, 0, 0], projector.x, a * c - b * s), projector.y, a * s + b * c);
        patch.normals.set(normalize(add(normal, outwards, 0.55)), k * 3);
      } else patch.normals.set(normal, k * 3);
    }
  }
  patch.alpha = alpha;
  return patch;
}
