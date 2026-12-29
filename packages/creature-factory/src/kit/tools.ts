import { clamp, lerp, range, TAU } from '../geometry/math.ts';
import * as arg from '../look/arguments.ts';
import type { PartSpec } from '../look/types.ts';
import { bead, circle, rod } from './build.ts';
import { definePart } from './part.ts';

/** Handles, springs, lamps, umbrellas: mechanical things and things to hold. */
const finish = arg.maybe.finish('finish; the finish of the whole creature when left out');

export const handle = definePart({
  about: 'handle: ear of a cup at the side, bail of a bucket over the head, or a small grip on top',
  place: { id: 'handle' },
  args: {
    kind: arg.choice('cup', ['cup', 'bucket', 'grip'], 'cup, bucket, or grip'),
    size: arg.maybe.number('size; fits the figure when left out'),
    r: arg.maybe.number('thickness'),
    c: arg.fade('b', 'colour'),
    knob: arg.maybe.color('ball joints or wooden grip'),
    mat: finish,
  },
  example: { kind: 'cup' },
  make({ kind, size, r, c, knob, mat }, fit) {
    const middle = fit.section((fit.bottom + fit.top) * 0.5);
    if (kind === 'bucket') {
      const rim = fit.section(fit.top - 0.06, fit.head);
      const R = size ?? rim.w + 0.02;
      const thick = r ?? 0.026;
      const y = fit.top - 0.05;
      return {
        at: [rim.x, y, rim.z],
        parts: [
          {
            shape: 'tube',
            path: range(9).map((i) => [Math.cos((i / 8) * Math.PI) * R, Math.sin((i / 8) * Math.PI) * R * 0.98, 0]),
            r: thick,
            c,
            mat,
            nu: 10,
            nv: 22,
          },
          ...(knob
            ? [
                ...[-1, 1].map((k) => bead([k * R, 0, 0], thick * 1.9, knob, mat)),
                {
                  shape: 'tube',
                  path: [-0.36, -0.18, 0, 0.18, 0.36].map((a) => [Math.sin(a) * R, Math.cos(a) * R * 0.98, 0]),
                  r: thick * 1.9,
                  c: knob,
                  mat: 'wood',
                  nu: 12,
                },
              ]
            : []),
        ],
      };
    }
    if (kind === 'grip') {
      const s = size ?? 0.17;
      const thick = r ?? 0.032;
      return {
        on: { at: 'top', sink: 0.02 },
        parts: [
          {
            shape: 'tube',
            path: [
              [-s, -0.02, 0],
              [-s, s * 0.52, 0],
              [-s * 0.62, s * 0.82, 0],
              [s * 0.62, s * 0.82, 0],
              [s, s * 0.52, 0],
              [s, -0.02, 0],
            ],
            r: thick,
            c,
            mat,
            nu: 11,
            nv: 20,
          },
        ],
      };
    }
    const s = size ?? (fit.top - fit.bottom) * 0.25;
    const thick = r ?? s * 0.2;
    return {
      at: [middle.x + middle.w - thick * 0.5, (fit.bottom + fit.top) * 0.5, middle.z],
      parts: [
        {
          shape: 'tube',
          path: [
            [-thick, s * 0.72, 0],
            [s * 0.42, s * 0.86, 0],
            [s * 0.86, s * 0.34, 0],
            [s * 0.78, -s * 0.36, 0],
            [s * 0.3, -s * 0.8, 0],
            [-thick, -s * 0.72, 0],
          ],
          r: [thick * 1.15, thick, thick * 0.95, thick * 0.95, thick, thick * 1.1],
          asp: [1.12, 0.9],
          c,
          mat,
          nu: 12,
          nv: 20,
        },
      ],
    };
  },
});

