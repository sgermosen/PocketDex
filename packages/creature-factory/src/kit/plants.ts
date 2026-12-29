import { clamp, range, TAU } from '../geometry/math.ts';
import * as arg from '../look/arguments.ts';
import type { PartSpec } from '../look/types.ts';
import { bead, circle, rod } from './build.ts';
import { definePart } from './part.ts';

/** Petals, stalks, mushrooms, vines: things that grow; and icing, cream and sprinkles for what is baked. */
const finish = arg.maybe.finish('finish; the finish of the whole creature when left out');

export const petals = definePart({
  about: 'ring of petals or leaves around the body: flower skirt, leaf collar, artichoke, tulip cup',
  place: { id: 'petals' },
  args: {
    y: arg.maybe.number('height; the neck when left out'),
    n: arg.number(8, 'petals in one ring'),
    size: arg.maybe.numbers('[width, length] of one petal'),
    tilt: arg.number(60, '0 = hangs straight down, 90 = sticks out, 180 = stands up'),
    rows: arg.number(1, 'rings above each other'),
    out: arg.choice('petal', [], 'outline: petal, leaf, heart, drop, rect, shell...'),
    curl: arg.number(0.9, 'radius of the bend, smaller curls more; negative curls the other way'),
    c: arg.fade('b', 'colour'),
    c2: arg.maybe.fade('colour of every second petal'),
    paint: arg.maybe.paint('paint layers'),
    mat: finish,
  },
  example: { c: '#6fa053', out: 'leaf' },
  make({ y, n, size, tilt, rows, out, curl, c, c2, paint, mat }, fit) {
    const height = y ?? fit.neck;
    const cut = fit.section(height);
    const [w, l] = size ?? [((cut.w + cut.d) * Math.PI * 1.25) / n, cut.w * 0.72];
    const ring = (row: number): PartSpec[] => {
      const at = fit.section(height + row * l * 0.22);
      return circle(
        n,
        [at.w * 0.97, at.d * 0.97],
        height + row * l * 0.22,
        (i) => ({
          rot: [-(tilt + row * 14), 0, 180],
          parts: [
            {
              shape: 'slab',
              out,
              size: [w, l],
              depth: 0.034,
              bevel: 0.015,
              puff: [0.012, 0],
              at: [0, l * 0.46, 0],
              c: c2 && i % 2 ? c2 : c,
              paint,
              mat,
              deform: [['curl', curl]],
              nu: 22,
            },
          ],
        }),
        (row % 2) * (180 / n),
      ).map((p) => ({ ...p, at: [(p.at as number[])[0] + at.x, (p.at as number[])[1], (p.at as number[])[2] + at.z] }));
    };
    return { at: [0, 0, 0], parts: range(rows).flatMap(ring) };
  },
});

const STALKS = ['apple', 'tomato', 'radish', 'pineapple', 'pumpkin'] as const;

