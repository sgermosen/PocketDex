import * as arg from '../look/arguments.ts';
import type { PartSpec } from '../look/types.ts';
import { definePart } from './part.ts';

/** Small household objects. */
export const jingle = definePart({
  about: 'round jingle bell that hangs from its ring',
  place: { id: 'jingle', move: ['dangle', 10, 0.6] },
  args: { size: arg.number(0.08, 'radius'), c: arg.color('#f2b83c', 'colour') },
  example: { size: 0.12 },
  make({ size: s, c, free }, fit) {
    const neck = free ? fit.around(fit.neck, s) : undefined;
    const parts: PartSpec[] = [
      { shape: 'ball', r: s, at: [0, -s * 0.8, 0], c, mat: 'metal', nu: 18, nv: 12 },
      { shape: 'ring', R: s * 0.97, r: s * 0.13, at: [0, -s * 0.8, 0], c: `${c}-14`, mat: 'metal', nv: 6, nu: 18 },
      { shape: 'ball', r: s * 0.2, at: [0, -s * 1.25, s * 0.78], c: '#4a2f2a', mat: 'matte', nu: 8, nv: 6 },
      { shape: 'ring', R: s * 0.2, r: s * 0.08, at: [0, s * 0.24, 0], rot: [90, 0, 0], c, mat: 'metal', nv: 6, nu: 10 },
    ];
    return neck ? { at: [neck.at[0], neck.at[1], neck.front + s * 0.7], parts } : parts;
  },
});

export const bell = definePart({
  about: 'half-dome alarm bell with a knob: a pair of ears for a clock, or one bicycle bell',
  place: { id: 'bell', move: ['dangle', 5, 0.8] },
  args: {
    r: arg.number(0.2, 'radius'),
    c: arg.color('#eab54a', 'colour'),
    knob: arg.maybe.color('colour of the knob'),
  },
  example: { r: 0.22 },
  make({ r, c, knob, free }) {
    const parts: PartSpec[] = [
      {
        shape: 'tube',
        path: [
          [0, -0.06, 0],
          [0, 0.1, 0],
        ],
        r: r * 0.2,
        c: `${c}-20`,
        mat: 'metal',
        nu: 10,
      },
      {
        shape: 'lathe',
        prof: [
          [r * 0.55, 0.055],
          [r * 0.98, 0.04, 0.012],
          [r * 1.03, 0.066, 0.014],
          [r * 0.96, 0.1, 0.03],
          [r * 0.8, r * 0.62, r * 0.4],
          [r * 0.3, r * 0.86, r * 0.2],
          [0, r * 0.88],
        ],
        c,
        mat: 'metal',
      },
      { shape: 'ball', r: r * 0.17, at: [0, r * 0.96, 0], c: knob ?? `${c}+12`, mat: 'metal', nu: 12, nv: 8 },
    ];
    return { on: { at: 'ear' }, mirror: free, parts };
  },
});

export const marshmallow = definePart({
  about: 'soft cylinder: marshmallow, cork, drum, cushion; on the head, or as a pair with "mirror": true',
  place: { id: 'mallow' },
  args: {
    r: arg.number(0.1, 'radius'),
    h: arg.number(0.17, 'height'),
    c: arg.fade('#fff6f0', 'colour'),
    mat: arg.finish('matte', 'finish'),
    paint: arg.maybe.paint('paint layers'),
  },
  example: { r: 0.16, h: 0.24 },
  make({ r, h, c, mat, paint, mirror }) {
    const prof = [
      [0, 0],
      [r, 0, r * 0.42],
      [r * 1.02, h * 0.5, 0.05],
      [r, h, r * 0.42],
      [0, h],
    ];
    return { on: { at: mirror ? 'horn' : 'top', sink: 0.03 }, shape: 'lathe', prof, c, mat, paint };
  },
});

export const pillow = definePart({
  about: 'plump pillow with piping; lies on the head unless it gets a place',
  place: { id: 'pillow' },
  args: {
    size: arg.numbers([0.7, 0.46], '[width, depth]'),
    puff: arg.number(0.12, 'how thick it is stuffed'),
    c: arg.fade('#ffffff', 'colour'),
    pipe: arg.color('b', 'colour of the piping'),
    paint: arg.maybe.paint('paint layers'),
    mat: arg.finish('cloth', 'finish'),
  },
  example: {},
  make({ size, puff, c, pipe, paint, mat, free }) {
    const parts: PartSpec[] = [
      {
        shape: 'slab',
        out: 'cushion',
        pinch: 0.13,
        size,
        depth: 0.05,
        bevel: 0.024,
        puff: [puff, puff * 0.8],
        rings: 5,
        rot: [-90, 0, 0],
        c,
        paint,
        mat,
      },
      { shape: 'loop', out: 'cushion', pinch: 0.13, size, r: 0.021, rot: [-90, 0, 0], c: pipe, mat: 'satin', nv: 6 },
    ];
    return free ? { on: { at: 'top', sink: -puff * 0.6 }, rot: [8, 18, -7], parts } : parts;
  },
});

