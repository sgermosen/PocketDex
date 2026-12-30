import { clamp, range } from '../geometry/math.ts';
import * as arg from '../look/arguments.ts';
import type { PartSpec } from '../look/types.ts';
import { bead, circle, rod } from './build.ts';
import type { Fit } from './fit.ts';
import { definePart } from './part.ts';

/** Clothes and trimmings. Whatever the recipe leaves out is measured on the figure. */

/** A place on the front of the figure, with the slope of the skin there. */
function onFront(fit: Fit, y: number, out = 0): { at: number[]; rot: number[] } {
  const x = fit.section(y).x;
  const z = (h: number) => fit.front(x, h) ?? fit.section(h).front;
  const slope = (Math.atan2(z(y - 0.05) - z(y + 0.05), 0.1) * 180) / Math.PI;
  return { at: [x, y, z(y) + out], rot: [clamp(-slope, -60, 60), 0, 0] };
}
const belly = (fit: Fit): number => (fit.bottom + Math.min(fit.face.chin, fit.neck + 0.04)) / 2;

export const tie = definePart({
  about: 'necktie with a knot',
  place: { id: 'tie', move: ['dangle', 4, 0.6] },
  args: {
    len: arg.maybe.number('length'),
    c: arg.fade('b', 'colour'),
    paint: arg.maybe.paint('paint layers'),
    mat: arg.finish('satin', 'finish'),
  },
  example: { paint: [{ p: 'stripes', c: 'b+30', n: 5, slant: 1 }] },
  make({ len, c, paint, mat, free }, fit) {
    const y = fit.neck;
    const l = len ?? clamp(y - fit.bottom - 0.05, 0.16, 0.5);
    const w = l * 0.36;
    const parts: PartSpec[] = [
      {
        shape: 'slab',
        out: [
          [0.42, 0.5, 0.05],
          [0.24, -0.5, 0.05],
          [-0.24, -0.5, 0.05],
          [-0.42, 0.5, 0.05],
        ],
        size: [w * 0.86, w * 0.66],
        depth: 0.06,
        bevel: 0.026,
        puff: [0.014, 0],
        c,
        mat,
        nu: 16,
      },
      {
        shape: 'slab',
        out: [
          [0.22, 0.5, 0.02],
          [0.5, -0.3, 0.05],
          [0, -0.5, 0.04],
          [-0.5, -0.3, 0.05],
          [-0.22, 0.5, 0.02],
        ],
        size: [w, l],
        depth: 0.034,
        bevel: 0.015,
        puff: [0.012, 0],
        at: [0, -w * 0.28 - l * 0.5, -0.004],
        c,
        paint,
        mat,
        nu: 24,
      },
    ];
    return free ? { ...onFront(fit, y, 0.012), parts } : parts;
  },
});

export const belt = definePart({
  about: 'belt around the body with a buckle; also seat belts, barrel hoops, the ribbon of a present',
  place: { id: 'belt' },
  args: {
    y: arg.maybe.number('height'),
    w: arg.number(0.085, 'width'),
    c: arg.color('b', 'colour'),
    buckle: arg.color('#eab54a', 'colour of the buckle'),
    kind: arg.choice('buckle', ['buckle', 'bow', 'knot', 'none'], 'what is in front'),
    mat: arg.finish('satin', 'finish'),
  },
  example: {},
  make({ y, w, c, buckle, kind, mat }, fit) {
    const height = y ?? belly(fit);
    const r = w * 0.5;
    const round = fit.around(height, r * 0.7);
    const front = round.front - round.at[2] + r * 0.34;
    const items: Record<string, () => PartSpec[]> = {
      buckle: () => [
        {
          shape: 'loop',
          out: 'rect',
          radius: 0.03,
          size: [w * 1.35, w * 1.35],
          r: w * 0.16,
          at: [0, 0, front + 0.006],
          c: buckle,
          mat: 'metal',
          nu: 24,
          nv: 7,
        },
        rod([0, 0, front + 0.012], [w * 0.62, 0, front + 0.018], w * 0.09, buckle, 'metal'),
      ],
      bow: () => [{ use: 'bow', size: w * 1.5, c, at: [0, 0, front + w * 0.12] }],
      knot: () => [
        bead([0, 0, front], [w * 0.52, w * 0.48, w * 0.36], c, mat),
        ...[-1, 1].map((k) => ({
          shape: 'sheet',
          w: [w * 0.5, w * 0.8],
          len: w * 2.6,
          t: 0.024,
          folds: [1, 0.008],
          at: [k * w * 0.2, -w * 0.1, front],
          rot: [-6, 0, k * 14],
          c,
          mat,
          nu: 5,
          nv: 5,
        })),
      ],
      none: () => [],
    };
    return {
      at: round.at,
      parts: [
        { shape: 'ring', R: round.R, r, asp: [0.42, 1], sec: 4, plan: round.plan, c, mat, nv: 8 },
        ...(items[kind] ?? items.buckle)(),
      ],
    };
  },
});