export const stalk = definePart({
  about: 'what grows on top of fruit and vegetables',
  place: { id: 'stalk', on: { at: 'top', sink: 0.02 }, move: ['dangle', 5, 0.6] },
  args: {
    kind: arg.choice(
      'apple',
      STALKS,
      'apple (stem, leaf), tomato (green star), radish (leaves), pineapple (crown), pumpkin (thick stem)',
    ),
    size: arg.number(0.3, 'height'),
    c: arg.color('#6fa053', 'colour of the leaves'),
    stem: arg.color('#8a6a45', 'colour of the stem'),
    mat: arg.finish('satin', 'finish'),
  },
  example: { kind: 'apple' },
  make({ kind, size: s, c, stem, mat }) {
    const blade = (len: number, w: number, bend: number, more: Partial<PartSpec> = {}): PartSpec => ({
      shape: 'slab',
      out: 'leaf',
      size: [w, len],
      depth: 0.03,
      bevel: 0.013,
      puff: [0.012, 0],
      at: [0, len * 0.48, 0],
      c,
      mat,
      paint: [{ p: 'veins', c: `${c}+28`, n: 3, w: 0.022 }],
      deform: [['curl', bend]],
      nu: 20,
      ...more,
    });
    const kinds: Record<string, () => PartSpec[]> = {
      apple: () => [
        {
          shape: 'tube',
          path: [
            [0, -0.03, 0],
            [0.01, s * 0.32, 0],
            [s * 0.14, s * 0.66, 0],
          ],
          r: [s * 0.075, s * 0.06, s * 0.085],
          c: stem,
          mat: 'wood',
          nu: 9,
        },
        { at: [0.01, s * 0.3, 0], rot: [16, 0, -58], parts: [blade(s * 0.86, s * 0.42, -0.6)] },
      ],
      tomato: () => [
        ...circle(5, 0, 0.012, () => ({ rot: [82, 0, 0], parts: [blade(s * 0.82, s * 0.3, -0.42)] })),
        {
          shape: 'tube',
          path: [
            [0, 0, 0],
            [0.01, s * 0.24, 0],
            [s * 0.1, s * 0.46, 0],
          ],
          r: [s * 0.075, s * 0.06, s * 0.08],
          c: `${c}-12`,
          mat,
          nu: 9,
        },
      ],
      radish: () =>
        [
          [0, 1],
          [-1, 0.86],
          [1, 0.9],
          [-0.45, 0.72],
          [0.5, 0.7],
        ].map(([k, l], i) => ({
          rot: [i > 2 ? 24 : -6, 0, -k * 32],
          parts: [
            blade(s * 1.5 * l, s * 0.5, -1.4 * (i % 2 ? 1 : 1.2), { out: 'feather', deform: [['bend', k * 20, 'z']] }),
          ],
        })),
      pineapple: () => [
        ...circle(7, s * 0.1, 0, () => ({ rot: [44, 0, 0], parts: [blade(s * 0.72, s * 0.3, -0.5)] })),
        ...circle(5, s * 0.05, s * 0.1, () => ({ rot: [18, 0, 0], parts: [blade(s * 0.95, s * 0.28, -0.9)] }), 30),
      ],
      pumpkin: () => [
        {
          shape: 'tube',
          path: [
            [0, -0.02, 0],
            [0, s * 0.3, 0],
            [s * 0.2, s * 0.6, 0.02],
          ],
          r: [s * 0.26, s * 0.16, s * 0.2],
          flute: { n: 5, a: 0.12 },
          c: `${c}-10`,
          mat: 'matte',
          nu: 15,
        },
        {
          shape: 'tube',
          path: range(11).map((i) => [
            s * (0.1 + i * 0.075),
            s * (0.18 + Math.sin(i * 1.2) * 0.13),
            s * (0.14 + Math.cos(i * 1.2) * 0.13),
          ]),
          r: s * 0.03,
          c,
          mat,
          nu: 7,
          nv: 22,
        },
      ],
    };
    return (kinds[kind] ?? kinds.apple)();
  },
});

export const mushroom = definePart({
  about: 'mushroom with a dotted cap: a small one beside the feet, or a cap as a hat with "stem": 0',
  place: { id: 'mushroom' },
  args: {
    r: arg.number(0.14, 'radius of the cap'),
    stem: arg.number(0.16, 'length of the stem'),
    c: arg.fade('#e5484d', 'colour of the cap'),
    dots: arg.maybe.color('colour of the dots'),
    stemC: arg.color('#fff3e0', 'colour of stem and gills'),
    mat: arg.finish('gloss', 'finish of the cap'),
  },
  example: { dots: '#fff6e6' },
  make({ r, stem, c, dots, stemC, mat, free }, fit) {
    const parts: PartSpec[] = [
      ...(stem
        ? [
            {
              shape: 'lathe',
              prof: [
                [0, 0],
                [r * 0.42, 0, r * 0.14],
                [r * 0.3, stem * 0.6, r * 0.2],
                [r * 0.34, stem + r * 0.1],
              ],
              c: stemC,
              mat: 'matte',
              nu: 14,
            },
          ]
        : []),
      {
        shape: 'lathe',
        prof: [
          [r * 0.2, r * 0.14],
          [r * 0.92, 0, r * 0.05],
          [r * 1.02, r * 0.1, r * 0.1],
          [r * 0.8, r * 0.62, r * 0.4],
          [0, r * 0.8],
        ],
        at: [0, stem, 0],
        c,
        bands: [[0, 0.3, `${stemC}-6`]],
        paint: dots
          ? [{ p: 'spots', c: dots, n: 9, r: [r * 0.09, r * 0.17], v: [0.46, 0.98], wob: 0.12, seed: 4 }]
          : undefined,
        mat,
      },
    ];
    if (!free) return parts;
    if (!stem) {
      const size = fit.hatSize / r;
      return { on: { at: 'top', sink: fit.top - fit.seat(fit.hatSize) + r * size * 0.1 }, scale: size * 1.6, parts };
    }
    const beside = fit.stance(0.1);
    return {
      at: [beside.x + beside.w * 0.95 + r * 0.6, 0, beside.z + beside.d * 0.3],
      rot: [0, 0, -5],
      bone: 'ground',
      parts,
    };
  },
});