export const peg = definePart({
  about: 'wooden clothes peg, jaws down; bites the top of the head unless it gets a place',
  place: { id: 'peg' },
  args: { size: arg.number(0.34, 'length'), c: arg.color('#d9a566', 'colour') },
  example: { size: 0.4 },
  make({ size: s, c, free }) {
    const half = (k: number): PartSpec => ({
      shape: 'slab',
      out: [
        [0.5, 0.5, 0.05],
        [-0.4, 0.5, 0.05],
        [-0.5, 0.1, 0.06],
        [-0.34, -0.5, 0.06],
        [0.42, -0.5, 0.04],
        [0.5, -0.15, 0.05],
      ],
      size: [s * 0.2, s],
      depth: s * 0.24,
      bevel: s * 0.035,
      at: [k * -s * 0.115, 0, 0],
      rot: [0, k > 0 ? 0 : 180, k * 5],
      c: k > 0 ? c : `${c}-8`,
      mat: 'wood',
      nu: 20,
    });
    const parts: PartSpec[] = [
      half(1),
      half(-1),
      {
        shape: 'tube',
        path: [
          [0, s * 0.06, -s * 0.16],
          [0, s * 0.06, s * 0.16],
        ],
        r: s * 0.085,
        c: '#c9ced6',
        mat: 'steel',
        nu: 14,
        nv: 2,
      },
      {
        shape: 'ring',
        R: s * 0.09,
        r: s * 0.02,
        at: [0, s * 0.06, s * 0.125],
        rot: [90, 0, 0],
        c: '#a9b0ba',
        mat: 'steel',
        nu: 14,
        nv: 6,
      },
    ];
    return free ? { on: { at: 'top', sink: -s * 0.36 }, rot: [0, 24, -6], parts } : parts;
  },
});

export const flame = definePart({
  about: 'candle, lamp or hair flame: a plump drop whose tip curls, with smaller tongues against it',
  place: { id: 'flame', on: { at: 'top', sink: 0.03 }, move: ['flicker', 0.06] },
  args: {
    size: arg.number(0.5, 'height'),
    w: arg.number(0.42, 'width compared to the height'),
    curl: arg.number(0.5, 'curl of the tip, -1..1'),
    c: arg.color('#ff8a2a', 'colour of the tip'),
    tip: arg.color('#ffd45c', 'colour of the root'),
    from: arg.number(0.75, 'start of the fade'),
    to: arg.number(0, 'end of the fade'),
    glow: arg.number(0.8, 'how strongly it shines'),
    core: arg.maybe.color('bright heart in front'),
    aura: arg.maybe.color('light around the flame'),
    licks: arg.maybe.points('small tongues: [x, y, z, size, roll]'),
  },
  example: { core: '#fff3c0', licks: [[0.1, 0.02, 0.02, 0.5, -20]] },
  make({ size: s, w, curl, c, tip, from, to, glow, core, aura, licks }) {
    const tongue = (k: number, bend: number): PartSpec => {
      const h = s * k;
      const r = s * w * k * 0.5;
      return {
        shape: 'tube',
        path: [
          [0, r * 0.62, 0],
          [-bend * h * 0.05, h * 0.3, 0],
          [-bend * h * 0.03, h * 0.55, 0],
          [bend * h * 0.1, h * 0.8, 0],
          [bend * h * 0.27, h, 0],
        ],
        r: [r * 0.86, r * 1.08, r * 0.78, r * 0.36, r * 0.05],
        caps: [1, 1],
        c: [c, tip, from, to],
        mat: 'glow',
        glow,
        ao: 0,
        nu: k > 0.8 ? 22 : 14,
        nv: k > 0.8 ? 16 : 11,
      };
    };
    return [
      tongue(1, curl),
      ...(licks ?? []).map(([x, y, z, k, roll]) => ({
        at: [x, y, z],
        rot: [0, 0, roll],
        parts: [tongue(k, -Math.sign(roll || 1) * 0.9)],
      })),
      ...(core
        ? [{ at: [0, s * 0.02, s * w * 0.34], parts: [{ ...tongue(0.52, curl), c: core, nu: 12, nv: 9 }] }]
        : []),
      ...(aura
        ? [{ shape: 'ball', r: s * 0.62, at: [0, s * 0.42, 0], c: aura, mat: 'aura', ao: 0, nu: 18, nv: 12 }]
        : []),
    ];
  },
});

