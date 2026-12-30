import { applyDirection, applyPoint, type Frame, normalize, type Vec3 } from './math.ts';

export interface PatchOptions {
  wrapU?: boolean;
  wrapV?: boolean;
  /** The first / last row is a single point (the end of a ball). */
  poleA?: boolean;
  poleB?: boolean;
}

/** Lowest x, y, z and highest x, y, z. */
export type Bounds = [number, number, number, number, number, number];

/**
 * A Patch is a rectangular grid of points bent into a surface: every shape of the kit (ball, lathe,
 * tube, slab, sheet...) is one Patch. Grids keep the code tiny: normals, texture coordinates,
 * mirroring, surface lookups and skinning are written once here and work for every shape.
 *
 * u runs around the shape (0.5 = the side that faces the viewer), v runs along it.
 */
export class Patch {
  readonly us: number[];
  readonly vs: number[];
  readonly columns: number;
  readonly rows: number;
  readonly wrapU: boolean;
  readonly wrapV: boolean;
  readonly poleA: boolean;
  readonly poleB: boolean;
  /** Winding is reversed (mirrored parts). */
  flip = false;
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  /** 1 at the bottom of a groove: painted a little darker. */
  valley?: Float32Array;
  /** Texture is projected from the front instead of wrapped around. */
  planar = false;
  /** Size of the texture of planar parts in world units. */
  window?: [number, number];
  /** First row of the back of a flat part, and the rows that belong to its edge. */
  backFrom?: number;
  edge?: [from: number, to: number];
  /** Opacity per point, used by stickers that hang over an edge. */
  alpha?: Float32Array;
  /**
   * Last row of the front face and first row of the back face of a flat part whose inner points fall together
   * in the corners of its outline; such points take their normals from the triangles around them.
   */
  fans?: [front: number, back: number];

  constructor(us: number[], vs: number[], options: PatchOptions = {}) {
    this.us = us;
    this.vs = vs;
    this.columns = us.length;
    this.rows = vs.length;
    this.wrapU = options.wrapU ?? true;
    this.wrapV = options.wrapV ?? false;
    this.poleA = options.poleA ?? false;
    this.poleB = options.poleB ?? false;
    const n = this.columns * this.rows;
    this.positions = new Float32Array(n * 3);
    this.normals = new Float32Array(n * 3);
    this.uvs = new Float32Array(n * 2);
    for (let j = 0, k = 0; j < this.rows; j++) {
      for (let i = 0; i < this.columns; i++, k++) {
        this.uvs[k * 2] = us[i];
        this.uvs[k * 2 + 1] = vs[j];
      }
    }
  }

  get count(): number {
    return this.columns * this.rows;
  }

  /** Number of triangles after dropping the degenerate ones at the poles. */
  get triangles(): number {
    if (this.fans) {
      let count = 0;
      this.eachTriangle(() => count++);
      return count;
    }
    return (this.columns - 1) * ((this.rows - 1) * 2 - (this.poleA ? 1 : 0) - (this.poleB ? 1 : 0));
  }

  set(i: number, j: number, x: number, y: number, z: number): void {
    const k = (j * this.columns + i) * 3;
    this.positions[k] = x;
    this.positions[k + 1] = y;
    this.positions[k + 2] = z;
  }

  /** Apply fn(x, y, z, out) to every point. */
  eachPoint(fn: (x: number, y: number, z: number, out: Vec3) => void): this {
    const p = this.positions;
    const out: Vec3 = [0, 0, 0];
    for (let k = 0; k < p.length; k += 3) {
      fn(p[k], p[k + 1], p[k + 2], out);
      p[k] = out[0];
      p[k + 1] = out[1];
      p[k + 2] = out[2];
    }
    return this;
  }

  transform(m: Frame): this {
    this.eachPoint((x, y, z, out) => {
      out[0] = m[0] * x + m[3] * y + m[6] * z + m[9];
      out[1] = m[1] * x + m[4] * y + m[7] * z + m[10];
      out[2] = m[2] * x + m[5] * y + m[8] * z + m[11];
    });
    if (this.window) {
      this.window = [this.window[0] * Math.hypot(m[0], m[1], m[2]), this.window[1] * Math.hypot(m[3], m[4], m[5])];
    }
    const determinant =
      m[0] * (m[4] * m[8] - m[7] * m[5]) - m[3] * (m[1] * m[8] - m[7] * m[2]) + m[6] * (m[1] * m[5] - m[4] * m[2]);
    if (determinant < 0) this.flip = !this.flip;
    return this;
  }

  bounds(): Bounds {
    const b: Bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    const p = this.positions;
    for (let k = 0; k < p.length; k += 3) {
      for (let axis = 0; axis < 3; axis++) {
        if (p[k + axis] < b[axis]) b[axis] = p[k + axis];
        if (p[k + axis] > b[axis + 3]) b[axis + 3] = p[k + axis];
      }
    }
    return b;
  }

