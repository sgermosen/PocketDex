import { lerp, radians, TAU } from '../geometry/math.ts';
import * as arg from '../look/arguments.ts';
import type { PartSpec } from '../look/types.ts';
import { definePart } from './part.ts';

/** Beaks, tails, horns, shells: what turns a round body into an animal. */
const finish = arg.maybe.finish('finish');

export const beak = definePart({
  about:
    'beak below the eyes; the lower half opens when the creature laughs. Use "mouth": false in the face. With a place of your own, "at", also write "rot": [90, 0, 0]',
  place: { id: 'beak' },
  ahead: true,
  args: {
    size: arg.number(0.2, 'width'),
    long: arg.number(0.16, 'how far it sticks out'),
    open: arg.number(0, 'degrees it stays open'),
    c: arg.color('#ffb238', 'colour'),
    jaw: arg.maybe.color('colour of the lower half'),
    tongue: arg.color('#e8596b', 'colour of the tongue'),
    mat: arg.finish('gloss', 'finish'),
    id: arg.maybe.text('id'),
  },
  example: { size: 0.24 },
  make({ size: s, long: l, open, c, jaw, tongue, mat, id }, fit) {
    const upper: PartSpec = {
      shape: 'tube',
      path: [
        [0, -0.06, -s * 0.12],
        [0, l * 0.4, -s * 0.09],
        [0, l * 0.8, -s * 0.01],
        [0, l * 0.98, s * 0.1],
      ],
      r: [s * 0.55, s * 0.49, s * 0.32, s * 0.15],
      asp: [1.05, 0.56],
      up: [0, 0, 1],
      c,
      mat,
      nu: 18,
    };
    const parts: PartSpec[] = [
      upper,
      {
        id: `${id ?? 'beak'}Jaw`,
        at: [0, 0, s * 0.12],
        rot: [open, 0, 0],
        cheer: [30, 0, 0],
        parts: [
          {
            shape: 'tube',
            path: [
              [0, -0.06, 0],
              [0, l * 0.36, s * 0.04],
              [0, l * 0.66, s * 0.06],
            ],
            r: [s * 0.44, s * 0.36, s * 0.17],
            asp: [1.05, 0.46],
            up: [0, 0, 1],
            c: jaw ?? `${c}-9`,
            mat,
            nu: 14,
          },
          {
            shape: 'ball',
            r: [s * 0.25, l * 0.42, s * 0.08],
            at: [0, l * 0.18, -s * 0.1],
            c: tongue,
            mat: 'satin',
            nu: 12,
            nv: 7,
          },
        ],
      },
    ];
    return { on: fit.onFace(-fit.face.size * 0.5), parts };
  },
});

export const snout = definePart({
  about: 'muzzle with a nose below the eyes, for bears, pigs, dogs; put the mouth below it with "mouthY"',
  place: { id: 'snout' },
  args: {
    size: arg.number(0.3, 'width'),
    long: arg.number(0.1, 'how far it sticks out'),
    kind: arg.choice(
      'bear',
      ['bear', 'pig', 'dog'],
      'bear: small nose on top; pig: flat disc with nostrils; dog: big nose',
    ),
    c: arg.fade('a+20', 'colour'),
    nose: arg.color('#4a2f36', 'colour of the nose or the nostrils'),
    mat: finish,
  },
  example: { kind: 'bear' },
  make({ size: s, long: l, kind, c, nose, mat }, fit) {
    const on = fit.onFace(-fit.face.size * 0.55);
    // the socket points to the viewer: +y is out of the face, -z is up
    if (kind === 'pig') {
      const hole = (k: number): PartSpec => ({
        shape: 'ball',
        r: [s * 0.075, s * 0.05, s * 0.12],
        at: [k * s * 0.17, l * 1.02, 0],
        c: nose,
        mat: 'matte',
        nu: 10,
        nv: 6,
      });
      const disc: PartSpec = {
        shape: 'lathe',
        prof: [
          [s * 0.5, -0.06],
          [s * 0.5, l * 0.8, s * 0.1],
          [s * 0.4, l, s * 0.1],
          [0, l * 1.02],
        ],
        stretch: [1, 1, 0.78],
        c,
        mat,
      };
      return { on, parts: [disc, hole(-1), hole(1)] };
    }
    const big = kind === 'dog' ? 1.35 : 1;
    return {
      on,
      parts: [
        {
          shape: 'ball',
          r: [s * 0.5, s * 0.4, l + 0.04],
          at: [0, -0.02, s * 0.06],
          rot: [-90, 0, 0],
          half: true,
          c,
          mat,
        },
        {
          shape: 'ball',
          r: [s * 0.17 * big, s * 0.11 * big, s * 0.12 * big],
          sq: [2.3, 2.3],
          at: [0, l * 0.96, -s * 0.15],
          c: nose,
          mat: 'gloss',
          nu: 14,
          nv: 9,
        },
      ],
    };
  },
});

const TAILS = ['cat', 'curl', 'bushy', 'puff', 'fish', 'dino'] as const;