const COLLARS = ['ruff', 'shirt', 'jester', 'fur', 'sailor'] as const;

export const collar = definePart({
  about: 'collar around the neck',
  place: { id: 'collar' },
  args: {
    kind: arg.choice(
      'ruff',
      COLLARS,
      'ruff (pleated paper), shirt (two points), jester (points with bells), fur, sailor (cape with stripe)',
    ),
    y: arg.maybe.number('height'),
    size: arg.number(0.14, 'width'),
    c: arg.fade('#ffffff', 'colour'),
    c2: arg.maybe.color('second colour: bells, stripe, every other point'),
    mat: arg.maybe.finish('finish'),
  },
  example: { kind: 'ruff' },
  make({ kind, y, size: s, c, c2, mat }, fit) {
    const height = y ?? fit.neck;
    const round = fit.around(height, s * 0.3);
    const { R, plan } = round;
    const front = round.front - round.at[2];
    const flap = (k: number, more: Partial<PartSpec>): PartSpec => ({
      shape: 'slab',
      out: [
        [0.5, 0.5, 0.04],
        [0.5, 0.02, 0.05],
        [-0.28, -0.5, 0.05],
        [-0.5, 0.42, 0.05],
      ],
      size: [k * s * 1.5, s * 1.1],
      depth: 0.036,
      bevel: 0.016,
      at: [k * s * 0.72, -s * 0.34, front + 0.012],
      rot: [-14, k * 26, k * 6],
      c,
      mat: mat ?? 'cloth',
      nu: 18,
      ...more,
    });
    const kinds: Record<string, () => PartSpec[]> = {
      ruff: () => [
        {
          shape: 'ring',
          R: [R[0] + s * 0.42, R[1] + s * 0.42],
          r: s * 0.62,
          asp: [1, 0.44],
          plan,
          flute: { n: 18, a: 0.3, sharp: 1 },
          c,
          mat: mat ?? 'paper',
          nv: 9,
        },
        { shape: 'ring', R, r: s * 0.24, plan, c: c2 ?? c, mat: 'satin', nv: 7 },
      ],
      shirt: () => [
        { shape: 'ring', R, r: s * 0.36, asp: [0.5, 1.1], plan, c, mat: mat ?? 'cloth', nv: 8 },
        flap(1, {}),
        flap(-1, {
          size: [s * 1.5, s * 1.1],
          out: [
            [-0.5, 0.5, 0.04],
            [0.5, 0.42, 0.05],
            [0.28, -0.5, 0.05],
            [-0.5, 0.02, 0.05],
          ].reverse(),
        }),
      ],
      jester: () => [
        { shape: 'ring', R, r: s * 0.26, plan, c: c2 ?? c, mat: mat ?? 'cloth', nv: 8 },
        ...circle(8, [R[0] * 0.98, R[1] * 0.98], 0, (i) => [
          {
            shape: 'slab',
            out: [
              [0.5, 0.5, 0.05],
              [0.06, -0.5, 0.05],
              [-0.06, -0.5, 0.05],
              [-0.5, 0.5, 0.05],
            ].reverse(),
            size: [R[0] * 0.86, s * 1.9],
            depth: 0.034,
            bevel: 0.015,
            at: [0, -s * 0.72, s * 0.5],
            rot: [-36, 0, 0],
            c: i % 2 ? (c2 ?? c) : c,
            mat: mat ?? 'cloth',
            nu: 16,
          },
          bead([0, -s * 1.5, s * 1.04], s * 0.22, '#f2b83c', 'metal', { nu: 10, nv: 7 }),
        ]),
      ],
      fur: () => [
        {
          shape: 'ring',
          R: [R[0] + s * 0.1, R[1] + s * 0.1],
          r: s * 0.66,
          plan,
          flute: { n: 16, a: 0.13, crest: true },
          c,
          mat: mat ?? 'flock',
          nv: 10,
        },
      ],
      sailor: () => [
        {
          shape: 'lathe',
          prof: [
            [R[0] * 0.9, 0],
            [R[0] + s * 1.15, -s * 0.72, 0.03],
            [R[0] + s * 1.1, -s * 0.86, 0.02],
            [R[0] * 0.9, -s * 0.2],
          ],
          stretch: [1, 1, (R[1] + s) / (R[0] + s)],
          c,
          bands: c2
            ? [
                [0.28, 0.36, c2],
                [0.4, 0.44, c2],
              ]
            : undefined,
          mat: mat ?? 'cloth',
        },
        { use: 'bow', size: s * 0.9, c: c2 ?? c, at: [0, -s * 0.34, front + s * 0.66] },
      ],
    };
    return { at: round.at, parts: (kinds[kind] ?? kinds.ruff)() };
  },
});

