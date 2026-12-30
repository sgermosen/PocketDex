import { clamp } from './math.ts';
import type { Patch } from './patch.ts';

/**
 * Painted contact shading. The whole toy is voxelised into a tiny density grid (signed crossings
 * along z) and reduced to three levels. Every vertex looks it up along its normal. It is what
 * makes touching parts look moulded instead of glued.
 */
interface Level {
  grid: Float32Array;
  origin: number[];
  cell: number;
  n: number[];
}

export class DensityField {
  readonly #cell: number;
  readonly #levels: Level[];

  constructor(patches: readonly Patch[], { cells = 32, ground = true } = {}) {
    const low = [Infinity, Infinity, Infinity];
    const high = [-Infinity, -Infinity, -Infinity];
    for (const patch of patches) {
      const b = patch.bounds();
      for (let k = 0; k < 3; k++) {
        low[k] = Math.min(low[k], b[k]);
        high[k] = Math.max(high[k], b[k + 3]);
      }
    }
    if (ground) low[1] = Math.min(low[1], 0);
    const cell = Math.max(high[0] - low[0], high[1] - low[1], high[2] - low[2]) / cells;
    const pad = 4;
    const origin = low.map((v) => v - pad * cell);
    // divisible by four, because the grid is halved twice
    const n = [0, 1, 2].map((k) => (Math.ceil((high[k] - low[k]) / cell) + pad * 2 + 4) & ~3);
    const solid = voxelise(patches, origin, cell, n);
    if (ground) {
      const floor = Math.min(n[1], Math.floor(-origin[1] / cell));
      for (let z = 0; z < n[2]; z++) {
        for (let y = 0; y < floor; y++) solid.fill(0.55, (z * n[1] + y) * n[0], (z * n[1] + y + 1) * n[0]);
      }
    }
    this.#cell = cell;
    this.#levels = [{ grid: blur(solid, n), origin, cell, n }];
    for (let k = 0; k < 2; k++) {
      const last = this.#levels[k];
      const half = last.n.map((v) => v >> 1);
      this.#levels.push({ grid: blur(halve(last.grid, last.n, half), half), origin, cell: last.cell * 2, n: half });
    }
  }

  /** Visibility 0..1 of a skin point with a given normal. */
  visibility(px: number, py: number, pz: number, nx: number, ny: number, nz: number): number {
    const look = (level: number, distance: number) => {
      const d = this.#cell * distance;
      return sample(this.#levels[level], px + nx * d, py + ny * d, pz + nz * d);
    };
    const near = clamp((look(0, 1.5) - 0.07) * 1.25);
    const middle = clamp((look(1, 3.2) - 0.07) * 1.1);
    const far = clamp((look(2, 6.2) - 0.05) * 0.95);
    return (1 - near * 0.6) * (1 - middle * 0.58) * (1 - far * 0.5);
  }
}

/**
 * Each shape fills its own space, from where a line along z goes into it to where the same line leaves it. A shape that is open there
 * (a horn that looks to the front, half a ball) has no other side: it is a wall, and does not fill everything in front of it.
 */
function voxelise(patches: readonly Patch[], origin: number[], cell: number, [nx, ny, nz]: number[]): Float32Array {
  const grid = new Float32Array(nx * ny * nz);
  const row = nz + 1;
  const crossings = new Int8Array(nx * ny * row);
  for (const patch of patches) {
    const { positions, count } = patch;
    const q = new Float32Array(count * 3);
    for (let k = 0; k < q.length; k += 3) {
      // tiny irrational offsets avoid counting shared edges twice
      q[k] = (positions[k] - origin[0]) / cell - 0.50013;
      q[k + 1] = (positions[k + 1] - origin[1]) / cell - 0.50037;
      q[k + 2] = (positions[k + 2] - origin[2]) / cell;
    }
    const lines = new Set<number>();
    patch.eachTriangle((a, b, c) => {
      const ax = q[a * 3];
      const ay = q[a * 3 + 1];
      const bx = q[b * 3];
      const by = q[b * 3 + 1];
      const cx = q[c * 3];
      const cy = q[c * 3 + 1];
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx)));
      const x1 = Math.min(nx - 1, Math.floor(Math.max(ax, bx, cx)));
      const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy)));
      const y1 = Math.min(ny - 1, Math.floor(Math.max(ay, by, cy)));
      if (x1 < x0 || y1 < y0) return;
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (Math.abs(area) < 1e-9) return;
      const az = q[a * 3 + 2];
      const bz = q[b * 3 + 2];
      const cz = q[c * 3 + 2];
      // walking along +z: back faces enter the solid, front faces leave it
      const sign = area > 0 ? -1 : 1;
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const u = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area;
          const v = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area;
          if (u < 0 || v < 0 || u + v > 1) continue;
          const z = Math.round(az * (1 - u - v) + bz * u + cz * v);
          crossings[(y * nx + x) * row + clamp(z, 0, nz)] += sign;
          lines.add(y * nx + x);
        }
      }
    });
    for (const line of lines) {
      const fill = (from: number, to: number) => {
        for (let z = from; z < to; z++) grid[z * nx * ny + line] = 1;
      };
      const entered: number[] = [];
      for (let z = 0; z <= nz; z++) {
        const change = crossings[line * row + z];
        for (let k = 0; k < change; k++) entered.push(z);
        for (let k = 0; k > change; k--) fill(entered.pop() ?? Math.max(0, z - 1), z);
        crossings[line * row + z] = 0;
      }
      for (const z of entered) fill(z, Math.min(nz, z + 1));
    }
  }
  return grid;
}