export const tail = definePart({
  about: 'tail that starts on the back and shows itself beside the body, always in world directions',
  place: { id: 'tail', move: ['wag', 9, 0.9, 0, 1] },
  args: {
    kind: arg.choice('cat', TAILS, 'shape of the tail'),
    size: arg.number(0.5, 'scale'),
    side: arg.number(1, "1 = viewer's right, -1 = left"),
    c: arg.fade('a', 'colour'),
    tip: arg.maybe.color('dipped tip'),
    mat: finish,
  },
  example: { kind: 'cat', tip: 'b' },
  make({ kind, size: s, side: k, c, tip, mat }, fit) {
    const tube = (path: number[][], r: number[], extra: Partial<PartSpec> = {}): PartSpec => ({
      shape: 'tube',
      path: path.map(([x, y, z]) => [x * s * k, y * s, z * s]),
      r: r.map((v) => v * s),
      c,
      ...(tip ? { bands: [[0.76, 1, tip]] as PartSpec['bands'] } : {}),
      mat,
      chain: 3,
      wave: ['sway', 12, 0.5],
      ...extra,
    });
    const spiral = Array.from({ length: 12 }, (_, i) => [
      0.12 + i * 0.045,
      0.1 + Math.sin(i * 0.9) * 0.17 + i * 0.035,
      -0.12 + Math.cos(i * 0.9) * 0.17,
    ]);
    const kinds: Record<string, () => PartSpec> = {
      cat: () =>
        tube(
          [
            [-0.2, 0, 0.25],
            [0.35, 0.02, -0.2],
            [0.8, 0.25, -0.2],
            [0.82, 0.75, -0.1],
            [1.08, 1.05, -0.05],
          ],
          [0.13, 0.12, 0.11, 0.1, 0.08],
        ),
      curl: () => tube(spiral, [0.09, 0.075, 0.05], { chain: 2 }),
      bushy: () =>
        tube(
          [
            [-0.1, 0, 0.2],
            [0.35, 0.1, -0.15],
            [0.75, 0.5, -0.15],
            [0.66, 1.05, -0.05],
            [0.9, 1.4, 0],
          ],
          [0.12, 0.2, 0.3, 0.26, 0.05],
          { nu: 22, nv: 20 },
        ),
      puff: () => ({
        shape: 'fluff',
        r: s * 0.3,
        bumps: 16,
        amp: 0.26,
        at: [0.12 * s * k, 0, 0],
        c,
        mat: mat ?? 'flock',
      }),
      fish: () => ({
        parts: [
          tube(
            [
              [-0.24, 0, 0.22],
              [0.12, 0.02, -0.04],
              [0.4, 0.08, -0.1],
            ],
            [0.17, 0.11, 0.07],
            { chain: undefined, wave: undefined, bands: undefined },
          ),
          {
            at: [0.5 * s * k, 0.1 * s, -0.1 * s],
            rot: [0, 0, -72 * k],
            parts: [
              {
                shape: 'slab',
                out: 'fluke',
                size: [s * 0.95, s * 0.8],
                depth: s * 0.14,
                bevel: s * 0.06,
                puff: s * 0.02,
                c,
                mat,
                nu: 44,
              },
            ],
          },
        ],
      }),
      dino: () =>
        tube(
          [
            [-0.3, 0, 0.3],
            [0.3, -0.12, -0.1],
            [0.85, -0.2, -0.1],
            [1.25, 0.05, 0],
          ],
          [0.4, 0.3, 0.16, 0.05],
          { nu: 18 },
        ),
    };
    if (!kinds[kind]) throw new Error(`Unknown tail "${kind}"`);
    const on = { p: fit.trunk, az: k * (kind === 'puff' ? 122 : 138), el: -16, upright: 1 };
    return { on, parts: [kinds[kind]()] };
  },
});

export const horn = definePart({
  about: 'horns: curl bends them outwards, twist winds them. "mirror": false makes a single unicorn horn',
  place: { id: 'horn', mirror: true },
  args: {
    r: arg.number(0.085, 'radius at the root'),
    h: arg.number(0.3, 'height'),
    curl: arg.number(0.5, 'how far it bends outwards'),
    twist: arg.maybe.number('degrees of winding, 300 looks like a candle'),
    c: arg.fade('#fff1d6', 'colour'),
    bands: arg.maybe.bands('rings'),
    mat: arg.finish('matte', 'finish'),
  },
  example: { curl: 0.8 },
  make({ r, h, curl, twist, c, bands, mat, mirror }) {
    return {
      on: { at: mirror === false ? 'crown' : 'horn', sink: 0.03, upright: 0.4 },
      parts: [
        {
          shape: 'tube',
          path: [
            [0, -r, 0],
            [0, h * 0.1, 0],
            [curl * h * 0.08, h * 0.42, 0],
            [curl * h * 0.3, h * 0.78, 0],
            [curl * h * 0.72, h, 0],
          ],
          r: [r * 1.12, r * 1.04, r * 0.88, r * 0.58, r * 0.16],
          c,
          bands,
          mat,
          ...(twist ? { flute: { n: 3, a: 0.13, twist } } : {}),
          nu: 14,
        },
      ],
    };
  },
});