  /** Smooth normals from central differences on the grid. */
  computeNormals(): this {
    const { columns, rows, positions: pos, normals: nor } = this;
    const last = columns - 1;
    const sign = this.flip ? -1 : 1;
    for (let j = 0; j < rows; j++) {
      let a = j > 0 ? j - 1 : this.wrapV ? rows - 2 : 0;
      let b = j < rows - 1 ? j + 1 : this.wrapV ? 1 : rows - 1;
      if (a > 0 && a < j && this.#sameRow(a, j)) a--;
      if (b < rows - 1 && b > j && this.#sameRow(b, j)) b++;
      for (let i = 0; i < columns; i++) {
        const l = i > 0 ? i - 1 : this.wrapU ? last - 1 : 0;
        const r = i < last ? i + 1 : this.wrapU ? 1 : last;
        const L = (j * columns + l) * 3;
        const R = (j * columns + r) * 3;
        const A = (a * columns + i) * 3;
        const B = (b * columns + i) * 3;
        const ux = pos[R] - pos[L];
        const uy = pos[R + 1] - pos[L + 1];
        const uz = pos[R + 2] - pos[L + 2];
        const vx = pos[B] - pos[A];
        const vy = pos[B + 1] - pos[A + 1];
        const vz = pos[B + 2] - pos[A + 2];
        const nx = uy * vz - uz * vy;
        const ny = uz * vx - ux * vz;
        const nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz);
        const k = (j * columns + i) * 3;
        const f = len > 1e-12 ? sign / len : 0;
        nor[k] = nx * f;
        nor[k + 1] = ny * f;
        nor[k + 2] = nz * f;
      }
    }
    if (this.poleA) this.#poleNormal(0, 1);
    if (this.poleB) this.#poleNormal(rows - 1, rows - 2);
    if (this.fans) {
      this.#fanNormals(0, this.fans[0]);
      this.#fanNormals(this.fans[1], rows - 1);
    }
    return this;
  }

  /** Normals of the rows from..to as the sum of the triangles of the face that meet in the same place. */
  #fanNormals(from: number, to: number): void {
    const { columns, positions: pos, normals: nor } = this;
    const key = (k: number) => `${pos[k * 3]} ${pos[k * 3 + 1]} ${pos[k * 3 + 2]}`;
    const face: { corners: number[]; area: Vec3 }[] = [];
    const whole: Vec3 = [0, 0, 0];
    this.eachTriangle((...corners) => {
      const rows = corners.map((k) => Math.floor(k / columns));
      if (Math.min(...rows) < from - 1 || Math.max(...rows) > to + 1) return;
      if (!rows.some((j) => j >= from && j <= to)) return;
      const [a, b, c] = corners.map((k) => pos.subarray(k * 3, k * 3 + 3));
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const area: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      area.forEach((x, axis) => (whole[axis] += x));
      face.push({ corners, area });
    });
    const places = new Map<string, Vec3>();
    for (const { corners, area } of face) {
      // slivers around a rounded corner may lie upside down
      const sign = area[0] * whole[0] + area[1] * whole[1] + area[2] * whole[2] < 0 ? -1 : 1;
      for (const k of corners) {
        const sum = places.get(key(k)) ?? [0, 0, 0];
        places.set(key(k), [sum[0] + area[0] * sign, sum[1] + area[1] * sign, sum[2] + area[2] * sign]);
      }
    }
    for (const [place, sum] of places) places.set(place, normalize(sum));
    const first = Math.max(0, from - 1) * columns;
    const last = Math.min(this.rows, to + 2) * columns;
    for (let k = first; k < last; k++) {
      const row = Math.floor(k / columns);
      const missing = !nor[k * 3] && !nor[k * 3 + 1] && !nor[k * 3 + 2];
      const normal = missing || (row >= from && row <= to) ? places.get(key(k)) : undefined;
      if (normal) nor.set(normal, k * 3);
    }
  }

