/** Cuts areas with holes into triangles. */

import earcut from 'earcut';
import { hypot } from '../geometry/lines.ts';

/** x, y, x, y... of the outline and its holes. Returns point numbers, three per triangle, counter-clockwise. */
export function triangulate(points: readonly number[], holes: readonly number[] = []): number[] {
  const cut = earcut(points as number[], holes as number[], 2);
  const out: number[] = [];
  for (let k = 0; k < cut.length; k += 3) {
    const [a, b, c] = [cut[k]!, cut[k + 1]!, cut[k + 2]!];
    const turn = turnOf(points, a, b, c);
    if (turn > 0) out.push(a, b, c);
    else if (turn < 0) out.push(a, c, b);
  }
  return out;
}

/** Positive when a, b, c turn to the left. */
const turnOf = (p: readonly number[], a: number, b: number, c: number): number =>
  (p[b * 2]! - p[a * 2]!) * (p[c * 2 + 1]! - p[a * 2 + 1]!) - (p[b * 2 + 1]! - p[a * 2 + 1]!) * (p[c * 2]! - p[a * 2]!);

/**
 * A slope between two lines needs triangles that reach from one line to the other. A triangle with all its corners on
 * the same line would be a flat spot in the middle of the slope: it swaps its long side with its neighbour.
 * `side` tells the line of every point (0 or 1, anything else = neither). Changes `t`.
 */
export function crossOver(t: number[], points: readonly number[], side: readonly number[]): void {
  const level = (k: number): boolean =>
    side[t[k]!]! >= 0 && side[t[k]!] === side[t[k + 1]!] && side[t[k]!] === side[t[k + 2]!];
  let flat: number[] = [];
  for (let k = 0; k < t.length; k += 3) if (level(k)) flat.push(k);
  if (!flat.length) return;

  const n = side.length;
  /** Direction of a side of a triangle -> where that side starts in `t`. The neighbour has the opposite direction. */
  const sides = new Map<number, number>();
  const know = (k: number): void => {
    for (let i = 0; i < 3; i++) sides.set(t[k + i]! * n + t[k + ((i + 1) % 3)]!, k + i);
  };
  for (let k = 0; k < t.length; k += 3) know(k);

  for (let before = Number.POSITIVE_INFINITY; flat.length && flat.length < before; ) {
    before = flat.length;
    const still: number[] = [];
    for (const k of flat) {
      let shortest = Number.POSITIVE_INFINITY;
      let swap: [u: number, v: number, w: number, x: number, other: number] | null = null;
      for (let i = 0; i < 3; i++) {
        const [u, v, w] = [t[k + i]!, t[k + ((i + 1) % 3)]!, t[k + ((i + 2) % 3)]!];
        const at = sides.get(v * n + u);
        if (at === undefined) continue;
        const other = at - (at % 3);
        const x = t[other + ((at - other + 2) % 3)]!;
        if (side[x] === side[w]) continue;
        // the four points have to form a convex shape
        if (turnOf(points, w, u, x) <= 0 || turnOf(points, x, v, w) <= 0) continue;
        const length = hypot(points[x * 2]! - points[w * 2]!, points[x * 2 + 1]! - points[w * 2 + 1]!);
        if (length < shortest) {
          shortest = length;
          swap = [u, v, w, x, other];
        }
      }
      if (!swap) {
        still.push(k);
        continue;
      }
      const [u, v, w, x, other] = swap;
      sides.delete(u * n + v);
      sides.delete(v * n + u);
      [t[k], t[k + 1], t[k + 2]] = [w, u, x];
      [t[other], t[other + 1], t[other + 2]] = [x, v, w];
      know(k);
      know(other);
    }
    // a neighbour that was flat itself may have changed in the meantime
    flat = still.filter(level);
  }
}