export const skirt = definePart({
  about: 'skirt, gown, tutu, lamp shade or curtain with soft folds around the lower body',
  place: { id: 'skirt', move: ['sway', 3, 0.5] },
  args: {
    y: arg.maybe.number('height of the waist'),
    len: arg.maybe.number('length; ends just above the floor when left out'),
    flare: arg.number(1.45, 'width of the hem compared to the waist; 2.4 for a tutu with a short length'),
    folds: arg.number(11, 'number of folds, 0 = smooth'),
    depth: arg.number(0.09, 'depth of the folds'),
    c: arg.fade('b', 'colour'),
    hem: arg.maybe.color('colour of the hem'),
    band: arg.maybe.color('ribbon at the waist'),
    paint: arg.maybe.paint('paint layers'),
    mat: arg.finish('cloth', 'finish'),
  },
  example: { hem: 'b+30' },
  make({ y, len, flare, folds, depth, c, hem, band, paint, mat }, fit) {
    const waist = y ?? Math.min(fit.neck, fit.face.chin - 0.02);
    const cut = fit.section(waist);
    const l = len ?? waist - 0.03;
    const w = cut.w + 0.012;
    return {
      at: [cut.x, waist, cut.z],
      parts: [
        {
          shape: 'lathe',
          prof: [
            [w * flare * 0.93, -l + 0.03],
            [w * flare, -l, 0.012],
            [w * flare * 0.995, -l + 0.035, 0.012],
            [w * (1 + (flare - 1) * 0.42), -l * 0.42, l * 0.3],
            [w * 1.02, -0.02, l * 0.14],
            [w * 0.94, 0.012],
          ],
          stretch: [1, 1, cut.d / cut.w],
          ...(folds ? { flute: { n: folds, a: depth, from: 0, to: 0.86, fade: 0.5 } } : {}),
          c,
          bands: hem ? [[0.02, 0.16, hem]] : undefined,
          paint,
          mat,
        },
        ...(band
          ? [{ shape: 'ring', R: [w, cut.d + 0.012], r: 0.03, asp: [0.6, 1.2], plan: cut.plan, c: band, mat: 'satin' }]
          : []),
      ],
    };
  },
});