  /** Rows are duplicated on purpose where a colour band needs a crisp edge. */
  #sameRow(a: number, b: number): boolean {
    const { columns, positions: pos } = this;
    let distance = 0;
    for (let i = 0; i < columns; i += Math.max(1, columns >> 2)) {
      for (let c = 0; c < 3; c++) {
        distance += Math.abs(pos[(a * columns + i) * 3 + c] - pos[(b * columns + i) * 3 + c]);
      }
    }
    return distance < 1e-6;
  }

  #poleNormal(row: number, from: number): void {
    const { columns, normals: nor } = this;
    let x = 0;
    let y = 0;
    let z = 0;
    for (let i = 0; i < columns - 1; i++) {
      const k = (from * columns + i) * 3;
      x += nor[k];
      y += nor[k + 1];
      z += nor[k + 2];
    }
    const l = Math.hypot(x, y, z) || 1;
    for (let i = 0; i < columns; i++) nor.set([x / l, y / l, z / l], (row * columns + i) * 3);
  }

  /**
   * World size of the texture: decides texel density and keeps round dots round. Flat parts are
   * painted through a `window` of known size, all others are measured around u and along v.
   */
  size(): { girth: number; length: number } {
    if (this.window) return { girth: this.window[0], length: this.window[1] };
    const { columns, rows, positions: pos } = this;
    const distance = (a: number, b: number) =>
      Math.hypot(pos[a] - pos[b], pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2]);
    let girth = 0;
    let len = 0;
    for (let j = 0; j < rows; j++) {
      for (let i = 1; i < columns; i++) girth += distance((j * columns + i) * 3, (j * columns + i - 1) * 3);
    }
    for (let i = 0; i < columns; i++) {
      for (let j = 1; j < rows; j++) len += distance((j * columns + i) * 3, ((j - 1) * columns + i) * 3);
    }
    return { girth: girth / rows, length: len / columns };
  }

  /** Longest way around: textures are sized by the widest row, not by the mean one. */
  widest(): number {
    if (this.window) return this.window[0];
    const { columns, rows, positions: pos } = this;
    let best = 0;
    for (let j = 0; j < rows; j++) {
      let girth = 0;
      for (let i = 1; i < columns; i++) {
        const a = (j * columns + i) * 3;
        girth += Math.hypot(pos[a] - pos[a - 3], pos[a + 1] - pos[a - 2], pos[a + 2] - pos[a - 1]);
      }
      best = Math.max(best, girth);
    }
    return best;
  }

  /** Point and normal at surface coordinates (u, v), bilinear. */
  at(u: number, v: number): { point: Vec3; normal: Vec3 } {
    const { us, vs, columns, rows, positions: pos, normals: nor } = this;
    const uu = this.wrapU ? u - Math.floor(u) : u;
    let i = 0;
    while (i < columns - 2 && us[i + 1] < uu) i++;
    let j = 0;
    while (j < rows - 2 && vs[j + 1] < v) j++;
    const fu = (uu - us[i]) / (us[i + 1] - us[i] || 1);
    const fv = (v - vs[j]) / (vs[j + 1] - vs[j] || 1);
    const a = (j * columns + i) * 3;
    const c = a + columns * 3;
    const mix = (from: Float32Array, k: number) =>
      (from[a + k] * (1 - fu) + from[a + 3 + k] * fu) * (1 - fv) + (from[c + k] * (1 - fu) + from[c + 3 + k] * fu) * fv;
    const n: Vec3 = [mix(nor, 0), mix(nor, 1), mix(nor, 2)];
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    return { point: [mix(pos, 0), mix(pos, 1), mix(pos, 2)], normal: [n[0] / l, n[1] / l, n[2] / l] };
  }

  /** Visit triangles as vertex indices with outward winding. */
  eachTriangle(visit: (a: number, b: number, c: number) => void): void {
    const { columns, rows, positions: pos } = this;
    const same = (a: number, b: number) =>
      pos[a * 3] === pos[b * 3] && pos[a * 3 + 1] === pos[b * 3 + 1] && pos[a * 3 + 2] === pos[b * 3 + 2];
    // the grid of a flat part with fans has many triangles without a surface
    const fn = !this.fans
      ? visit
      : (a: number, b: number, c: number) => {
          if (!same(a, b) && !same(b, c) && !same(c, a)) visit(a, b, c);
        };
    for (let j = 0; j < rows - 1; j++) {
      const skipA = this.poleA && j === 0;
      const skipB = this.poleB && j === rows - 2;
      for (let i = 0; i < columns - 1; i++) {
        const a = j * columns + i;
        const b = a + 1;
        const c = a + columns;
        const d = c + 1;
        if (this.flip) {
          if (!skipA) fn(a, d, b);
          if (!skipB) fn(a, c, d);
        } else {
          if (!skipA) fn(a, b, d);
          if (!skipB) fn(a, d, c);
        }
      }
    }
  }

  clone(): Patch {
    const copy = new Patch(this.us, this.vs, this);
    copy.flip = this.flip;
    copy.positions = this.positions.slice();
    copy.normals = this.normals.slice();
    copy.uvs = this.uvs.slice();
    copy.valley = this.valley;
    copy.planar = this.planar;
    copy.window = this.window;
    copy.backFrom = this.backFrom;
    copy.edge = this.edge;
    copy.alpha = this.alpha;
    copy.fans = this.fans;
    return copy;
  }

  /** The same part on the other side of a mirror (see `mirrorOf`). */
  mirrored(mirror: Frame): Patch {
    const copy = this.clone();
    const { positions, normals } = copy;
    for (let k = 0; k < positions.length; k += 3) {
      positions.set(applyPoint(mirror, positions[k], positions[k + 1], positions[k + 2]), k);
      normals.set(applyDirection(mirror, normals[k], normals[k + 1], normals[k + 2]), k);
    }
    copy.flip = !copy.flip;
    return copy;
  }
}

export function boundsOf(patches: readonly Patch[]): { low: Vec3; high: Vec3; centre: Vec3 } {
  const low: Vec3 = [Infinity, Infinity, Infinity];
  const high: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const patch of patches) {
    const b = patch.bounds();
    for (let k = 0; k < 3; k++) {
      low[k] = Math.min(low[k], b[k]);
      high[k] = Math.max(high[k], b[k + 3]);
    }
  }
  return { low, high, centre: [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2] };
}
