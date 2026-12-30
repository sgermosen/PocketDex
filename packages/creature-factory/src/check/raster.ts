import { boundsOf, type Patch } from '../geometry/patch.ts';

/** A tiny depth camera without perspective, for questions like "can anybody see this part?". */
export class DepthView {
  readonly size: number;
  readonly depth: Float32Array;
  /** Index of the nearest part per pixel, -1 = nothing. */
  readonly nearest: Int16Array;
  readonly #cos: number;
  readonly #sin: number;
  readonly #up: number;
  readonly #down: number;
  readonly #middle: readonly number[];
  readonly #zoom: number;

  /**
   * middle: point in the centre of the picture, extent: its height in creature units, yaw: turn of the model,
   * pitch: how far the camera looks down.
   */
  constructor(size: number, middle: readonly number[], extent: number, yaw: number, pitch = 0) {
    this.size = size;
    this.depth = new Float32Array(size * size).fill(-99);
    this.nearest = new Int16Array(size * size).fill(-1);
    this.#cos = Math.cos((yaw * Math.PI) / 180);
    this.#sin = Math.sin((yaw * Math.PI) / 180);
    this.#up = Math.cos((pitch * Math.PI) / 180);
    this.#down = Math.sin((pitch * Math.PI) / 180);
    this.#middle = middle;
    this.#zoom = size / extent;
  }

  /** Calls hit(pixel, depth) for every pixel a patch covers. */
  scan(patch: Patch, hit: (pixel: number, depth: number) => void, keep?: (corner: number) => boolean): void {
    const { size } = this;
    const { positions, count } = patch;
    const px = new Float32Array(count);
    const py = new Float32Array(count);
    const pz = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const x = positions[i * 3] - this.#middle[0];
      const y = positions[i * 3 + 1] - this.#middle[1];
      const z = positions[i * 3 + 2] - this.#middle[2];
      const near = z * this.#cos - x * this.#sin;
      px[i] = (x * this.#cos + z * this.#sin) * this.#zoom + size / 2;
      py[i] = (y * this.#up - near * this.#down) * this.#zoom + size / 2;
      pz[i] = near * this.#up + y * this.#down;
    }
    patch.eachTriangle((a, b, c) => {
      if (keep && !(keep(a) && keep(b) && keep(c))) return;
      const area = (px[b] - px[a]) * (py[c] - py[a]) - (px[c] - px[a]) * (py[b] - py[a]);
      if (Math.abs(area) < 1e-9) return;
      const x0 = Math.max(0, Math.ceil(Math.min(px[a], px[b], px[c])));
      const x1 = Math.min(size - 1, Math.floor(Math.max(px[a], px[b], px[c])));
      const y0 = Math.max(0, Math.ceil(Math.min(py[a], py[b], py[c])));
      const y1 = Math.min(size - 1, Math.floor(Math.max(py[a], py[b], py[c])));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const u = ((x - px[a]) * (py[c] - py[a]) - (px[c] - px[a]) * (y - py[a])) / area;
          const v = ((px[b] - px[a]) * (y - py[a]) - (x - px[a]) * (py[b] - py[a])) / area;
          if (u >= 0 && v >= 0 && u + v <= 1) hit(y * size + x, pz[a] + (pz[b] - pz[a]) * u + (pz[c] - pz[a]) * v);
        }
      }
    });
  }

  add(patch: Patch, index: number): void {
    this.scan(patch, (pixel, depth) => {
      if (depth <= this.depth[pixel]) return;
      this.depth[pixel] = depth;
      this.nearest[pixel] = index;
    });
  }
}

/** Looks at the middle of some patches from far enough away to see all of them. */
export function lookAt(patches: readonly Patch[], size: number, yaw: number, pitch = 0): DepthView {
  const { centre, low, high } = boundsOf(patches);
  const extent = Math.max(high[1] - low[1], Math.hypot(high[0] - low[0], high[2] - low[2])) * 1.04;
  return new DepthView(size, centre, extent, yaw, pitch);
}