export const needle = definePart({
  about: 'sewing needle or sting, tip away from the skin; at the tail end unless it gets a place',
  place: { id: 'needle' },
  args: {
    len: arg.number(0.5, 'length'),
    r: arg.number(0.022, 'thickness'),
    c: arg.color('#dfe5ee', 'colour'),
    eye: arg.maybe.flag('with an eye at the blunt end'),
  },
  example: {},
  make({ len: l, r, c, eye, free }, fit) {
    const parts: PartSpec[] = [
      {
        shape: 'tube',
        path: [
          [0, 0, 0],
          [0, l * 0.7, 0],
          [0, l, 0],
        ],
        r: [r, r * 0.95, r * 0.25],
        c,
        mat: 'steel',
        nu: 10,
      },
      ...((eye ?? !free)
        ? [
            {
              shape: 'loop',
              out: 'circle',
              size: [r * 3, r * 6.5],
              r: r * 0.62,
              at: [0, -r * 2.6, 0],
              c,
              mat: 'steel',
              nv: 6,
              nu: 16,
            },
          ]
        : []),
    ];
    return { on: { p: fit.trunk, az: 122, el: -14, sink: 0.02 }, parts };
  },
});

export const windkey = definePart({
  about: 'wind-up key for clocks and toys on the back; it turns slowly',
  place: { id: 'key', move: ['spin', 0, 0.12, 0, 1] },
  args: { size: arg.number(0.2, 'height'), c: arg.color('#eab54a', 'colour') },
  example: { on: { at: 'temple', sink: 0.02 } },
  make({ size: s, c }, fit) {
    const parts: PartSpec[] = [
      {
        shape: 'tube',
        path: [
          [0, -0.04, 0],
          [0, s * 0.75, 0],
        ],
        r: s * 0.13,
        c: `${c}-15`,
        mat: 'metal',
        nu: 10,
        nv: 3,
      },
      ...[-1, 1].map((k) => ({
        shape: 'loop',
        out: 'circle',
        size: [s * 0.8, s * 0.7],
        r: s * 0.12,
        at: [k * s * 0.42, s * 0.95, 0],
        c,
        mat: 'metal',
        nu: 20,
        nv: 7,
      })),
    ];
    return { on: { p: fit.trunk, at: 'back', sink: 0.02 }, parts };
  },
});

export const wheel = definePart({
  about: 'pair of wheels: prams, roller skates, suitcases, toy trains',
  place: { id: 'wheel', mirror: true, bone: 'root' },
  args: {
    r: arg.number(0.14, 'radius'),
    w: arg.number(0.1, 'width of the tyre'),
    x: arg.maybe.number('distance from the middle; at the sides of the figure when left out'),
    z: arg.number(0, 'how far in front'),
    c: arg.color('#4a4452', 'colour of the tyre'),
    hub: arg.color('b', 'colour of the hub'),
    mat: arg.finish('gloss', 'finish of the hub'),
  },
  example: { r: 0.18 },
  make({ r, w, x, z, c, hub, mat }, fit) {
    return {
      at: [x ?? fit.stance(r).w * 0.9, r, z],
      rot: [0, 0, -90],
      parts: [
        {
          shape: 'lathe',
          prof: [
            [0, -w * 0.36],
            [r * 0.6, -w * 0.36, w * 0.1],
            [r * 0.66, -w / 2, w * 0.1],
            [r, -w / 2, w * 0.4],
            [r, w / 2, w * 0.4],
            [r * 0.66, w / 2, w * 0.12],
            [r * 0.6, w * 0.3],
          ],
          c,
          mat: 'rubber',
        },
        {
          shape: 'lathe',
          prof: [
            [r * 0.64, 0],
            [r * 0.62, w * 0.36, w * 0.1],
            [r * 0.24, w * 0.4, w * 0.1],
            [r * 0.2, w * 0.56, w * 0.08],
            [0, w * 0.6],
          ],
          c: hub,
          mat,
        },
      ],
    };
  },
});

export const button = definePart({
  about: 'sewing button with four holes, on the belly unless it gets a place',
  place: { id: 'button' },
  args: {
    size: arg.number(0.2, 'width'),
    c: arg.color('b', 'colour'),
    hole: arg.maybe.color('colour of the holes'),
    mat: arg.finish('gloss', 'finish'),
  },
  example: { size: 0.3 },
  make({ size: s, c, hole, mat, free }, fit) {
    const holes = [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ].map(([x, y]) => ({
      shape: 'slab',
      out: 'circle',
      size: [s * 0.14, s * 0.14],
      depth: 0.008,
      bevel: 0.003,
      half: true,
      at: [x * s * 0.13, y * s * 0.13, s * 0.102],
      c: hole ?? `${c}-55`,
      mat: 'matte',
      nu: 9,
    }));
    const parts: PartSpec[] = [
      { shape: 'slab', out: 'circle', size: [s, s], depth: s * 0.2, bevel: s * 0.08, c, mat, nu: 24 },
      {
        shape: 'loop',
        out: 'circle',
        size: [s * 0.84, s * 0.84],
        r: s * 0.07,
        at: [0, 0, s * 0.09],
        c: `${c}-8`,
        mat,
        nu: 22,
        nv: 6,
      },
      ...holes,
    ];
    const belly = { p: fit.trunk, az: 0, y: fit.trunk === 'torso' ? 0.5 : 0.2 };
    return free ? { on: belly, rot: [-90, 0, 0], parts } : parts;
  },
});