export const spout = definePart({
  about: 'spout at the side: teapot, watering can with a sprinkler head, or a tap',
  place: { id: 'spout' },
  args: {
    kind: arg.choice('tea', ['tea', 'can', 'tap'], 'tea, can, or tap'),
    size: arg.maybe.number('length; fits the figure when left out'),
    side: arg.number(-1, "-1 = the viewer's left, 1 = right"),
    c: arg.fade('a', 'colour'),
    c2: arg.maybe.color('sprinkler head, rim or handle of the tap'),
    mat: finish,
  },
  example: { kind: 'tea' },
  make({ kind, size, side: k, c, c2, mat }, fit) {
    const low = kind === 'tap' ? 0.5 : 0.32;
    const y = lerp(fit.bottom, fit.top, low);
    const cut = fit.section(y);
    const s = size ?? (fit.top - fit.bottom) * (kind === 'tap' ? 0.24 : 0.46);
    const base = Array.isArray(c) ? c[0] : c;
    const at = [cut.x + k * (cut.w - s * 0.06), y, cut.z];
    const tube = (path: number[][], r: number[], more: Partial<PartSpec> = {}): PartSpec => ({
      shape: 'tube',
      path: path.map(([x, up, z]) => [k * x * s, up * s, (z ?? 0) * s]),
      r: r.map((v) => v * s),
      c,
      mat,
      nu: 15,
      ...more,
    });
    if (kind === 'tap') {
      return {
        at,
        parts: [
          tube(
            [
              [-0.1, 0, 0],
              [0.5, 0.02, 0],
              [0.86, -0.04, 0],
              [0.96, -0.42, 0],
            ],
            [0.15, 0.14, 0.14, 0.15],
          ),
          { shape: 'ring', R: s * 0.14, r: s * 0.05, at: [k * 0.96 * s, -0.42 * s, 0], c: `${base}-8`, mat, nv: 6 },
          rod([k * 0.44 * s, 0, 0], [k * 0.44 * s, s * 0.34, 0], s * 0.07, base, mat),
          {
            shape: 'tube',
            path: [
              [k * 0.44 * s - s * 0.24, s * 0.36, 0],
              [k * 0.44 * s + s * 0.24, s * 0.36, 0],
            ],
            r: s * 0.075,
            c: c2 ?? base,
            mat,
            nu: 11,
          },
        ],
      };
    }
    if (kind === 'can') {
      return {
        at,
        parts: [
          tube(
            [
              [-0.1, -0.1, 0],
              [0.4, 0.26, 0],
              [0.86, 0.72, 0],
            ],
            [0.16, 0.11, 0.085],
          ),
          {
            at: [k * 0.88 * s, 0.74 * s, 0],
            rot: [0, 0, -k * 48],
            parts: [
              {
                shape: 'lathe',
                prof: [
                  [s * 0.08, 0],
                  [s * 0.24, s * 0.16, s * 0.03],
                  [s * 0.24, s * 0.21, s * 0.02],
                  [0, s * 0.25],
                ],
                c: c2 ?? base,
                mat,
                paint: [{ p: 'dots', c: `${c2 ?? base}-40`, nu: 9, nv: 3, r: s * 0.018, v: [0.68, 1] }],
              },
            ],
          },
        ],
      };
    }
    return {
      at,
      parts: [
        tube(
          [
            [-0.12, -0.12, 0],
            [0.34, 0.04, 0],
            [0.5, 0.42, 0],
            [0.82, 0.68, 0],
          ],
          [0.24, 0.17, 0.115, 0.1],
        ),
        {
          at: [k * 0.84 * s, 0.7 * s, 0],
          rot: [0, 0, -k * 50],
          parts: [{ shape: 'ring', R: s * 0.085, r: s * 0.034, c: c2 ?? base, mat, nv: 6, nu: 14 }],
        },
      ],
    };
  },
});

export const lid = definePart({
  about: 'lid with a knob for pots, jars, teapots, bins; lies on the head like a flat hat',
  place: { id: 'lid', move: ['dangle', 3, 0.6] },
  args: {
    r: arg.maybe.number('radius; as wide as the head when left out'),
    h: arg.number(0.42, 'height compared to the radius'),
    c: arg.fade('b', 'colour'),
    knob: arg.maybe.color('colour of the knob'),
    tilt: arg.number(6, 'lifted at one side, in degrees'),
    bands: arg.maybe.bands('rings'),
    mat: finish,
  },
  example: { knob: 'a' },
  make({ r, h, c, knob, tilt, bands, mat }, fit) {
    const top = fit.section(fit.top - 0.05, fit.head);
    const R = r ?? top.w * 1.04;
    const sink = fit.dome > 0.6 ? fit.top - fit.seat(R * 0.86) : 0.02;
    return {
      on: { at: 'top', sink },
      rot: [0, 0, tilt],
      parts: [
        {
          shape: 'lathe',
          prof: [
            [0, 0],
            [R * 1.04, 0, R * 0.05],
            [R * 1.05, R * 0.1, R * 0.05],
            [R * 0.86, R * h * 0.7, R * 0.4],
            [0, R * h],
          ],
          c,
          bands,
          mat,
        },
        {
          shape: 'lathe',
          prof: [
            [R * 0.1, 0],
            [R * 0.09, R * 0.08, R * 0.04],
            [R * 0.19, R * 0.2, R * 0.09],
            [R * 0.13, R * 0.33, R * 0.08],
            [0, R * 0.35],
          ],
          at: [0, R * h * 0.97, 0],
          c: knob ?? c,
          mat,
          nu: 16,
        },
      ],
    };
  },
});

