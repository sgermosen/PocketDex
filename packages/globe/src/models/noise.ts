/** Soft random hills between -1 and 1, the same everywhere on the globe. */
import { hash01 } from '@game/core';

const ease = (t: number): number => t * t * (3 - 2 * t);

export class Noise {
  private readonly seed: number;
  private readonly scaleM: number;
  /** Heights of the corners that were needed so far. */
  private readonly known = new Map<number, number>();

  constructor(seed: number, scaleM: number) {
    this.seed = seed;
    this.scaleM = scaleM;
  }

  private corner(i: number, j: number): number {
    const key = (i + 32768) * 65536 + j + 32768;
    let v = this.known.get(key);
    if (v === undefined) {
      v = hash01(this.seed, i, j) * 2 - 1;
      this.known.set(key, v);
    }
    return v;
  }

  at(x: number, y: number): number {
    const u = x / this.scaleM;
    const v = y / this.scaleM;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const s = ease(u - i);
    const t = ease(v - j);
    return (
      (this.corner(i, j) * (1 - s) + this.corner(i + 1, j) * s) * (1 - t) +
      (this.corner(i, j + 1) * (1 - s) + this.corner(i + 1, j + 1) * s) * t
    );
  }

  /** The same for all nodes of a square grid, much faster. Adds `weight` times the noise to `out`. */
  addTo(out: Float32Array, n: number, x0: number, y0: number, step: number, weight: number): void {
    const column = new Int32Array(n);
    const across = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const u = (x0 + i * step) / this.scaleM;
      column[i] = Math.floor(u);
      across[i] = ease(u - Math.floor(u));
    }
    for (let j = 0, k = 0; j < n; j++) {
      const v = (y0 + j * step) / this.scaleM;
      const row = Math.floor(v);
      const t = ease(v - row);
      let left = 0;
      let right = 0;
      let last = Number.NaN;
      for (let i = 0; i < n; i++, k++) {
        const c = column[i]!;
        if (c !== last) {
          left = this.corner(c, row) * (1 - t) + this.corner(c, row + 1) * t;
          right = this.corner(c + 1, row) * (1 - t) + this.corner(c + 1, row + 1) * t;
          last = c;
        }
        out[k]! += (left + (right - left) * across[i]!) * weight;
      }
    }
  }
}