export const grass = definePart({
  about: 'tuft of grass blades or wild hair, on top unless it gets a place',
  place: { id: 'grass', on: { at: 'top', sink: 0.03 }, move: ['dangle', 6, 0.55] },
  args: {
    n: arg.number(7, 'blades'),
    size: arg.number(0.26, 'length'),
    r: arg.number(0.028, 'thickness'),
    spread: arg.number(1, 'how far they fall apart'),
    c: arg.fade('#7bb35a', 'colour'),
    mat: arg.finish('satin', 'finish'),
  },
  example: {},
  make({ n, size, r, spread, c, mat }) {
    return range(n).map((i): PartSpec => {
      const angle = i * 2.4;
      const out = Math.sqrt((i + 0.4) / n) * spread;
      const [x, z] = [Math.sin(angle) * out, Math.cos(angle) * out];
      const h = size * (1.08 - out * 0.3);
      return {
        shape: 'tube',
        path: [
          [x * r * 1.6, -0.03, z * r * 1.6],
          [x * size * 0.2, h * 0.55, z * size * 0.2],
          [x * size * 0.62, h, z * size * 0.62],
        ],
        r: [r, r * 0.86, r * 0.12],
        c,
        mat,
        nu: 7,
        nv: 7,
      };
    });
  },
});

export const vine = definePart({
  about: 'vine, garland, ribbon or string of lights that winds around the body',
  place: { id: 'vine' },
  args: {
    from: arg.maybe.number('lowest height'),
    to: arg.maybe.number('highest height; stays below the mouth when left out'),
    turns: arg.number(1.5, 'times around'),
    r: arg.number(0.018, 'thickness of the vine'),
    n: arg.number(8, 'leaves, beads or lights along it'),
    kind: arg.choice('leaf', ['leaf', 'bead', 'flower', 'none'], 'what hangs on it'),
    size: arg.number(0.11, 'size of a leaf or bead'),
    c: arg.color('#6fa053', 'colour of the vine'),
    cs: arg.maybe.colors('colours of the leaves or beads, in turns'),
    mat: arg.finish('satin', 'finish of the leaves or beads'),
  },
  example: {},
  make({ from, to, turns, r, n, kind, size: s, c, cs, mat }, fit) {
    const low = from ?? fit.bottom + 0.1;
    const high = to ?? Math.max(low + 0.08, fit.face.chin - 0.05);
    const place = (t: number) => {
      const y = low + (high - low) * t;
      const cut = fit.section(y);
      const a = (t * turns - 0.12) * TAU;
      return {
        x: cut.x + Math.sin(a) * (cut.w + r * 0.7),
        y,
        z: cut.z + Math.cos(a) * (cut.d + r * 0.7),
        a: (a * 180) / Math.PI,
      };
    };
    const steps = Math.round(turns * 12);
    const colours = cs ?? [`${c}+12`, c];
    const hung =
      kind === 'none'
        ? []
        : range(n).map((i): PartSpec => {
            const { x, y, z, a } = place((i + 0.5) / n);
            const color = colours[i % colours.length];
            const item: PartSpec =
              kind === 'bead'
                ? bead([0, -s * 0.42, r], s * 0.42, color, mat)
                : kind === 'flower'
                  ? { use: 'flower', size: s * 1.3, c: color, at: [0, 0, r], on: undefined }
                  : {
                      shape: 'slab',
                      out: 'leaf',
                      size: [s * 0.62, s],
                      depth: 0.022,
                      bevel: 0.01,
                      at: [0, s * 0.42, r],
                      rot: [-24, 0, 0],
                      c: color,
                      mat,
                      nu: 14,
                    };
            return { at: [x, y, z], rot: [0, a, kind === 'leaf' ? (i % 2 ? 52 : -52) : 0], parts: [item] };
          });
    const path = range(steps + 1).map((i) => {
      const { x, y, z } = place(i / steps);
      return [x, y, z];
    });
    return {
      at: [0, 0, 0],
      parts: [
        { shape: 'tube', path, r: [r * 0.3, r, r, r, r, r, r * 0.3], c, mat: 'satin', nu: 7, nv: steps * 2 },
        ...hung,
      ],
    };
  },
});