export const spring = definePart({
  about: 'coil spring that grows upwards: jack-in-the-box, antenna, a leg ("bone": "root")',
  place: { id: 'spring' },
  args: {
    r: arg.number(0.13, 'radius of the coil'),
    h: arg.number(0.34, 'height'),
    turns: arg.number(4, 'number of turns'),
    wire: arg.number(0.022, 'thickness of the wire'),
    bend: arg.number(0, 'bends to the side, in degrees'),
    c: arg.color('#c9ced6', 'colour'),
    mat: arg.finish('steel', 'finish'),
  },
  example: { h: 0.4 },
  make({ r, h, turns, wire, bend, c, mat }) {
    const steps = Math.round(turns * 9);
    return {
      on: { at: 'top', sink: 0.03 },
      parts: [
        {
          shape: 'tube',
          path: range(steps + 1).map((i) => {
            const a = (i / steps) * turns * TAU;
            return [Math.sin(a) * r, (i / steps) * h, Math.cos(a) * r];
          }),
          r: wire,
          c,
          mat,
          nu: 7,
          nv: Math.round(turns * 14),
          ...(bend ? { deform: [['bend', bend, 'z']] } : {}),
        },
      ],
    } as PartSpec;
  },
});

export const rope = definePart({
  about: 'rope wound around the body, with a knot and two ends in front',
  place: { id: 'rope' },
  args: {
    y: arg.maybe.number('height of the lowest turn'),
    n: arg.number(2, 'turns'),
    r: arg.number(0.032, 'thickness'),
    knot: arg.flag(true, 'knot in front'),
    c: arg.color('#d9b67a', 'colour'),
    mat: arg.finish('cloth', 'finish'),
  },
  example: {},
  make({ y, n, r, knot, c, mat }, fit) {
    const low = y ?? (fit.bottom + fit.face.chin) / 2 - r * n;
    const rings = range(n).map((i): PartSpec => {
      const height = low + i * r * 1.8;
      const round = fit.around(height, r);
      return {
        at: [...round.at],
        rot: [0, i * 24, i % 2 ? 1.5 : -1.5],
        parts: [
          {
            shape: 'ring',
            R: round.R,
            r,
            plan: round.plan,
            flute: { n: 34, a: 0.14, twist: 0 },
            c: i % 2 ? `${c}-7` : c,
            mat,
            nv: 8,
          },
        ],
      };
    });
    if (!knot) return { at: [0, 0, 0], parts: rings };
    const middle = fit.around(low + (n - 1) * r * 0.9, r);
    const end = (k: number): PartSpec => ({
      shape: 'tube',
      path: [
        [0, 0, 0],
        [k * r * 2, -r * 1.6, r * 0.6],
        [k * r * 2.8, -r * 5, r * 0.2],
      ],
      r: [r * 0.9, r * 0.92, r * 1.05],
      c,
      mat,
      nu: 9,
    });
    return {
      at: [0, 0, 0],
      parts: [
        ...rings,
        {
          at: [middle.at[0], middle.at[1], middle.front + r * 0.4],
          parts: [bead([0, 0, 0], [r * 1.9, r * 1.6, r * 1.3], `${c}+6`, mat), end(-1), end(1)],
        },
      ],
    };
  },
});

export const gear = definePart({
  about: 'cog wheel that turns slowly; at the side unless it gets a place',
  place: { id: 'gear', move: ['spin', 0, 0.1, 0, 2] },
  args: {
    size: arg.number(0.3, 'width'),
    teeth: arg.number(9, 'number of teeth'),
    c: arg.color('#eab54a', 'colour'),
    hub: arg.maybe.color('colour of the hub'),
    mat: arg.finish('metal', 'finish'),
  },
  example: {},
  make({ size: s, teeth, c, hub, mat, free }, fit) {
    const parts: PartSpec[] = [
      {
        shape: 'slab',
        out: 'gear',
        points: teeth,
        size: [s, s],
        depth: s * 0.2,
        bevel: s * 0.035,
        c,
        mat,
        nu: teeth * 8,
      },
      {
        shape: 'loop',
        out: 'circle',
        size: [s * 0.46, s * 0.46],
        r: s * 0.045,
        at: [0, 0, s * 0.1],
        c: `${c}-12`,
        mat,
        nu: 20,
        nv: 6,
      },
      bead([0, 0, s * 0.09], [s * 0.12, s * 0.12, s * 0.08], hub ?? `${c}-26`, mat),
    ];
    if (!free) return parts;
    const y = fit.face.y + fit.face.size * 1.1;
    const cut = fit.section(y);
    return { at: [cut.x + cut.w * 0.96 + s * 0.26, y, cut.z + s * 0.1], parts };
  },
});

