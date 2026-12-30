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
  /** Rounding of the points of a star, gear or burst. */
  blunt?: number;
  belly?: number;
  petals?: number;
  notch?: number;
  mid?: number;
  seed?: number;
  puffs?: number;
  teeth?: number;
  /** Puzzle: top, right, bottom, left; 1 = knob, -1 = hole for one, 0 = straight. */
  knobs?: number[];
  [option: string]: unknown;
}

const DENSE = 240;
const polar = (fn: (angle: number) => Point2): Point2[] => range(DENSE).map((i) => fn((i / DENSE) * TAU));

/** Points that lie on each other have no direction between them: only the first of them counts. */
export const distinct = (points: readonly Point2[]): Point2[] =>
  points.filter(([x, y], i) => {
    const [bx, by] = points[(i + points.length - 1) % points.length];
    return Math.hypot(x - bx, y - by) > 1e-6;
  });

/** Rounds the corners of a polygon with quadratic arcs. A third number in a point overrides the radius. */
export function roundPolygon(corners: readonly Point2[], radius: number): Point2[] {
  const out: Point2[] = [];
  const points = distinct(corners);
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

/** Points on a circle, angles in degrees. */
const arcOf = (x: number, y: number, r: number, from: number, to: number, n: number): Point2[] =>
  range(n).map((i) => {
    const a = ((from + ((to - from) * i) / (n - 1)) * Math.PI) / 180;
    return [x + r * Math.cos(a), y + r * Math.sin(a)];
  });

/** The right side of a jigsaw piece from bottom to top: a corner and a round head on a narrow neck, or a hole for one. */
function puzzleSide(knob: number): Point2[] {
  const corner = arcOf(0.26, -0.26, 0.04, -90, 0, 7);
  if (!knob) return corner;
  const head = [
    ...arcOf(0.026, -0.08, 0.026, 180, 43.6, 9),
    ...arcOf(0.11, 0, 0.09, -136.4, 136.4, 25).slice(1, -1),
    ...arcOf(0.026, 0.08, 0.026, -43.6, -180, 9),
  ];
  return [...corner, ...head.map(([out, along]) => [0.3 + out * Math.sign(knob), along])];
}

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
  star: ({ points = 5, inner = 0.52, blunt = 0.1 }) =>
    roundPolygon(
      range(points * 2).map((i) => {
        const a = Math.PI / 2 + (i * Math.PI) / points;
        const r = i % 2 ? 0.5 * inner : 0.5;
        return [Math.cos(a) * r, Math.sin(a) * r];
      }),
      blunt,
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
  petal: () =>
    polar((a) => {
      const y = Math.sin(a);
      const t = (y + 1) / 2;
      const w = (1 - Math.abs(y) ** 2.6) ** 0.5 * (0.46 + 0.54 * t ** 0.9);
      return [Math.sign(Math.cos(a)) * w * 0.5 * Math.min(1, Math.abs(Math.cos(a)) * 2.4 + 0.0001), y * 0.5];
    }),
  egg: () => polar((a) => [Math.cos(a) * 0.5 * (1 - 0.14 * Math.sin(a)), Math.sin(a) * 0.5]),
  pear: () =>
    polar((a) => {
      const y = Math.sin(a);
      return [Math.cos(a) * (0.36 - 0.17 * Math.sin(y * 1.5)) * 0.95, y * 0.5];
    }),
  /** sun ray, thorn, dinosaur plate: wide below, pointed above */
  ray: () =>
    symmetric(
      [
        [0.42, -0.5, 0.1],
        [0.3, -0.1, 0.3],
        [0, 0.5, 0.08],
      ],
      0.1,
    ),
  plate: () =>
    symmetric(
      [
        [0.34, -0.5, 0.06],
        [0.5, -0.02, 0.24],
        [0, 0.5, 0.14],
      ],
      0.1,
    ),
  feather: () =>
    polar((a) => {
      const y = Math.sin(a);
      const t = (y + 1) / 2;
      const side = Math.sign(Math.cos(a)) || 1;
      const w = Math.max(0, 1 - Math.abs(y) ** 2.4) ** 0.5 * (0.62 + 0.38 * t);
      // two splits in the vane
      const split = (at: number, s: number) => (side === s ? 0.2 * Math.max(0, 1 - Math.abs(t - at) / 0.045) : 0);
      return [
        side * w * 0.5 * (1 - split(0.36, 1) - split(0.55, -1)) * Math.min(1, Math.abs(Math.cos(a)) * 3),
        y * 0.5,
      ];
    }),
  /** scallop, hinge at the bottom */
  shell: ({ petals = 11 }) =>
    polar((a) => {
      const down = Math.max(0, -Math.sin(a));
      const rim = 0.44 + 0.03 * Math.abs(Math.cos((a * petals) / 2 + Math.PI / 2)) ** 0.7;
      const r = rim * (1 - 0.34 * down ** 1.4) + (down > 0.93 ? 0.05 : 0);
      return [Math.cos(a) * r * 1.06, Math.sin(a) * r * (down ? 1.24 : 1) + 0.03];
    }),
  gear: ({ points = 9, inner = 0.8, blunt = 0.03 }) => {
    const step = TAU / points;
    return roundPolygon(
      range(points).flatMap((i) =>
        [
          [-0.3, inner],
          [-0.19, 1],
          [0.19, 1],
          [0.3, inner],
        ].map(([turn, r]) => {
          const a = Math.PI / 2 + (i + turn) * step;
          return [Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5];
        }),
      ),
      blunt,
    );
  },
  /** comic burst, sun, sticker with a zigzag edge */
  burst: ({ points = 14, inner = 0.82, blunt = 0.03 }) =>
    roundPolygon(
      range(points * 2).map((i) => {
        const a = Math.PI / 2 + (i * Math.PI) / points;
        const r = i % 2 ? 0.5 * inner : 0.5;
        return [Math.cos(a) * r, Math.sin(a) * r];
      }),
      blunt,
    ),
  /** door, window, tombstone, hood: flat below, round above */
  arch: ({ size: [w, h] }) => {
    const r = Math.min(0.5 / h, 0.5 / w) * w;
    const cap = Math.min(0.92, r / 1);
    return roundPolygon(
      [
        [0.5, -0.5, 0.04],
        ...range(13).map((i) => {
          const a = (i / 12) * Math.PI;
          return [Math.cos(a) * 0.5, 0.5 - cap + Math.sin(a) * cap, 0];
        }),
        [-0.5, -0.5, 0.04],
      ],
      0,
    );
  },
  /** slice of bread */
  bread: () =>
    symmetric(
      [
        [0.4, -0.5, 0.09],
        [0.39, 0.06, 0.05],
        [0.5, 0.24, 0.16],
        [0.4, 0.5, 0.2],
      ],
      0.1,
    ),
  /** lying drop with a tail fin */
  fish: () =>
    roundPolygon(
      [
        [-0.5, 0, 0.16],
        [-0.28, -0.3, 0.3],
        [0.06, -0.26, 0.2],
        [0.26, -0.07, 0.06],
        [0.5, -0.3, 0.08],
        [0.42, 0, 0.12],
        [0.5, 0.3, 0.08],
        [0.26, 0.07, 0.06],
        [0.06, 0.26, 0.2],
        [-0.28, 0.3, 0.3],
      ],
      0.1,
    ),
  bolt: () =>
    roundPolygon(
      [
        [0.16, 0.5],
        [-0.3, -0.04],
        [-0.03, -0.06],
        [-0.16, -0.5],
        [0.3, 0.08],
        [0.03, 0.1],
      ],
      0.05,
    ),
  arrow: () =>
    symmetric(
      [
        [0.17, -0.5, 0.05],
        [0.17, 0.02, 0.03],
        [0.48, 0.02, 0.06],
        [0, 0.5, 0.06],
      ],
      0.05,
    ),
  plus: ({ inner = 0.34 }) => {
    const k = inner / 2;
    return roundPolygon(
      [
        [0.5, -k],
        [0.5, k],
        [k, k],
        [k, 0.5],
        [-k, 0.5],
        [-k, k],
        [-0.5, k],
        [-0.5, -k],
        [-k, -k],
        [-k, -0.5],
        [k, -0.5],
        [k, -k],
      ],
      0.06,
    );
  },
  /** speech bubble with its tip at the lower left */
  bubble: () =>
    roundPolygon(
      [
        [0.5, -0.26, 0.2],
        [0.5, 0.5, 0.2],
        [-0.5, 0.5, 0.2],
        [-0.5, -0.26, 0.2],
        [-0.3, -0.27, 0.03],
        [-0.34, -0.5, 0.03],
        [-0.04, -0.27, 0.03],
      ],
      0.1,
    ),
  /** price or luggage tag */
  tag: () =>
    symmetric(
      [
        [0.4, -0.5, 0.06],
        [0.4, 0.26, 0.08],
        [0.18, 0.5, 0.06],
      ],
      0.05,
    ),
  /** mitten or hand, thumb on the viewer's right */
  mitten: () =>
    roundPolygon(
      [
        [0.2, -0.5, 0.06],
        [0.24, -0.16, 0.05],
        [0.5, 0.1, 0.12],
        [0.38, 0.24, 0.1],
        [0.2, 0.08, 0.04],
        [0.2, 0.5, 0.26],
        [-0.36, 0.5, 0.26],
        [-0.36, -0.08, 0.1],
        [-0.26, -0.5, 0.06],
      ],
      0.1,
    ),
  /** butterfly wing with two lobes, root at the lower left corner of the box */
  butterfly: () =>
    roundPolygon(
      [
        [-0.42, -0.12, 0.05],
        [-0.3, 0.2, 0.1],
        [0.1, 0.5, 0.26],
        [0.5, 0.42, 0.2],
        [0.36, 0.02, 0.12],
        [0.18, -0.06, 0.05],
        [0.34, -0.3, 0.14],
        [0.1, -0.5, 0.16],
        [-0.2, -0.36, 0.12],
      ],
      0.1,
    ),
  /** bat or dragon wing, root at the lower left */
  bat: () =>
    roundPolygon(
      [
        [-0.5, -0.32, 0.04],
        [-0.4, 0.12, 0.12],
        [-0.1, 0.5, 0.08],
        [0.5, 0.18, 0.03],
        [0.3, -0.06, 0.16],
        [0.34, -0.34, 0.03],
        [0.06, -0.22, 0.14],
        [-0.04, -0.5, 0.03],
        [-0.24, -0.26, 0.14],
      ],
      0.05,
    ),
  /** simple house front */
  house: () =>
    symmetric(
      [
        [0.4, -0.5, 0.04],
        [0.4, 0.06, 0.03],
        [0.5, 0.1, 0.05],
        [0, 0.5, 0.06],
      ],
      0.04,
    ),
  /** potato crisp, puddle, cookie, scrap of felt: round but cut by hand */
  scrap: ({ seed = 1 }) => {
    const random = randomFrom(seed);
    const [p, q, r] = [random() * TAU, random() * TAU, random() * TAU];
    return polar((a) => {
      const k = 0.43 * (1 + 0.08 * Math.sin(2 * a + p) + 0.06 * Math.sin(3 * a + q) + 0.03 * Math.sin(5 * a + r));
      return [Math.cos(a) * k, Math.sin(a) * k];
    });
  },
  /** jigsaw piece; its sides without the knobs measure 0.6, so pieces of one size fit together 0.6 of it apart */
  puzzle: ({ knobs: [top, right, bottom, left] = [1, 1, -1, -1] }) =>
    [right, top, left, bottom].flatMap((knob, quarter) =>
      puzzleSide(knob).map((point) => range(quarter).reduce(([x, y]) => [-y, x], point)),
    ),
  /** moon, paw and note are for paint only: a slab cannot follow them */
  moon: () => {
    const arc = (r: number, x: number, from: number, to: number) =>
      range(25).map((i) => {
        const a = from + ((to - from) * i) / 24;
        return [x + Math.cos(a) * r, Math.sin(a) * r];
      });
    return [...arc(0.5, 0, 1.05, TAU - 1.05), ...arc(0.44, 0.26, TAU - 1.6, 1.6)];
  },
};
