import { TAU } from './math.ts';
import { distinct, OUTLINES, type OutlineOptions, type Point2, roundPolygon } from './outline-shapes.ts';

export { OUTLINES, type OutlineOptions, type Point2 };

/** Artists may list the corners in either direction. */
function counterClockwise(points: Point2[]): Point2[] {
  const area = points.reduce((sum, [x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    return sum + x * ny - nx * y;
  }, 0);
  return area < 0 ? [...points].reverse() : points;
}

type Arms = Pick<OutlineOptions, 'points' | 'petals' | 'puffs'>;

/** Points per arm of the outlines that consist of many arms. */
const ARMS: Record<string, [number, (o: Arms) => number]> = {
  star: [4, (o) => o.points ?? 5],
  gear: [4, (o) => o.points ?? 8],
  burst: [2, (o) => o.points ?? 12],
  flower: [5, (o) => o.petals ?? 5],
  shell: [3, (o) => (o.petals ?? 5) + 2],
  cloud: [4, (o) => o.puffs ?? 5],
  puzzle: [12, () => 4],
};
const DETAILED = new Set(['spark', 'plus', 'bolt', 'fish', 'fluke', 'butterfly', 'bat', 'mitten', 'heart', 'feather']);

/** Fewer points would turn a star into a pentagon, however small it is. */
export function leastPoints(name: string | readonly Point2[], options: Arms): number {
  if (typeof name !== 'string') return Math.min(30, name.length * 2);
  const [each, count] = ARMS[name] ?? [0, () => 0];
  return Math.min(48, each ? each * count(options) : DETAILED.has(name) ? 16 : 10);
}

/** Outline as n points, spaced by arc length but denser where it turns. */
export function outline(name: string | readonly Point2[], options: OutlineOptions, n: number): Point2[] {
  let dense: Point2[];
  if (typeof name === 'string') {
    const make = OUTLINES[name];
    if (!make) throw new Error(`Unknown outline "${name}"`);
    dense = make(options);
  } else dense = roundPolygon(name, options.radius ?? 0.06);
  dense = counterClockwise(distinct(dense));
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