export const pocket = definePart({
  about: 'pocket or pouch on the belly; what is in "holds" looks out of it',
  place: { id: 'pocket' },
  args: {
    size: arg.numbers([0.34, 0.26], '[width, height]'),
    c: arg.color('b', 'colour'),
    seam: arg.maybe.color('stitches'),
    holds: arg.maybe.parts('parts that look out; [0, 0, 0] is the middle of the opening'),
    mat: arg.finish('cloth', 'finish'),
  },
  example: { seam: '#fff6e6' },
  make({ size: [w, h], c, seam, holds, mat, free }, fit) {
    const parts: PartSpec[] = [
      {
        shape: 'slab',
        out: [
          [0.5, 0.5, 0.04],
          [0.5, -0.2, 0.14],
          [0.2, -0.5, 0.2],
          [-0.2, -0.5, 0.2],
          [-0.5, -0.2, 0.14],
          [-0.5, 0.5, 0.04],
        ].reverse(),
        size: [w, h],
        depth: 0.05,
        bevel: 0.022,
        puff: [0.035, 0],
        at: [0, -h / 2, 0.012],
        c,
        paint: seam ? [{ p: 'hem', c: seam, inset: 0.1, w: 0.012, dash: 0.03, gap: 0.026, radius: 0.08 }] : undefined,
        mat,
      },
      rod([-w * 0.48, 0, 0.034], [w * 0.48, 0, 0.034], 0.019, `${c}-10`, mat, { nv: 6 }),
      ...(holds ?? []),
    ];
    return free ? { ...onFront(fit, belly(fit) + h * 0.45, 0.004), parts } : parts;
  },
});

export const medal = definePart({
  about: 'medal or badge on a ribbon, on the chest unless it gets a place',
  place: { id: 'medal', move: ['dangle', 5, 0.7] },
  hangs: 0.02,
  args: {
    size: arg.number(0.13, 'width'),
    c: arg.color('#f2b83c', 'colour of the disc'),
    ribbon: arg.color('b', 'colour of the ribbon'),
    icon: arg.choice('star', [], 'outline on the disc: star, heart, spark, leaf...'),
    mat: arg.finish('metal', 'finish'),
  },
  example: {},
  make({ size: s, c, ribbon, icon, mat, free }, fit) {
    const parts: PartSpec[] = [
      {
        shape: 'slab',
        out: [
          [0.5, 0.5, 0.03],
          [0.24, -0.5, 0.03],
          [-0.24, -0.5, 0.03],
          [-0.5, 0.5, 0.03],
        ].reverse(),
        size: [s * 0.8, s * 0.8],
        depth: 0.022,
        bevel: 0.009,
        c: ribbon,
        mat: 'satin',
        nu: 14,
        paint: [{ p: 'stripes', c: `${ribbon}+36`, n: 3, w: 0.36, shift: 0.32 }],
      },
      {
        shape: 'slab',
        out: 'circle',
        size: [s, s],
        depth: 0.036,
        bevel: 0.016,
        at: [0, -s * 0.84, 0.01],
        c,
        mat,
        nu: 24,
      },
      {
        shape: 'slab',
        out: icon,
        size: [s * 0.6, s * 0.6],
        depth: 0.02,
        bevel: 0.008,
        half: true,
        at: [0, -s * 0.84, 0.036],
        c: `${c}+24`,
        mat,
        nu: 22,
      },
    ];
    if (!free) return parts;
    const y = fit.neck - 0.02;
    const x = fit.section(y).w * 0.4;
    return { at: [x, y, (fit.front(x, y - s * 0.6) ?? 0.4) + 0.02], rot: [-6, 14, 0], parts };
  },
});