/** One separable [1 2 1] pass. */
function blur(source: Float32Array, [nx, ny, nz]: number[]): Float32Array {
  let from = source;
  for (const [stride, count] of [
    [1, nx],
    [nx, ny],
    [nx * ny, nz],
  ]) {
    const to = new Float32Array(source.length);
    const block = stride * count;
    for (let start = 0; start < source.length; start += block) {
      for (let i = 0; i < stride; i++) {
        let k = start + i;
        let before = from[k];
        let here = before;
        for (let j = 0; j < count; j++, k += stride) {
          const next = j < count - 1 ? from[k + stride] : here;
          to[k] = (before + here * 2 + next) * 0.25;
          before = here;
          here = next;
        }
      }
    }
    from = to;
  }
  return from;
}

function halve(grid: Float32Array, [nx, ny]: number[], [mx, my, mz]: number[]): Float32Array {
  const out = new Float32Array(mx * my * mz);
  const sy = nx;
  const sz = nx * ny;
  let o = 0;
  for (let z = 0; z < mz; z++) {
    for (let y = 0; y < my; y++) {
      for (let x = 0; x < mx; x++) {
        const k = (z * 2 * ny + y * 2) * nx + x * 2;
        const lower = grid[k] + grid[k + 1] + grid[k + sy] + grid[k + sy + 1];
        const upper = grid[k + sz] + grid[k + sz + 1] + grid[k + sz + sy] + grid[k + sz + sy + 1];
        out[o++] = (lower + upper) * 0.125;
      }
    }
  }
  return out;
}

function sample({ grid, origin, cell, n }: Level, x: number, y: number, z: number): number {
  const [nx, ny, nz] = n;
  const fx = clamp((x - origin[0]) / cell - 0.5, 0, nx - 1.001);
  const fy = clamp((y - origin[1]) / cell - 0.5, 0, ny - 1.001);
  const fz = clamp((z - origin[2]) / cell - 0.5, 0, nz - 1.001);
  const i = Math.floor(fx);
  const j = Math.floor(fy);
  const k = Math.floor(fz);
  const u = fx - i;
  const v = fy - j;
  const w = fz - k;
  const corner = (k * ny + j) * nx + i;
  const plane = (c: number) =>
    (grid[c] * (1 - u) + grid[c + 1] * u) * (1 - v) + (grid[c + nx] * (1 - u) + grid[c + nx + 1] * u) * v;
  return plane(corner) * (1 - w) + plane(corner + nx * ny) * w;
}
