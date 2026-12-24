import type { Assembly } from '../assemble.ts';
import { boundsOf } from '../geometry/patch.ts';
import { DepthView } from './raster.ts';

/** Outline of a model from the front and from the side, at the same height for all. */
export type Silhouette = string;

const SIZE = 32;

/** Two bitmaps of 32 x 32, written as hexadecimal digits so that they fit into a JSON cache. */
export function silhouette(assembly: Assembly): Silhouette {
  const patches = assembly.pieces.map((p) => p.patch);
  const { low, high, centre } = boundsOf(patches);
  let digits = '';
  for (const yaw of [0, 90]) {
    const view = new DepthView(SIZE, centre, (high[1] - low[1]) * 1.25, yaw);
    patches.forEach((patch, i) => view.add(patch, i));
    for (let i = 0; i < view.nearest.length; i += 4) {
      const bits = [0, 1, 2, 3].reduce((sum, k) => sum | (view.nearest[i + k] >= 0 ? 1 << k : 0), 0);
      digits += bits.toString(16);
    }
  }
  return digits;
}

const BITS = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];

/** 1 = the same outline from both sides, 0 = nothing in common. */
export function likeness(a: Silhouette, b: Silhouette): number {
  const half = a.length / 2;
  return Math.min(
    ...[0, half].map((from) => {
      let [both, any] = [0, 0];
      for (let i = from; i < from + half; i++) {
        const [x, y] = [Number.parseInt(a[i], 16), Number.parseInt(b[i], 16)];
        both += BITS[x & y];
        any += BITS[x | y];
      }
      return any ? both / any : 1;
    }),
  );
}