export const backpack = definePart({
  about: 'backpack that shows beside the body, with straps in front',
  place: { id: 'backpack' },
  args: {
    size: arg.maybe.number('height'),
    c: arg.color('b', 'colour'),
    flap: arg.maybe.color('colour of the flap and the straps'),
    mat: arg.finish('cloth', 'finish'),
  },
  example: { flap: 'b-24' },
  make({ size, c, flap, mat }, fit) {
    const y = fit.waist ? (fit.bottom + fit.waist) / 2 + 0.06 : (fit.bottom + fit.top) * 0.46;
    const cut = fit.section(y);
    const s = size ?? clamp((fit.top - fit.bottom) * 0.5, 0.3, 0.7);
    const second = flap ?? `${c}-22`;
    const w = Math.max(cut.w * 1.02, s * 0.5);
    const strap = (k: number): PartSpec => {
      const x = cut.w * 0.56;
      const heights = range(5).map((i) => y + s * (0.42 - i * 0.18));
      const path = heights.map((h) => [k * x, h, (fit.front(cut.x + k * x, h) ?? cut.z) + 0.006]);
      return { shape: 'tube', path, r: 0.03, asp: [1.2, 0.5], up: [0, 0, 1], c: second, mat, nu: 9 };
    };
    return {
      at: [0, 0, 0],
      parts: [
        { shape: 'ball', r: [w, s * 0.5, s * 0.3], sq: [3, 3], at: [cut.x, y, cut.back - s * 0.16], c, mat },
        {
          shape: 'ball',
          r: [w * 1.02, s * 0.24, s * 0.33],
          sq: [3, 2.6],
          at: [cut.x, y + s * 0.33, cut.back - s * 0.17],
          c: second,
          mat,
        },
        ...(fit.waist === undefined ? [] : [strap(-1), strap(1)]),
      ],
    };
  },
});

const FRINGES = ['thread', 'icicle', 'drop', 'tassel', 'bead', 'lace'] as const;

export const fringe = definePart({
  about: 'row that hangs around the body: threads of a lamp shade, icicles, drips, tassels, beads, lace',
  place: { id: 'fringe' },
  args: {
    kind: arg.choice('thread', FRINGES, 'thread, icicle, drop, tassel, bead, or lace'),
    y: arg.maybe.number('height'),
    R: arg.maybe.size('radius, or [half width, half depth], if it hangs from something wider than the body'),
    n: arg.number(26, 'how many around'),
    len: arg.number(0.12, 'length'),
    c: arg.fade('b', 'colour'),
    c2: arg.maybe.color('colour of every second one'),
    mat: arg.maybe.finish('finish'),
  },
  example: { kind: 'tassel', n: 14 },
  make({ kind, y, R, n, len: l, c, c2, mat }, fit) {
    const height = y ?? fit.neck;
    const cut = fit.section(height);
    const [w, d = w] = [R ?? [cut.w + 0.012, cut.d + 0.012]].flat();
    const step = ((w + d) * Math.PI) / n;
    const one = (i: number): PartSpec | PartSpec[] => {
      const color = c2 && i % 2 ? c2 : c;
      const k = kind === 'icicle' || kind === 'drop' ? [1, 0.6, 0.82, 0.5][i % 4] : 1;
      const long = l * k;
      switch (kind) {
        case 'icicle':
          return {
            shape: 'tube',
            path: [
              [0, 0.02, 0],
              [0, -long * 0.5, 0.004],
              [0, -long, 0.004],
            ],
            r: [step * 0.5, step * 0.34, step * 0.05],
            c: color,
            mat: mat ?? 'jelly',
            nu: 9,
            nv: 5,
          };
        case 'drop':
          return {
            shape: 'tube',
            path: [
              [0, 0.02, 0],
              [0, -long * 0.6, 0.004],
              [0, -long, 0.006],
            ],
            r: [step * 0.52, step * 0.28, step * 0.4],
            c: color,
            mat: mat ?? 'gloss',
            nu: 10,
            nv: 7,
          };
        case 'tassel':
          return [
            bead([0, -l * 0.24, 0], step * 0.26, color, mat ?? 'satin', { nu: 9, nv: 6 }),
            {
              shape: 'lathe',
              prof: [
                [0, -l],
                [step * 0.36, -l, 0.004],
                [step * 0.2, -l * 0.42, 0.02],
                [step * 0.12, -l * 0.3],
              ],
              flute: { n: 6, a: 0.12 },
              c: color,
              mat: mat ?? 'satin',
              nu: 12,
              nv: 3,
            },
          ];
        case 'bead':
          return range(3).map((j) =>
            bead([0, -l * (0.16 + j * 0.34), 0], l * 0.17, color, mat ?? 'pearl', { nu: 9, nv: 6 }),
          );
        case 'lace':
          return {
            shape: 'slab',
            out: 'petal',
            size: [step * 1.06, l * 1.5],
            depth: 0.018,
            bevel: 0.007,
            at: [0, -l * 0.3, 0],
            rot: [0, 0, 180],
            c: color,
            mat: mat ?? 'cloth',
            nu: 14,
          };
        default:
          return {
            shape: 'tube',
            path: [
              [0, 0.012, 0],
              [0, -l * 0.6, 0.003],
              [i % 2 ? 0.006 : -0.006, -l, 0.004],
            ],
            r: [step * 0.4, step * 0.42, step * 0.3],
            c: color,
            mat: mat ?? 'satin',
            nu: 6,
            nv: 4,
          };
      }
    };
    return {
      at: R ? [0, 0, 0] : [cut.x, 0, cut.z],
      parts: [
        {
          shape: 'ring',
          R: [w, d],
          r: 0.016,
          plan: R ? 2 : cut.plan,
          at: [0, height, 0],
          c,
          mat: mat ?? (kind === 'icicle' ? 'jelly' : 'satin'),
          nv: 6,
        },
        ...circle(n, [w, d], height, one),
      ],
    };
  },
});

