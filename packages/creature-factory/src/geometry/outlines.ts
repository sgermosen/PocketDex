import { clamp, randomFrom, range, TAU } from './math.ts';

/**
 * Closed 2D outlines for slabs, loops and decals. All of them are star-shaped around the origin and
 * fit in a box of 1 x 1 (x and y in [-.5,.5]). Each returns a dense counter-clockwise polygon.
 */
export type Point2 = number[];

export interface OutlineOptions {
  size: number[];
  radius?: number;
  pinch?: number;
  points?: number;
  inner?: number;
  soft?: number;
  belly?: number;
  petals?: number;
  notch?: number;
  mid?: number;
  seed?: number;
  puffs?: number;
  teeth?: number;
  [option: string]: unknown;
}

const DENSE = 240;
const polar = (fn: (angle: number) => Point2): Point2[] => range(DENSE).map((i) => fn((i / DENSE) * TAU));

/** Rounds the corners of a polygon with quadratic arcs. A third number in a point overrides the radius. */
export function roundPolygon(points: readonly Point2[], radius: number): Point2[] {
  const out: Point2[] = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const before = points[(i + n - 1) % n];
    const corner = points[i];
    const after = points[(i + 1) % n];
    const a = [before[0] - corner[0], before[1] - corner[1]];
    const b = [after[0] - corner[0], after[1] - corner[1]];
    const la = Math.hypot(a[0], a[1]);
    const lb = Math.hypot(b[0], b[1]);
    const d = Math.min(corner[2] ?? radius, la * 0.48, lb * 0.48);
    const start = [corner[0] + (a[0] / la) * d, corner[1] + (a[1] / la) * d];
    const end = [corner[0] + (b[0] / lb) * d, corner[1] + (b[1] / lb) * d];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      const w = 1 - t;
      out.push([
        w * w * start[0] + 2 * w * t * corner[0] + t * t * end[0],
        w * w * start[1] + 2 * w * t * corner[1] + t * t * end[1],
      ]);
    }
  }
  return out;
}

/** Mirrors the right half of a symmetric shape, given from the bottom to the top. */
const symmetric = (right: readonly Point2[], radius: number): Point2[] => {
  const left = right
    .filter((p) => Math.abs(p[0]) > 1e-6)
    .map((p) => [-p[0], ...p.slice(1)])
    .reverse();
  return roundPolygon([...right, ...left], radius);
};

export const OUTLINES: Record<string, (options: OutlineOptions) => Point2[]> = {
  circle: () => polar((a) => [Math.cos(a) / 2, Math.sin(a) / 2]),
  /** corner radius is absolute, so it is built in world size and normalised afterwards */
  rect: ({ size: [w, h], radius }) =>
    roundPolygon(
      [
        [w / 2, -h / 2],
        [w / 2, h / 2],
        [-w / 2, h / 2],
        [-w / 2, -h / 2],
      ],
      Math.min(radius ?? 0.08, Math.min(w, h) / 2) * 1.6,
    ).map(([x, y]) => [x / w, y / h]),
  cushion: ({ pinch = 0.16 }) =>
    polar((a) => {
      const c = Math.cos(a);
      const s = Math.sin(a);
      const k = Math.max(Math.abs(c), Math.abs(s));
      const x = c / k;
      const y = s / k;
      return [x * 0.5 * (1 - pinch * (1 - y * y)), y * 0.5 * (1 - pinch * (1 - x * x))];
    }),
  heart: () =>
    polar((a) => {
      const t = a + Math.PI;
      const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      return [(-16 * Math.sin(t) ** 3) / 34, (y + 2.4) / 30];
    }),
  star: ({ points = 5, inner = 0.52, soft = 0.1 }) =>
    roundPolygon(
      range(points * 2).map((i) => {
        const a = Math.PI / 2 + (i * Math.PI) / points;
        const r = i % 2 ? 0.5 * inner : 0.5;
        return [Math.cos(a) * r, Math.sin(a) * r];
      }),
      soft,
    ),
  leaf: ({ belly = 0.12 }) =>
    polar((a) => {
      const y = Math.sin(a);
      const w = (1 - Math.abs(y) ** 1.6) ** 0.9 * (1 - belly * y);
      return [Math.sign(Math.cos(a)) * w * 0.5 * Math.min(1, Math.abs(Math.cos(a)) * 3 + 0.0001), y * 0.5];
    }),
  drop: () =>
    polar((a) => {
      const y = Math.sin(a);
      return [Math.cos(a) * clamp((1 - y) / 2) ** 0.55 * 0.62, y * 0.5];
    }),
  flower: ({ petals = 5, notch = 0.24 }) =>
    polar((a) => {
      const r = 0.5 * (1 - notch + notch * Math.abs(Math.cos((a * petals) / 2)) ** 0.65);
      return [Math.cos(a + Math.PI / 2) * r, Math.sin(a + Math.PI / 2) * r];
    }),
  /** whale fluke, stalk at the bottom centre */
  fluke: () =>
    symmetric(
      [
        [0.07, -0.42, 0.05],
        [0.1, -0.12, 0.12],
        [0.36, 0.04, 0.16],
        [0.5, 0.34, 0.07],
        [0.24, 0.3, 0.16],
        [0, 0.12, 0.05],
      ],
      0.1,
    ),
  /** rounded insect wing: narrow root at the bottom, full tip at the top */
  wing: () =>
    polar((a) => {
      const y = Math.sin(a);
      const t = (y + 1) / 2;
      const w = Math.max(0, 1 - Math.abs(y) ** 2.2) ** 0.5 * (0.34 + 0.66 * t ** 0.8);
      return [Math.sign(Math.cos(a)) * w * 0.52 * (Math.cos(a) > 0 ? 1.06 : 0.94), y * 0.5];
    }),
  diamond: ({ mid = 0.12, radius = 0.05 }) =>
    roundPolygon(
      [
        [0.5, mid],
        [0, 0.5],
        [-0.5, mid],
        [0, -0.5],
      ],
      radius,
    ),
  shield: () =>
    symmetric(
      [
        [0, -0.5, 0.12],
        [0.44, -0.08, 0.3],
        [0.46, 0.44, 0.1],
        [0, 0.5, 0.2],
      ],
      0.1,
    ),
  cloud: ({ seed = 3, puffs = 6 }) => {
    const phase = randomFrom(seed)() * TAU;
    return polar((a) => {
      const r = 0.42 + 0.08 * Math.abs(Math.sin((a * puffs) / 2 + phase));
      return [Math.cos(a) * r * 1.1, Math.sin(a) * r * 0.85];
    });
  },
  /** four-pointed twinkle, the family signature of the game */
  spark: () =>
    polar((a) => {
      const k = 0.62;
      const r = 0.5 * (Math.abs(Math.cos(a)) ** k + Math.abs(Math.sin(a)) ** k) ** (-1 / k);
      return [Math.cos(a) * r, Math.sin(a) * r];
    }),
};

/** Outline as n points, spaced by arc length but denser where it turns. */
export function outline(name: string | readonly Point2[], options: OutlineOptions, n: number): Point2[] {
  let dense: Point2[];
  if (typeof name === 'string') {
    const make = OUTLINES[name];
    if (!make) throw new Error(`Unknown outline "${name}"`);
    dense = make(options);
  } else dense = roundPolygon(name, options.radius ?? 0.06);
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