export const key = definePart({
  about: 'old door key; on the belly unless it gets a place',
  place: { id: 'key', move: ['dangle', 8, 0.6] },
  hangs: 0.03,
  args: {
    size: arg.maybe.number('length'),
    c: arg.color('#eab54a', 'colour'),
    bow: arg.choice('circle', [], 'outline of the grip: circle, heart, flower, star...'),
    mat: arg.finish('metal', 'finish'),
  },
  example: { bow: 'heart' },
  make({ size, c, bow, mat, free }, fit) {
    const s = size ?? (free ? clamp((fit.neck - fit.bottom) * 0.86, 0.2, 0.36) : 0.34);
    const parts: PartSpec[] = [
      {
        shape: 'loop',
        out: bow,
        size: [s * 0.42, s * 0.42],
        r: s * 0.052,
        at: [0, -s * 0.18, 0],
        c,
        mat,
        nu: 26,
        nv: 7,
      },
      rod([0, -s * 0.38, 0], [0, -s, 0], s * 0.045, c, mat),
      { shape: 'ring', R: s * 0.055, r: s * 0.028, at: [0, -s * 0.46, 0], c: `${c}-10`, mat, nv: 6, nu: 12 },
      ...[0.78, 0.92].map((k, i) => ({
        shape: 'ball',
        r: [s * (i ? 0.09 : 0.075), s * 0.036, s * 0.034],
        sq: [4, 4],
        at: [s * 0.08, -s * k, 0],
        c,
        mat,
        nu: 10,
        nv: 7,
      })),
    ];
    if (!free) return parts;
    const y = fit.neck;
    return { at: [fit.section(y).x, y, fit.section(y).front + 0.03], rot: [-8, 0, 0], parts };
  },
});

export const bulb = definePart({
  about: 'light bulb with a screw base: an idea above the head, or a nose; tip up',
  place: { id: 'bulb', on: { at: 'top', sink: 0.02 } },
  args: {
    r: arg.number(0.12, 'radius of the glass'),
    c: arg.color('#ffe9a8', 'colour of the light'),
    base: arg.color('#c9ced6', 'colour of the screw'),
    mat: arg.finish('ember', 'ember when it shines, glass or gloss when it is off'),
  },
  example: {},
  make({ r, c, base, mat }) {
    return [
      {
        shape: 'lathe',
        prof: [
          [r * 0.36, 0],
          [r * 0.44, r * 0.1, r * 0.04],
          [r * 0.4, r * 0.18, r * 0.03],
          [r * 0.46, r * 0.28, r * 0.04],
          [r * 0.4, r * 0.36, r * 0.03],
          [r * 0.46, r * 0.46, r * 0.04],
          [r * 0.38, r * 0.6],
        ],
        c: base,
        mat: 'steel',
        nu: 16,
      },
      {
        shape: 'lathe',
        smooth: true,
        prof: [
          [r * 0.4, 0],
          [r * 0.5, r * 0.3],
          [r * 0.94, r * 0.84],
          [r, r * 1.3],
          [r * 0.72, r * 1.96],
          [0, r * 2.2],
        ],
        at: [0, r * 0.52, 0],
        c,
        mat,
      },
    ];
  },
});