export const roll = definePart({
  about: 'spiral that faces the viewer: snail shell, cinnamon roll, garden hose, tape. Stands behind the figure',
  place: { id: 'roll' },
  args: {
    R: arg.maybe.number('outer radius; follows the height of the figure when left out'),
    r: arg.maybe.number('thickness of the strand'),
    turns: arg.number(2.2, 'number of turns'),
    end: arg.number(-100, 'where the outer end lies, in degrees: 0 = right, 90 = top'),
    wind: arg.number(-1, 'direction of the winding, 1 or -1'),
    cone: arg.number(0.08, 'how far the middle stands out'),
    wide: arg.number(1.5, 'depth of the strand compared to its thickness'),
    c: arg.fade('b', 'colour'),
    bands: arg.maybe.bands('rings'),
    paint: arg.maybe.paint('paint layers'),
    mat: finish,
  },
  example: { turns: 2.4 },
  make({ turns, end, wind, cone, wide, c, bands, paint, mat, free, ...given }, fit) {
    const R = given.R ?? (free ? (fit.top - fit.bottom) * 0.4 : 0.36);
    const r = given.r ?? R * 0.26;
    const n = Math.round(turns * 9);
    const path = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      const w = lerp(r * 0.35, R, t ** 0.9);
      const angle = radians(end) + wind * (t - 1) * turns * TAU;
      return [Math.cos(angle) * w, Math.sin(angle) * w, (1 - t) * cone];
    });
    const strand: PartSpec = {
      shape: 'tube',
      path,
      r: [r * 0.6, r * 0.9, r],
      asp: [wide, 1],
      up: [0, 0, 1],
      c,
      bands,
      paint,
      mat,
      nu: 12,
      nv: Math.round(turns * 21),
    };
    if (!free) return [strand];
    const trunk = fit.stance(0.3);
    return {
      at: [trunk.x + trunk.w * 0.8 + R * 0.3, R + r * 1.25, trunk.z - trunk.d * 0.72],
      rot: [0, 16, 0],
      parts: [strand],
    };
  },
});

export const tuft = definePart({
  about: 'hair or feather tuft: a few curved locks from one point',
  place: { id: 'tuft', on: { at: 'top', sink: 0.03 }, move: ['dangle', 9, 0.6] },
  args: {
    size: arg.number(0.24, 'length of the locks'),
    n: arg.number(3, 'number of locks'),
    c: arg.color('b', 'colour'),
    mat: finish,
  },
  example: { n: 3 },
  make({ size: s, n, c, mat }) {
    return Array.from({ length: n }, (_, i) => {
      const k = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
      const h = s * (1 - Math.abs(k) * 0.3);
      return {
        shape: 'tube',
        path: [
          [k * s * 0.04, -s * 0.2, 0],
          [k * s * 0.3, h * 0.5, 0.01],
          [k * s * 0.72 + s * 0.12, h * 0.85, 0.02],
          [k * s * 0.95 + s * 0.3, h * 0.8, 0.03],
        ],
        r: [s * 0.13, s * 0.16, s * 0.1, s * 0.025],
        c: i % 2 ? c : `${c}-8`,
        mat,
        nu: 10,
      };
    });
  },
});

export const eyestalk = definePart({
  about:
    'eyes on stalks (snail, crab) or as bumps on the head ("h": 0, frog). Write "on": ["eyestalk", "body"] in the face',
  place: { id: 'eyestalk', mirror: true, bone: 'head' },
  args: {
    h: arg.number(0.24, 'length of the stalk, 0 = bumps on the head'),
    r: arg.number(0.13, 'radius of the eyeball'),
    gap: arg.maybe.number('distance between the eyeballs'),
    spread: arg.number(0.2, 'how far the stalks lean outwards'),
    c: arg.fade('a', 'colour of the stalk'),
    ball: arg.maybe.color('colour of the eyeball'),
    mat: finish,
  },
  example: { h: 0.2 },
  make({ h, r, gap, spread, c, ball, mat }, fit) {
    const head = fit.section(fit.top - 0.12, fit.head);
    const x = (gap ?? Math.max(r * 2.3, head.w * 1.05)) / 2;
    const z = head.z + head.d * 0.42;
    const foot = Math.max(0.02, x - h * spread);
    const top = fit.top + (h ? h : -r * 0.1);
    const skin = Array.isArray(c) ? c[1] : c;
    return {
      at: [head.x, 0, 0],
      parts: [
        ...(h
          ? [
              {
                shape: 'tube',
                path: [
                  [foot, fit.top - 0.14, z - 0.06],
                  [foot + (x - foot) * 0.4, fit.top + h * 0.4, z - 0.02],
                  [x, top, z],
                ],
                r: [r * 0.5, r * 0.4, r * 0.46],
                c,
                mat,
                nu: 12,
              },
            ]
          : []),
        { shape: 'ball', r: [r, r, r * 0.94], at: [x, top + r * (h ? 0.7 : 0.2), z], c: ball ?? skin, mat },
      ],
    };
  },
});
