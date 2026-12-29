/** Seven paper lanterns, no two of the same shape. In the dark they sleep, lit they are awake. They hang at the middle of the upper edge. */
import type { Drawing } from '../../ui/icons/draw.ts';
import { box, drop, face, fill, heart, inside, oval, poly, solid, star, stroke, T, tone } from '../../ui/icons/draw.ts';
import { mix } from '../../ui/theme/colour-math.ts';

export const LANTERNS = ['round', 'star', 'box', 'heart', 'drop', 'moon', 'house'] as const;
export type Lantern = (typeof LANTERNS)[number];

interface Shape {
  paper: string;
  colour: string;
  /** Middle of the face, and how far the eyes are from it. */
  face: readonly [x: number, y: number, w: number];
  /** Folds of the paper. */
  folds: string;
  /** Where the tassel hangs. */
  foot: readonly [x: number, y: number];
  /** Parts of wood, over the paper. */
  wood?: readonly string[];
  /** Where the cord ends. */
  top: number;
}

const ray = (degrees: number, from: number, to: number): string => {
  const a = (degrees * Math.PI) / 180;
  const at = (r: number): string => `${24 + Math.cos(a) * r} ${25.4 + Math.sin(a) * r}`;
  return `M${at(from)}L${at(to)}`;
};

const SHAPES: Record<Lantern, Shape> = {
  round: {
    paper: oval(24, 25.6, 17.4, 14.6),
    colour: '#ffc02e',
    face: [24, 25.4, 5.2],
    folds: 'M16 13C9.4 20 9.4 31 16 38.2M32 13C38.6 20 38.6 31 32 38.2',
    foot: [24, 41.6],
    wood: [box(16.6, 8, 14.8, 5, 2), box(17.6, 38, 12.8, 4.2, 1.8)],
    top: 8,
  },
  star: {
    paper: star(24, 26, 19.6, 11, 5, 3.4),
    colour: '#ffe45c',
    face: [24, 25.4, 4.6],
    folds: [-90, -18, 54, 126, 198].map((turn) => ray(turn, 11, 17)).join(''),
    foot: [24, 37.4],
    top: 8,
  },
  box: {
    paper: box(9.4, 10.4, 29.2, 29, 3),
    colour: '#ff9440',
    face: [24, 25, 5.2],
    folds: 'M14.6 14V36M33.4 14V36',
    foot: [24, 41],
    wood: [box(7, 8.4, 34, 5, 2.2), box(7, 36.6, 34, 5, 2.2)],
    top: 8.4,
  },
  heart: {
    paper: heart(24, 25.6, 36, 32.4),
    colour: '#ff86ad',
    face: [24, 23.6, 5.2],
    folds: 'M12 15.4Q9.6 22 14.4 29.4M36 15.4Q38.4 22 33.6 29.4',
    foot: [24, 41.2],
    top: 14.6,
  },
  drop: {
    paper: drop(24, 6.6, 14.4, 41),
    colour: '#72d6ee',
    face: [24, 27.4, 5],
    folds: 'M19.4 17.4Q13 25 16.6 36.4M28.6 17.4Q35 25 31.4 36.4',
    foot: [24, 41],
    top: 8,
  },
  moon: {
    paper: 'M27.48 9.12A16.5 16.5 0 1 0 38.6 30.36A12 12 0 0 1 27.48 9.12Z',
    colour: '#d9c8ff',
    face: [15.4, 26.4, 3.9],
    folds: 'M22 13.4Q17.4 16 15.4 19.6M20.4 37Q26 38.6 30.6 36',
    foot: [23, 41.5],
    top: 10.6,
  },
  house: {
    paper: box(9.6, 20.6, 28.8, 20.4, 3),
    colour: '#b4dc58',
    face: [24, 30.6, 4.9],
    folds: 'M14.2 26V38M33.8 26V38',
    foot: [24, 41],
    wood: [
      poly(
        [
          [24, 7],
          [42.4, 22.6],
          [5.6, 22.6],
        ],
        3.4,
      ),
    ],
    top: 8,
  },
};

/** Paper in the light of the moon. */
const NIGHT = '#6d74b4';
const NIGHT_RIM = '#25265c';
const EYES = '#2b2540';

const asleep = ([cx, cy, w]: Shape['face'], ink: string): Drawing => [
  ...stroke(
    [-1, 1].map((side) => `M${cx + side * w - w * 0.42} ${cy}q${w * 0.42} ${w * 0.5} ${w * 0.84} 0`).join(''),
    ink,
    w * 0.3,
  ),
  ...stroke(`M${cx - w * 0.26} ${cy + w * 0.72}q${w * 0.26} ${w * 0.14} ${w * 0.52} 0`, ink, w * 0.26),
];

function lantern({ paper, colour, face: at, folds, foot, wood = [], top }: Shape, lit: boolean): Drawing {
  const own = lit ? tone(colour) : tone(mix(colour, NIGHT, 0.62), { rim: NIGHT_RIM });
  const timber = lit ? T.wood : tone(mix(T.wood.base, NIGHT, 0.62), { rim: NIGHT_RIM });
  const wool = lit ? T.berry : tone(mix(T.berry.base, NIGHT, 0.6), { rim: NIGHT_RIM });
  const [cx, cy, w] = at;
  return [
    ...stroke(`M24 0V${top + 1}`, lit ? '#6b3d1c' : NIGHT_RIM, 2),
    // a tassel of wool
    ...solid(
      `M${foot[0] - 1} ${foot[1] + 1.6}L${foot[0] - 2.7} ${foot[1] + 5.4}H${foot[0] + 2.7}L${foot[0] + 1} ${foot[1] + 1.6}Z`,
      wool,
      { rim: 1.3, depth: 0.7 },
    ),
    ...solid(oval(foot[0], foot[1] + 0.9, 1.7), wool, { rim: 1.3, depth: 0.6 }),
    ...solid(paper, own, { depth: 3 }),
    ...inside(paper, [
      ...(lit
        ? [
            ...fill(oval(cx, cy + 1, w * 3.1, w * 2.7), '#fff6cf', 0.42),
            ...fill(oval(cx, cy + 1, w * 2.3, w * 2), '#fffbe6', 0.55),
          ]
        : []),
      ...stroke(folds, own.rim, 1.3, lit ? 0.4 : 0.5),
    ]),
    ...stroke(paper, own.rim, 2.1),
    ...wood.flatMap((part) => solid(part, timber, { rim: 1.8, depth: 1.4 })),
    ...(lit
      ? [
          ...face(cx, cy, w, EYES),
          ...fill(oval(cx - w * 1.5, cy + w * 0.62, w * 0.36, w * 0.24), '#ff8f7a', 0.75),
          ...fill(oval(cx + w * 1.5, cy + w * 0.62, w * 0.36, w * 0.24), '#ff8f7a', 0.75),
        ]
      : asleep(at, '#1d1c48')),
  ];
}

const all = (lit: boolean): Record<Lantern, Drawing> =>
  Object.fromEntries(LANTERNS.map((name) => [name, lantern(SHAPES[name], lit)])) as Record<Lantern, Drawing>;

export const DARK_LANTERNS = all(false);
export const LIT_LANTERNS = all(true);