export const lantern = definePart({
  about: 'small lantern that shines, hangs from its ring: in a hand, on a tail, on a stick',
  place: { id: 'lantern', move: ['dangle', 10, 0.6] },
  hangs: 0.1,
  args: {
    size: arg.number(0.26, 'height'),
    c: arg.color('#3f4a5a', 'colour of the frame'),
    light: arg.color('#ffd45c', 'colour of the light'),
    mat: arg.finish('gloss', 'finish of the frame'),
  },
  example: { on: { at: 'temple' } },
  make({ size: s, c, light, mat }) {
    return [
      { shape: 'ring', R: s * 0.11, r: s * 0.028, at: [0, -s * 0.05, 0], rot: [90, 0, 0], c, mat, nv: 6, nu: 14 },
      {
        shape: 'lathe',
        prof: [
          [0, -s * 0.1],
          [s * 0.1, -s * 0.14, s * 0.03],
          [s * 0.36, -s * 0.36, s * 0.04],
          [s * 0.33, -s * 0.42, s * 0.02],
          [0, -s * 0.42],
        ],
        c,
        mat,
        nu: 18,
      },
      {
        shape: 'lathe',
        smooth: true,
        prof: [
          [s * 0.22, -s * 0.9],
          [s * 0.3, -s * 0.68],
          [s * 0.24, -s * 0.4],
        ],
        c: light,
        mat: 'glow',
        glow: 0.75,
        nu: 16,
      },
      ...circle(4, s * 0.285, 0, () => rod([0, -s * 0.4, 0], [0, -s * 0.9, 0], s * 0.026, c, mat, { nu: 7 }), 45),
      {
        shape: 'lathe',
        prof: [
          [0, -s],
          [s * 0.32, -s, s * 0.03],
          [s * 0.34, -s * 0.9, s * 0.03],
          [0, -s * 0.88],
        ],
        c,
        mat,
        nu: 18,
      },
    ];
  },
});

export const umbrella = definePart({
  about: 'umbrella above the head, open or closed; hold it with "holds" of the arm or let it stand on the head',
  place: { id: 'umbrella', move: ['dangle', 4, 0.45] },
  args: {
    r: arg.maybe.number('radius of the canopy'),
    stick: arg.maybe.number('length of the stick'),
    open: arg.flag(true, 'open or closed'),
    n: arg.number(8, 'panels'),
    c: arg.color('b', 'colour'),
    c2: arg.maybe.color('colour of every second panel'),
    handle: arg.color('#b98452', 'colour of stick and hook'),
    mat: arg.finish('satin', 'finish'),
  },
  example: { c2: '#fff6e6' },
  make({ r, stick, open, n, c, c2, handle: wood, mat, free }, fit) {
    const R = r ?? (free ? fit.section(fit.face.y).w * 1.12 : 0.4);
    const h = stick ?? R * 0.9;
    const paint = c2 ? [{ p: 'stripes', c: c2, n: n / 2, w: 0.5, shift: 0.25 }] : undefined;
    const canopy: PartSpec = open
      ? {
          shape: 'lathe',
          prof: [
            [R * 0.94, -R * 0.03],
            [R, 0, R * 0.02],
            [R * 0.86, R * 0.27, R * 0.3],
            [R * 0.4, R * 0.5, R * 0.3],
            [0, R * 0.56],
          ],
          flute: { n, a: -0.075, from: 0, to: 0.95 },
          at: [0, h, 0],
          c,
          paint,
          mat,
          nu: n * 6,
        }
      : {
          shape: 'lathe',
          prof: [
            [R * 0.05, -R * 0.9],
            [R * 0.17, -R * 0.62, R * 0.1],
            [R * 0.11, R * 0.2, R * 0.1],
            [0, R * 0.3],
          ],
          flute: { n, a: 0.16, twist: 60 },
          at: [0, h, 0],
          c,
          paint,
          mat,
          nu: n * 4,
        };
    const parts: PartSpec[] = [
      rod([0, 0, 0], [0, h + R * 0.5, 0], R * 0.032, wood, 'wood', { nu: 9 }),
      canopy,
      bead([0, h + R * (open ? 0.58 : 0.33), 0], R * 0.055, wood, 'wood'),
      ...(free
        ? []
        : [
            {
              shape: 'tube',
              path: [
                [0, 0.02, 0],
                [0, -R * 0.16, 0],
                [R * 0.1, -R * 0.27, 0],
                [R * 0.2, -R * 0.17, 0],
              ],
              r: R * 0.045,
              c: wood,
              mat: 'wood',
              nu: 9,
            } as PartSpec,
          ]),
    ];
    return free ? { on: { at: 'top', sink: 0.03 }, rot: [0, 0, -7], parts } : parts;
  },
});