export const cherry = definePart({
  about: 'cherry, berry or grape on its stem; "n": 2 makes a pair',
  place: { id: 'cherry', on: { at: 'top', sink: 0.02 }, move: ['dangle', 6, 0.7] },
  args: {
    n: arg.number(1, 'number of cherries'),
    r: arg.number(0.09, 'radius'),
    c: arg.fade('#d8324a', 'colour'),
    stem: arg.color('#6f8f45', 'colour of the stem'),
    leaf: arg.flag(true, 'with a small leaf'),
    mat: arg.finish('gloss', 'finish'),
  },
  example: {},
  make({ n, r, c, stem, leaf, mat }) {
    const top = [0, r * 3.6, 0];
    const fruit = range(n).flatMap((i): PartSpec[] => {
      const x = n > 1 ? (i - (n - 1) / 2) * r * 2.3 : 0;
      return [
        {
          shape: 'lathe',
          smooth: true,
          prof: [
            [0, 0],
            [r * 0.8, r * 0.3],
            [r, r * 1.05],
            [r * 0.66, r * 1.72],
            [r * 0.16, r * 1.66],
            [0, r * 1.58],
          ],
          at: [x, 0, 0],
          c,
          mat,
          nu: 18,
          nv: 12,
        },
        {
          shape: 'tube',
          path: [[x, r * 1.55, 0], [x * 0.9 + r * 0.14, r * 2.6, 0], top],
          r: [r * 0.075, r * 0.07, r * 0.1],
          c: stem,
          mat: 'satin',
          nu: 7,
        },
      ];
    });
    return [
      ...fruit,
      ...(leaf
        ? [
            {
              at: top,
              rot: [20, 0, -66],
              parts: [
                {
                  shape: 'slab',
                  out: 'leaf',
                  size: [r * 0.95, r * 1.9],
                  depth: 0.022,
                  bevel: 0.01,
                  at: [0, r * 0.9, 0],
                  c: `${stem}+14`,
                  mat: 'satin',
                  nu: 16,
                },
              ],
            },
          ]
        : []),
    ];
  },
});

export const icing = definePart({
  about: 'melting cap that runs down the head in tongues: icing, snow, cheese, honey, wet paint',
  place: { id: 'icing' },
  args: {
    down: arg.number(0.34, 'how far down it reaches, share of the head height'),
    drip: arg.number(0.13, 'length of the tongues'),
    n: arg.number(8, 'tongues'),
    seed: arg.number(1, 'another number gives other tongues'),
    t: arg.number(0.035, 'thickness'),
    c: arg.fade('#ffffff', 'colour'),
    paint: arg.maybe.paint('paint layers'),
    mat: arg.finish('cream', 'finish'),
  },
  example: { c: '#ffb3cf' },
  make({ down, drip, n, seed, t, c, paint, mat }, fit) {
    const low = fit.top - (fit.top - fit.face.y) * clamp(down * 1.6, 0.1, 0.92);
    const steps = 6;
    // follows the head from the rim of the icing to the top
    const cuts = range(steps).map((i) => {
      const y = low + (fit.top - 0.012 - low) * (1 - (1 - i / (steps - 1)) ** 1.7);
      return { y, cut: fit.section(y, fit.head) };
    });
    const base = cuts[0].cut;
    const prof = [
      [base.w * 0.96, low + t * 0.2],
      ...cuts.map(({ y, cut }) => [cut.w + t, y + t * 0.35]),
      [0, fit.top + t],
    ];
    return {
      at: [base.x, 0, base.z],
      parts: [
        {
          shape: 'lathe',
          prof,
          smooth: true,
          stretch: [1, 1, (base.d + t) / (base.w + t)],
          sec: base.plan > 2.6 ? base.plan : 2,
          deform: [['drip', drip, n, seed, 0.62]],
          c,
          paint,
          mat,
          nu: Math.max(40, n * 6),
          nv: 13,
        },
      ],
    };
  },
});