export const tassel = definePart({
  about: 'single tassel or pom-pom on a cord, hangs from the tip of a hat, a tail, a zipper',
  place: { id: 'tassel', move: ['dangle', 12, 0.7] },
  hangs: 0.04,
  args: {
    kind: arg.choice('tassel', ['tassel', 'pompom'], 'tassel or pompom'),
    size: arg.number(0.16, 'length'),
    cord: arg.number(0.08, 'length of the cord'),
    c: arg.color('b', 'colour'),
    c2: arg.maybe.color('colour of cord and knot'),
    mat: arg.maybe.finish('finish'),
  },
  example: { on: { at: 'temple' } },
  make({ kind, size: s, cord, c, c2, mat }) {
    const second = c2 ?? c;
    const string = rod([0, 0.01, 0], [0, -cord - s * 0.1, 0], s * 0.055, second, 'satin', { nu: 7 });
    if (kind === 'pompom')
      return [
        string,
        { shape: 'fluff', r: s * 0.46, bumps: 16, amp: 0.26, at: [0, -cord - s * 0.44, 0], c, mat: mat ?? 'flock' },
      ];
    return [
      string,
      bead([0, -cord - s * 0.12, 0], s * 0.17, second, mat ?? 'satin'),
      {
        shape: 'lathe',
        prof: [
          [0, -s * 1.06],
          [s * 0.27, -s, s * 0.05],
          [s * 0.2, -s * 0.5, s * 0.1],
          [s * 0.1, -s * 0.22],
        ],
        flute: { n: 9, a: 0.1 },
        at: [0, -cord, 0],
        c,
        mat: mat ?? 'satin',
        nu: 18,
        nv: 4,
      },
    ];
  },
});