export const balloon = definePart({
  about: 'balloon on a string; tied to the head unless it gets a place',
  place: { id: 'balloon', move: ['sway', 5, 0.35] },
  args: {
    r: arg.number(0.2, 'radius'),
    string: arg.number(0.34, 'length of the string'),
    out: arg.choice('round', ['round', 'heart', 'star'], 'round, heart, or star'),
    c: arg.fade('b', 'colour'),
    paint: arg.maybe.paint('paint layers'),
    mat: arg.finish('gloss', 'finish'),
  },
  example: {},
  make({ r, string: l, out, c, paint, mat, free }) {
    const base = Array.isArray(c) ? c[0] : c;
    const body: PartSpec =
      out === 'round'
        ? {
            shape: 'lathe',
            smooth: true,
            prof: [
              [0, 0],
              [r * 0.24, r * 0.16],
              [r * 0.86, r * 0.92],
              [r, r * 1.44],
              [r * 0.7, r * 2.1],
              [0, r * 2.36],
            ],
            at: [l * 0.2, l, 0],
            c,
            paint,
            mat,
          }
        : {
            shape: 'slab',
            out,
            inner: 0.6,
            blunt: 0.16,
            size: [r * 2.3, r * 2.2],
            depth: r * 0.4,
            bevel: r * 0.18,
            puff: r * 0.4,
            rings: 5,
            at: [l * 0.2, l + r * 1.02, 0],
            c,
            paint,
            mat,
          };
    const parts: PartSpec[] = [
      {
        shape: 'tube',
        path: [
          [0, 0, 0],
          [-l * 0.08, l * 0.4, 0],
          [l * 0.18, l * 0.76, 0],
          [l * 0.2, l, 0],
        ],
        r: 0.0095,
        c: '#f4efe6',
        mat: 'satin',
        nu: 6,
      },
      {
        shape: 'lathe',
        prof: [
          [0, -r * 0.12],
          [r * 0.14, -r * 0.12, r * 0.03],
          [r * 0.05, r * 0.04],
        ],
        at: [l * 0.2, l, 0],
        c: `${base}-14`,
        mat,
        nu: 10,
      },
      body,
    ];
    return free ? { on: { at: 'horn', sink: 0.01, upright: 1 }, parts } : parts;
  },
});

export const propeller = definePart({
  about: 'propeller that spins: on a cap, on the nose of a plane ("axis": "z"), or as a rotor',
  place: { id: 'propeller', on: { at: 'top', sink: 0.01 } },
  args: {
    r: arg.number(0.3, 'length of a blade'),
    n: arg.number(2, 'blades'),
    stick: arg.number(0.08, 'length of the shaft'),
    axis: arg.choice('y', ['y', 'z'], 'y: lies flat on top; z: faces the viewer'),
    speed: arg.number(0.6, 'turns per second'),
    c: arg.color('b', 'colour of the blades'),
    c2: arg.maybe.color('colour of every second blade'),
    hub: arg.color('#eab54a', 'colour of the hub'),
    mat: arg.finish('gloss', 'finish'),
  },
  example: { c2: 'a+20' },
  make({ r, n, stick, axis, speed, c, c2, hub, mat }) {
    const blades = range(n).map(
      (i): PartSpec => ({
        rot: [0, (i / n) * 360, 0],
        parts: [
          {
            shape: 'slab',
            out: 'drop',
            size: [r * 0.36, r],
            depth: 0.026,
            bevel: 0.011,
            at: [r * 0.5, 0, 0],
            rot: [-72, 0, 90],
            c: c2 && i % 2 ? c2 : c,
            mat,
            nu: 20,
          },
        ],
      }),
    );
    const rotor: PartSpec[] = [
      rod([0, -0.02, 0], [0, stick, 0], r * 0.05, hub, 'metal'),
      {
        id: 'rotor',
        at: [0, stick, 0],
        move: ['spin', 0, speed, 0, 1],
        parts: [...blades, bead([0, r * 0.02, 0], [r * 0.12, r * 0.09, r * 0.12], hub, 'metal')],
      },
    ];
    return axis === 'z' ? [{ rot: [90, 0, 0], parts: rotor }] : rotor;
  },
});

