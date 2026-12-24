import { OUTLINES } from './outline-shapes.ts';
import { TAU } from './math.ts';
import { type OutlineOptions, type Point2, roundPolygon } from './outline-shapes.ts';

export { OUTLINES, type OutlineOptions, type Point2 };

/** Artists may list the corners in either direction. */
function counterClockwise(points: readonly Point2[]): readonly Point2[] {
  const area = points.reduce((sum, [x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    return sum + x * ny - nx * y;
  }, 0);
  return area < 0 ? [...points].reverse() : points;
}

/** Outline as n points, spaced by arc length but denser where it turns. */
export function outline(name: string | readonly Point2[], options: OutlineOptions, n: number): Point2[] {
  let dense: Point2[];
  if (typeof name === 'string') {
    const make = OUTLINES[name];
    if (!make) throw new Error(`Unknown outline "${name}"`);
    dense = make(options);
  } else dense = roundPolygon(counterClockwise(name), options.radius ?? 0.06);
  const m = dense.length;
  const cost = [0];
  for (let i = 0; i < m; i++) {
    const a = dense[(i + m - 1) % m];
    const b = dense[i];
    const c = dense[(i + 1) % m];
    let turn = Math.abs(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]));
    if (turn > Math.PI) turn = TAU - turn;
    cost.push(cost[i] + Math.hypot(c[0] - b[0], c[1] - b[1]) + turn * 0.12);
  }
  const out: Point2[] = [];
  let k = 0;
  for (let i = 0; i < n; i++) {
    const target = (i / n) * cost[m];
    while (cost[k + 1] < target) k++;
    const f = (target - cost[k]) / (cost[k + 1] - cost[k] || 1);
    const a = dense[k % m];
    const b = dense[(k + 1) % m];
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return out;
}
