import { clamp, lerp } from '../geometry/math.ts';
import * as arg from '../look/arguments.ts';
import type { PartSpec } from '../look/types.ts';
import { definePart } from './part.ts';

/** Leaves, flowers, moss, water. */
export const leaf = definePart({
  about: 'broad leaf with a midrib, bent over a head like a hat',
  place: { id: 'leaf' },
  args: {
    size: arg.maybe.numbers('[width, length]; fits the head when left out'),
    c: arg.color('b', 'colour'),
    veins: arg.maybe.color('colour of the veins'),
    curl: arg.maybe.number('radius of the bend along the leaf, negative hangs down'),
    wrap: arg.maybe.number('radius of the bend across'),
    stalk: arg.flag(true, 'with a stalk'),
    stalkC: arg.maybe.color('colour of the stalk'),
    stem: arg.maybe.points('own curve of the stalk'),
    mat: arg.finish('satin', 'finish'),
  },
  example: {},
  make({ size, c, veins, curl, wrap, stalk, stalkC, stem, mat, free }, fit) {
    const [w, l] = size ?? (free ? [fit.hatSize * 2, fit.hatSize * 2.7] : [0.5, 0.7]);
    const bend = free ? clamp(fit.dome, 0.25, 1.5) : 1;
    const parts = [
      {
        shape: 'slab',
        out: 'leaf',
        belly: 0.18,
        size: [w, l],
        depth: 0.035,
        bevel: 0.015,
        puff: [0.02, 0],
        rings: 6,
        c,
        mat,
        paint: [{ p: 'veins', c: veins ?? `${c}+30`, n: 4, w: 0.018 }],
        deform: [
          ['wave', 0.018, 1.5, 0.4, 'y'],
          ['curl', curl ?? -0.62 * bend],
          ['wrap', wrap ?? 0.44 / bend],
        ],
      } as PartSpec,
      ...(stalk
        ? [
            {
              shape: 'tube',
              path: stem ?? [
                [0, l * 0.44, -0.04],
                [0.01, l * 0.56, -0.09],
                [0.05, l * 0.66, -0.08],
              ],
              r: [0.022, 0.018, 0.024],
              c: stalkC ?? `${c}-18`,
              mat: 'satin',
              nu: 8,
            },
          ]
        : []),
    ];
    return free ? { on: { at: 'top', sink: -0.012 }, rot: [-84, 0, 0], parts } : parts;
  },
});

export const flower = definePart({
  about: 'daisy that faces the viewer, with or without a stem',
  args: {
    size: arg.maybe.number('width'),
    petals: arg.number(6, 'number of petals'),
    c: arg.color('#ffffff', 'colour of the petals'),
    heart: arg.color('#ffc845', 'colour of the middle'),
    stem: arg.number(0, 'length of the stem'),
    stemC: arg.color('#6fa053', 'colour of the stem'),
    tilt: arg.numbers([0, 0, 0], 'turn of the blossom on its stem'),
    mat: arg.finish('satin', 'finish of the petals'),
  },
  example: { size: 0.3 },
  make({ size, petals, c, heart, stem, stemC, tilt, mat, free }) {
    const s = size ?? (free ? 0.24 : 0.16);
    const parts: PartSpec[] = [
      ...(stem
        ? [
            {
              shape: 'tube',
              path: [
                [0, 0, 0],
                [0.012, stem * 0.5, 0],
                [0, stem, 0.01],
              ],
              r: 0.014,
              c: stemC,
              mat: 'satin',
              nu: 7,
            },
          ]
        : []),
      {
        at: [0, stem, 0.012],
        rot: tilt,
        parts: [
          {
            shape: 'slab',
            out: 'flower',
            petals,
            notch: 0.42,
            size: [s, s],
            depth: 0.034,
            bevel: 0.015,
            puff: [0.008, 0],
            c,
            mat,
            nu: petals * 7,
          },
          { shape: 'ball', r: [s * 0.2, s * 0.2, s * 0.13], at: [0, 0, 0.024], half: true, c: heart, mat: 'flock' },
        ],
      },
    ];
    return { on: { at: 'crown', sink: stem ? 0.01 : -s * 0.4 }, parts };
  },
});

export const moss = definePart({
  about: 'cushion of moss, snow, foam or wool that hugs a rounded top',
  place: { id: 'moss' },
  args: {
    r: arg.maybe.numbers('[x, y, z] radii; fits the head when left out'),
    bumps: arg.number(30, 'number of bumps'),
    amp: arg.number(0.26, 'depth of the bumps'),
    seed: arg.number(3, 'another number gives another cushion'),
    c: arg.fade(['b-12', 'b+12', 0.35, 0.95], 'colour'),
    c2: arg.maybe.fade('colour of the small tufts'),
    tufts: arg.maybe.points('small tufts: [x, y, z, radius]'),
    mat: arg.finish('flock', 'finish'),
  },
  example: {},
  make({ r, bumps, amp, seed, c, c2, tufts, mat, free }, fit) {
    const top = free ? fit.section(fit.top - 0.1, fit.head) : undefined;
    const round = free ? clamp(fit.dome) : 1;
    const wide = lerp(0.84, 1.06, round);
    const radii = r ?? (top ? [top.w * wide, 0.13, top.d * wide] : [0.34, 0.16, 0.3]);
    const parts: PartSpec[] = [
      { shape: 'fluff', r: radii, bumps, amp, seed, c, mat },
      ...(tufts ?? []).map(([x, y, z, size], i) => ({
        shape: 'fluff',
        r: [size, size * 0.8, size * 0.8],
        bumps: 9,
        amp: 0.3,
        seed: i + 5,
        at: [x, y, z],
        c: c2 ?? c,
        mat,
        nu: 14,
        nv: 9,
      })),
    ];
    return top ? { at: [top.x, fit.top - 0.05 * round, top.z], parts } : parts;
  },
});

export const drop = definePart({
  about: 'water drop with the tip up; floats beside the head unless it gets a place',
  args: {
    size: arg.number(0.1, 'radius'),
    lean: arg.number(0, 'bends the tip to one side'),
    c: arg.fade('#bfe9ff', 'colour'),
    mat: arg.finish('gloss', 'finish'),
  },
  example: { size: 0.14 },
  make({ size: s, lean, c, mat, free }, fit) {
    const { face } = fit;
    const depth = fit.section(face.y).z;
    const beside = free ? face.x + fit.reach([face.x, face.y, depth], 35) * 0.82 + s : 0;
    return {
      ...(free ? { at: [beside, face.y + face.size * 1.4, depth + 0.1], loose: true } : {}),
      shape: 'lathe',
      smooth: true,
      prof: [
        [0, -s * 0.55],
        [s * 0.42, -s * 0.42],
        [s * 0.55, 0],
        [s * 0.34, s * 0.5],
        [s * 0.1, s * 0.92],
        [0, s * 1.08],
      ],
      c,
      mat,
      nu: 16,
      nv: 12,
      ...(lean ? { deform: [['lean', lean * s, 0]] } : {}),
    };
  },
});