export const flag = definePart({
  about: 'flag or pennant on a pole that waves',
  place: { id: 'flag', on: { at: 'top', sink: 0.02 } },
  args: {
    kind: arg.choice('flag', ['flag', 'pennant'], 'flag or pennant'),
    size: arg.numbers([0.3, 0.2], '[length, height] of the cloth'),
    pole: arg.number(0.42, 'length of the pole'),
    side: arg.number(1, '1 blows to the right, -1 to the left'),
    c: arg.fade('b', 'colour'),
    poleC: arg.color('#b98452', 'colour of the pole'),
    paint: arg.maybe.paint('paint layers'),
    mat: arg.finish('cloth', 'finish'),
  },
  example: { kind: 'pennant' },
  make({ kind, size: [l, h], pole, side: k, c, poleC, paint, mat }) {
    const outline =
      kind === 'pennant'
        ? [
            [-0.5, 0.5, 0.02],
            [0.5, 0, 0.05],
            [-0.5, -0.5, 0.02],
          ]
        : [
            [-0.5, 0.5, 0.02],
            [0.5, 0.46, 0.05],
            [0.5, -0.46, 0.05],
            [-0.5, -0.5, 0.02],
          ];
    return [
      rod([0, -0.02, 0], [0, pole, 0], 0.014, poleC, 'wood', { nu: 8 }),
      bead([0, pole, 0], 0.026, `${poleC}+20`, 'gloss'),
      {
        id: 'flagCloth',
        at: [k * 0.008, pole - h * 0.62, 0],
        move: ['sway', 9, 0.7, 0, 1],
        parts: [
          {
            shape: 'slab',
            out: outline.slice().reverse(),
            size: [k * l, h],
            depth: 0.024,
            bevel: 0.01,
            puff: 0.001,
            rings: 5,
            at: [k * l * 0.5, 0, 0],
            c,
            paint,
            mat,
            deform: [['wave', l * 0.07, 1.1, 0.6]],
            nu: 30,
          },
        ],
      },
    ];
  },
});

export const bunting = definePart({
  about: 'garland of small pennants around the body',
  place: { id: 'bunting' },
  args: {
    y: arg.maybe.number('height'),
    n: arg.number(10, 'pennants'),
    size: arg.number(0.13, 'length of a pennant'),
    cs: arg.colors(['#f0605a', '#ffd45c', '#6cc5f0', '#8fd07a'], 'colours in turns'),
    cord: arg.color('#fff6e6', 'colour of the cord'),
    out: arg.choice('flag', ['flag', 'circle', 'heart', 'star'], 'flag, circle, heart, or star'),
    mat: arg.finish('cloth', 'finish'),
  },
  example: {},
  make({ y, n, size: s, cs, cord, out, mat }, fit) {
    const height = y ?? fit.neck;
    const cut = fit.section(height);
    const shape =
      out === 'flag'
        ? [
            [-0.42, 0.5, 0.03],
            [0.42, 0.5, 0.03],
            [0, -0.5, 0.05],
          ].reverse()
        : out;
    return {
      at: [cut.x, 0, cut.z],
      parts: [
        {
          shape: 'ring',
          R: [cut.w + 0.01, cut.d + 0.01],
          r: 0.012,
          plan: cut.plan,
          at: [0, height, 0],
          c: cord,
          mat: 'satin',
          nv: 6,
        },
        ...circle(n, [cut.w + 0.012, cut.d + 0.012], height, (i) => ({
          shape: 'slab',
          out: shape,
          size: [s, s],
          depth: 0.02,
          bevel: 0.008,
          at: [0, -s * 0.5, 0.006],
          rot: [-4, 0, 0],
          c: cs[i % cs.length],
          mat,
          nu: 14,
        })),
      ],
    };
  },
});

const TOOLS = ['spoon', 'brush', 'pencil', 'broom', 'wand', 'straw', 'hammer', 'glass'] as const;