export const zipper = definePart({
  about: 'zip with teeth and a slider down the front: sleeping bags, tents, suitcases, onesies',
  place: { id: 'zipper' },
  args: {
    from: arg.maybe.number('lowest height'),
    to: arg.maybe.number('highest height'),
    c: arg.color('#dfe5ee', 'colour of teeth and slider'),
    tape: arg.maybe.color('colour of the tape'),
    open: arg.flag(true, 'slider at the top end'),
  },
  example: { tape: 'b' },
  make({ from, to, c, tape, open }, fit) {
    const low = from ?? fit.bottom + 0.12;
    const high = to ?? Math.max(low + 0.12, fit.face.chin - 0.04);
    const { x } = fit.section((low + high) / 2);
    const n = Math.max(4, Math.round((high - low) / 0.034));
    const point = (t: number, out: number): number[] => {
      const y = low + (high - low) * t;
      return [x, y, (fit.front(x, y) ?? 0.4) + out];
    };
    const [sx, sy, sz] = point(open ? 1 : 0, 0.02);
    return {
      at: [0, 0, 0],
      parts: [
        ...(tape
          ? [
              {
                shape: 'tube',
                path: range(7).map((i) => point(i / 6, 0)),
                r: 0.042,
                asp: [1, 0.24],
                up: [0, 0, 1],
                c: tape,
                mat: 'cloth',
                nu: 9,
              },
            ]
          : []),
        ...range(n).map((i) => {
          const [px, py, pz] = point((i + 0.5) / n, 0.008);
          return {
            shape: 'ball',
            r: [0.02, 0.0095, 0.012],
            sq: [3, 3],
            at: [px + (i % 2 ? 0.009 : -0.009), py, pz],
            c,
            mat: 'steel',
            nu: 7,
            nv: 5,
          };
        }),
        { shape: 'ball', r: [0.026, 0.034, 0.018], sq: [3, 3], at: [sx, sy, sz], c, mat: 'steel', nu: 12, nv: 8 },
        {
          shape: 'loop',
          out: 'rect',
          radius: 0.02,
          size: [0.034, 0.075],
          r: 0.0075,
          at: [sx, sy - 0.05, sz + 0.016],
          c,
          mat: 'steel',
          nu: 14,
          nv: 6,
        },
      ],
    };
  },
});

export const buttons = definePart({
  about: 'column of buttons down the front',
  place: { id: 'buttons' },
  args: {
    n: arg.number(3, 'how many'),
    size: arg.number(0.085, 'width'),
    from: arg.maybe.number('lowest height'),
    to: arg.maybe.number('highest height'),
    c: arg.color('b', 'colour'),
    out: arg.choice('circle', [], 'outline: circle, heart, star, flower...'),
    mat: arg.finish('gloss', 'finish'),
  },
  example: {},
  make({ n, size: s, from, to, c, out, mat }, fit) {
    const low = from ?? fit.bottom + 0.14;
    const high = to ?? Math.max(low + s * 1.3 * (n - 1), Math.min(fit.neck, fit.face.chin) - 0.06);
    return {
      at: [0, 0, 0],
      parts: range(n).map((i) => {
        const y = n > 1 ? low + ((high - low) * i) / (n - 1) : (low + high) / 2;
        return {
          ...onFront(fit, y, s * 0.06),
          parts: [
            { shape: 'slab', out, size: [s, s], depth: s * 0.24, bevel: s * 0.09, c, mat, nu: 18 },
            ...(out === 'circle'
              ? [-1, 1].map((k) =>
                  bead([k * s * 0.15, 0, s * 0.11], [s * 0.07, s * 0.07, s * 0.035], `${c}-50`, 'matte', {
                    nu: 7,
                    nv: 5,
                  }),
                )
              : []),
          ],
        };
      }),
    };
  },
});

export const beads = definePart({
  about: 'necklace, garland or prayer chain of beads around the body',
  place: { id: 'beads' },
  args: {
    y: arg.maybe.number('height at the back'),
    sag: arg.number(0.1, 'how far it hangs lower in front'),
    n: arg.number(16, 'how many'),
    r: arg.number(0.04, 'radius'),
    cs: arg.colors(['b'], 'colours in turns'),
    mat: arg.finish('pearl', 'finish'),
  },
  example: { cs: ['#fff6ea', '#ff9db0'] },
  make({ y, sag, n, r, cs, mat }, fit) {
    const high = y ?? fit.neck + 0.04;
    return {
      at: [0, 0, 0],
      parts: range(n).map((i) => {
        const a = (i / n) * Math.PI * 2;
        const height = high - sag * (0.5 + 0.5 * Math.cos(a));
        const cut = fit.section(height);
        return bead(
          [cut.x + Math.sin(a) * (cut.w + r * 0.5), height, cut.z + Math.cos(a) * (cut.d + r * 0.5)],
          r,
          cs[i % cs.length],
          mat,
          { nu: 11, nv: 8 },
        );
      }),
    };
  },
});