export const sprinkles = definePart({
  about: 'sugar sprinkles, seeds or confetti scattered over a part (default: over the icing or the head)',
  place: { id: 'sprinkles' },
  args: {
    host: arg.maybe.text('id of the part they lie on'),
    n: arg.number(26, 'how many'),
    size: arg.number(0.05, 'length'),
    kind: arg.choice('rod', ['rod', 'ball', 'seed', 'star'], 'rod, ball, seed, or star'),
    v: arg.numbers([0.6, 0.97], 'lowest and highest place on the host, 0..1'),
    cs: arg.colors(['#ff7aa2', '#ffd45c', '#6cc5f0', '#8fd07a', '#ffffff'], 'colours in turns'),
    seed: arg.number(5, 'another number gives another scatter'),
    mat: arg.finish('gloss', 'finish'),
  },
  example: {},
  make({ host, n, size: s, kind, v, cs, seed, mat }) {
    const items: Record<string, PartSpec> = {
      rod: {
        shape: 'tube',
        path: [
          [-s / 2, 0, 0],
          [s / 2, 0, 0],
        ],
        r: s * 0.2,
        at: [0, s * 0.12, 0],
        nu: 7,
        nv: 2,
        capSeg: 2,
      },
      ball: { shape: 'ball', r: s * 0.34, at: [0, s * 0.14, 0], nu: 9, nv: 6 },
      seed: { shape: 'ball', r: [s * 0.22, s * 0.14, s * 0.42], at: [0, s * 0.04, 0], nu: 8, nv: 5 },
      star: {
        shape: 'slab',
        out: 'star',
        size: [s * 1.2, s * 1.2],
        depth: s * 0.3,
        bevel: s * 0.12,
        rot: [-90, 0, 0],
        at: [0, s * 0.14, 0],
        half: true,
        nu: 15,
      },
    };
    return {
      shape: 'scatter',
      host: host ?? 'body',
      n,
      v,
      seed,
      cs,
      sink: 0,
      item: { ...(items[kind] ?? items.rod), mat },
    } as PartSpec;
  },
});

export const swirl = definePart({
  about: 'swirl of whipped cream, soft ice or meringue, on the head unless it gets a place',
  place: { id: 'swirl' },
  args: {
    r: arg.maybe.number('radius'),
    h: arg.number(1.25, 'height compared to the radius'),
    ribs: arg.number(6, 'ridges'),
    c: arg.fade('#fff8ec', 'colour'),
    mat: arg.finish('cream', 'finish'),
  },
  example: {},
  make({ r, h, ribs, c, mat, free }, fit) {
    const R = r ?? (free ? fit.hatSize * 1.25 : 0.24);
    const H = R * h;
    return {
      on: { at: 'top', sink: free ? R * 0.12 : 0 },
      parts: [
        {
          shape: 'lathe',
          smooth: true,
          prof: [
            [0, 0],
            [R * 0.86, 0],
            [R, H * 0.16],
            [R * 0.86, H * 0.34],
            [R * 0.8, H * 0.46],
            [R * 0.58, H * 0.62],
            [R * 0.36, H * 0.8],
            [R * 0.06, H * 1.12],
            [0, H * 1.14],
          ],
          flute: { n: ribs, a: 0.17, crest: true, twist: 210 },
          deform: [['lean', R * 0.12, 0, 3]],
          c,
          mat,
          nu: ribs * 8,
          nv: 26,
        },
      ],
    };
  },
});

export const twig = definePart({
  about: 'small branch with leaves; a perch, a nose, an arm of a snowman ("mirror": true)',
  place: { id: 'twig' },
  args: {
    len: arg.number(0.4, 'length'),
    r: arg.number(0.024, 'thickness'),
    c: arg.color('#8a6a45', 'colour'),
    leaf: arg.maybe.color('colour of the leaves'),
    mat: arg.finish('wood', 'finish'),
  },
  example: { leaf: '#7bb35a' },
  make({ len: l, r, c, leaf, mat, mirror }, fit) {
    const blade = (at: number[], roll: number): PartSpec => ({
      at,
      rot: [14, 0, roll],
      parts: [
        {
          shape: 'slab',
          out: 'leaf',
          size: [l * 0.17, l * 0.3],
          depth: 0.022,
          bevel: 0.01,
          at: [0, l * 0.14, 0],
          c: leaf ?? c,
          mat: 'satin',
          nu: 14,
        },
      ],
    });
    return {
      on: mirror ? { p: fit.trunk, at: 'shoulder', sink: 0.03 } : { at: 'top', sink: 0.03 },
      rot: mirror ? [18, 0, 12] : [0, 0, -12],
      parts: [
        {
          shape: 'tube',
          path: [
            [0, -0.02, 0],
            [l * 0.05, l * 0.4, 0],
            [-l * 0.03, l * 0.72, 0.01],
            [l * 0.08, l, 0],
          ],
          r: [r * 1.15, r, r * 0.8, r * 0.45],
          c,
          mat,
          nu: 9,
        },
        rod([l * 0.03, l * 0.5, 0], [l * 0.24, l * 0.78, 0.02], [r * 0.7, r * 0.42], c, mat, { nu: 8 }),
        ...(leaf
          ? [blade([l * 0.24, l * 0.78, 0.02], -40), blade([l * 0.08, l, 0], 16), blade([l * 0.02, l * 0.34, 0], 66)]
          : []),
      ],
    };
  },
});