export const tool = definePart({
  about: 'something to hold, long axis up, grip at the origin: put it in "holds" of an arm or give it a place',
  place: { id: 'tool' },
  args: {
    kind: arg.choice(
      'spoon',
      TOOLS,
      'spoon, brush (paint), pencil, broom, wand (star), straw (drinking), hammer, glass (magnifier)',
    ),
    size: arg.number(0.5, 'length'),
    c: arg.color('#c9955c', 'colour of the handle'),
    c2: arg.maybe.color('colour of the head: bristles, star, straw stripes, lens rim'),
    mat: arg.maybe.finish('finish of the handle'),
  },
  example: { kind: 'wand', c2: '#ffd45c', on: { at: 'temple', upright: 1 } },
  make({ kind, size: s, c, c2, mat }) {
    const wood = mat ?? 'wood';
    const shaft = (to: number, r = 0.035, color = c, finishOf = wood) =>
      rod([0, -s * 0.28, 0], [0, s * to, 0], s * r, color, finishOf);
    const kinds: Record<string, () => PartSpec[]> = {
      spoon: () => [
        shaft(0.42),
        {
          shape: 'ball',
          r: [s * 0.14, s * 0.19, s * 0.06],
          at: [0, s * 0.56, 0],
          deform: [['dent', [0, 0], [s * 0.11, s * 0.15], s * 0.05]],
          c: c2 ?? c,
          mat: mat ?? 'wood',
        },
      ],
      brush: () => [
        shaft(0.36),
        {
          shape: 'lathe',
          prof: [
            [s * 0.045, 0],
            [s * 0.06, s * 0.03, s * 0.01],
            [s * 0.06, s * 0.13, s * 0.01],
            [s * 0.05, s * 0.14],
          ],
          at: [0, s * 0.34, 0],
          c: '#c9ced6',
          mat: 'steel',
          nu: 14,
        },
        {
          shape: 'tube',
          path: [
            [0, s * 0.46, 0],
            [0, s * 0.58, 0],
            [s * 0.03, s * 0.72, 0],
          ],
          r: [s * 0.055, s * 0.075, s * 0.012],
          c: c2 ?? '#f0605a',
          mat: 'satin',
          nu: 12,
        },
      ],
      pencil: () => [
        {
          shape: 'lathe',
          prof: [
            [0, -s * 0.36],
            [s * 0.05, -s * 0.36, s * 0.02],
            [s * 0.05, s * 0.4, 0],
            [s * 0.018, s * 0.54, 0],
            [0, s * 0.58],
          ],
          sec: 2.6,
          c,
          bands: [
            [0, 0.1, '#ff9db0'],
            [0.1, 0.16, '#c9ced6'],
            [0.84, 0.95, '#f3dcb4'],
            [0.95, 1, c2 ?? '#4a4452'],
          ],
          mat: mat ?? 'gloss',
          nu: 14,
        },
      ],
      broom: () => [
        shaft(0.4),
        {
          shape: 'lathe',
          prof: [
            [s * 0.05, s * 0.36],
            [s * 0.1, s * 0.44, s * 0.04],
            [s * 0.18, s * 0.78, s * 0.02],
            [0, s * 0.8],
          ],
          stretch: [1.2, 1, 0.7],
          flute: { n: 12, a: 0.1 },
          c: c2 ?? '#ecc77c',
          bands: [[0.1, 0.2, `${c2 ?? '#ecc77c'}-30`]],
          mat: 'flock',
          nu: 24,
        },
      ],
      wand: () => [shaft(0.4, 0.026), { use: 'star', size: s * 0.38, c: c2 ?? '#ffd45c', at: [0, s * 0.54, 0] }],
      straw: () => [
        {
          shape: 'tube',
          path: [
            [0, -s * 0.3, 0],
            [0, s * 0.34, 0],
            [s * 0.05, s * 0.44, 0],
            [s * 0.26, s * 0.58, 0],
          ],
          r: s * 0.045,
          c,
          paint: c2 ? [{ p: 'stripes', c: c2, n: 2, slant: 3.4 }] : undefined,
          mat: mat ?? 'gloss',
          nu: 12,
          nv: 14,
        },
      ],
      hammer: () => [
        shaft(0.44),
        {
          shape: 'lathe',
          prof: [
            [0, -s * 0.19],
            [s * 0.09, -s * 0.19, s * 0.02],
            [s * 0.075, -s * 0.06, s * 0.02],
            [s * 0.075, s * 0.1, s * 0.02],
            [s * 0.03, s * 0.2, s * 0.02],
            [0, s * 0.2],
          ],
          at: [0, s * 0.46, 0],
          rot: [0, 0, 90],
          c: c2 ?? '#aab2bd',
          mat: 'steel',
          nu: 16,
        },
      ],
      glass: () => [
        shaft(0.18, 0.05),
        {
          shape: 'loop',
          out: 'circle',
          size: [s * 0.5, s * 0.5],
          r: s * 0.036,
          at: [0, s * 0.45, 0],
          c: c2 ?? '#eab54a',
          mat: 'metal',
          nu: 28,
          nv: 7,
        },
        {
          shape: 'slab',
          out: 'circle',
          size: [s * 0.48, s * 0.48],
          depth: s * 0.03,
          bevel: s * 0.012,
          puff: s * 0.02,
          at: [0, s * 0.45, 0],
          c: '#dff3ff',
          mat: 'glass',
        },
      ],
    };
    return (kinds[kind] ?? kinds.spoon)();
  },
});
