import { clamp, range } from '../geometry/math.ts';
import * as arg from '../look/arguments.ts';
import type { PartSpec } from '../look/types.ts';
import { bead, circle, rod } from './build.ts';
import { definePart } from './part.ts';

/** Houses, castles, vehicles, machines and paper things. */
const finish = arg.maybe.finish('finish; the finish of the whole creature when left out');

export const book = definePart({
  about: 'book: closed and standing, or open like wings; also a hat, a roof, a pair of wings',
  place: { id: 'book' },
  args: {
    size: arg.numbers([0.4, 0.5, 0.12], '[width, height, thickness] of the closed book'),
    open: arg.number(0, 'degrees between the two halves, 0 = closed, 150 = wide open'),
    c: arg.color('b', 'colour of the cover'),
    page: arg.color('#fff3dc', 'colour of the pages'),
    paint: arg.maybe.paint('paint layers on the front cover'),
    mat: arg.finish('cloth', 'finish of the cover'),
  },
  example: { size: [0.34, 0.42, 0.1] },
  make({ size: [w, h, t], open, c, page, paint, mat }) {
    const cover = t * 0.16;
    const half = (k: number, thick: number): PartSpec[] => [
      {
        shape: 'slab',
        out: 'rect',
        radius: 0.03,
        size: [w, h],
        depth: cover,
        bevel: cover * 0.42,
        at: [(k * w) / 2, 0, -thick - cover / 2],
        c,
        paint: open || k > 0 ? undefined : paint,
        mat,
      },
      {
        shape: 'slab',
        out: 'rect',
        radius: 0.02,
        size: [w * 0.93, h * 0.93],
        depth: thick,
        bevel: thick * 0.2,
        puff: open ? [thick * 0.3, 0] : 0,
        at: [k * w * 0.475, 0, -thick / 2],
        c: page,
        mat: 'paper',
        paint: open ? [{ p: 'lines', c: `${page}-22`, n: 6 }] : undefined,
      },
    ];
    if (open) {
      const turn = (180 - open) / 2;
      return {
        on: { at: 'top', sink: -h * 0.05 },
        parts: [
          { at: [0, h * 0.5, 0], rot: [0, turn, 0], parts: half(1, t / 2) },
          { at: [0, h * 0.5, 0], rot: [0, -turn, 0], parts: half(-1, t / 2) },
          {
            shape: 'tube',
            path: [
              [0, h * 0.02, -t * 0.5],
              [0, h * 0.98, -t * 0.5],
            ],
            r: t * 0.4,
            c: `${c}-10`,
            mat,
            nu: 10,
          },
        ],
      };
    }
    return {
      on: { at: 'top', sink: -w * 0.02 },
      parts: [
        {
          rot: [0, 0, 90],
          at: [0, t * 0.5, 0],
          parts: [
            {
              shape: 'slab',
              out: 'rect',
              radius: 0.02,
              size: [t * 0.72, h * 0.92],
              depth: w * 0.94,
              bevel: 0.012,
              at: [0, 0, 0.012],
              c: page,
              mat: 'paper',
              paint: [{ p: 'stripes', c: `${page}-14`, n: 9, w: 0.2 }],
            },
            ...[-1, 1].map(
              (k): PartSpec => ({
                shape: 'slab',
                out: 'rect',
                radius: 0.03,
                size: [w, h],
                depth: cover,
                bevel: cover * 0.42,
                at: [(k * t) / 2, 0, 0],
                rot: [0, k * 90, 0],
                c,
                paint: k > 0 ? paint : undefined,
                mat,
              }),
            ),
            {
              shape: 'tube',
              path: [
                [0, -h * 0.5, -w * 0.48],
                [0, h * 0.5, -w * 0.48],
              ],
              r: t * 0.56,
              asp: [1, 0.5],
              up: [0, 0, 1],
              caps: [0.2, 0.2],
              c: `${c}-8`,
              mat,
              nu: 14,
            },
          ],
        },
      ],
    };
  },
});

export const box = definePart({
  about: 'open cardboard box with flaps around the lower body: a nest, a car, a pair of trousers',
  place: { id: 'box', bone: 'root' },
  args: {
    size: arg.maybe.numbers('[width, height, depth]; fits the figure when left out'),
    flaps: arg.number(34, 'how far the flaps hang down, in degrees; -90 = closed box'),
    c: arg.color('#d9a566', 'colour'),
    tape: arg.maybe.color('strip of tape on the front'),
    paint: arg.maybe.paint('paint layers on the front'),
    mat: arg.finish('paper', 'finish'),
  },
  example: { tape: '#c98f4e' },
  make({ size, flaps, c, tape, paint, mat }, fit) {
    const base = fit.stance(0.2);
    const [w, h, d] = size ?? [base.w * 2.3, clamp((fit.face.chin - 0.04) * 0.9, 0.16, 0.5), base.d * 2.3];
    const t = 0.03;
    const wall = (width: number, k: number, more: Partial<PartSpec> = {}): PartSpec => ({
      shape: 'slab',
      out: 'rect',
      radius: 0.02,
      size: [width, h],
      depth: t,
      bevel: 0.012,
      c: k ? `${c}-5` : c,
      mat,
      ...more,
    });
    const flap = (width: number, reach: number): PartSpec => ({
      at: [0, h, 0],
      rot: [90 + flaps, 0, 0],
      parts: [
        {
          shape: 'slab',
          out: [
            [0.47, 0.5, 0.04],
            [0.5, -0.5, 0.02],
            [-0.5, -0.5, 0.02],
            [-0.47, 0.5, 0.04],
          ].reverse(),
          size: [width, reach],
          depth: t * 0.8,
          bevel: 0.01,
          at: [0, reach / 2, 0],
          c: `${c}+7`,
          mat,
          nu: 16,
        },
      ],
    });
    const front = [...(paint ?? []), ...(tape ? [{ p: 'stripes', c: tape, n: 1, w: 0.16, shift: 0.42, a: 0.9 }] : [])];
    return {
      at: size ? [0, 0, 0] : [base.x, 0, base.z],
      parts: [
        {
          at: [0, 0, d / 2],
          parts: [{ ...wall(w, 0, front.length ? { paint: front } : {}), at: [0, h / 2, 0] }, flap(w, d * 0.42)],
        },
        { at: [0, 0, -d / 2], rot: [0, 180, 0], parts: [{ ...wall(w, 0), at: [0, h / 2, 0] }, flap(w, d * 0.42)] },
        ...[-1, 1].map(
          (k): PartSpec => ({
            at: [(k * w) / 2, 0, 0],
            rot: [0, k * 90, 0],
            parts: [{ ...wall(d, 1), at: [0, h / 2, 0] }, flap(d, w * 0.34)],
          }),
        ),
        {
          shape: 'slab',
          out: 'rect',
          radius: 0.02,
          size: [w, d],
          depth: 0.02,
          bevel: 0.006,
          at: [0, 0.012, 0],
          rot: [-90, 0, 0],
          c: `${c}-24`,
          mat,
        },
      ],
    };
  },
});

export const battlement = definePart({
  about: 'ring of battlements on top: castles, sand castles, chess towers',
  place: { id: 'battlement' },
  args: {
    n: arg.number(8, 'number of teeth'),
    r: arg.maybe.number('radius; as wide as the head when left out'),
    h: arg.number(0.13, 'height of a tooth'),
    c: arg.fade('a', 'colour'),
    mat: finish,
  },
  example: {},
  make({ n, r, h, c, mat }, fit) {
    const top = fit.section(fit.top - 0.05, fit.head);
    const R = r ?? top.w * 0.98;
    const deep = r ?? top.d * 0.98;
    const wide = ((R + deep) * Math.PI) / n;
    const y = fit.top - 0.05;
    return {
      at: [top.x, y, top.z],
      parts: [
        {
          shape: 'ring',
          R: [R * 0.97, deep * 0.97],
          r: h * 0.46,
          sec: 4,
          plan: top.plan,
          at: [0, h * 0.24, 0],
          c,
          mat,
          nv: 8,
        },
        ...circle(n, [R * 0.97, deep * 0.97], h * 0.6, () => ({
          shape: 'ball',
          r: [wide * 0.27, h * 0.56, h * 0.46],
          sq: [4.4, 4.4],
          at: [0, h * 0.28, 0],
          c,
          mat,
          nu: 16,
          nv: 10,
        })),
      ],
    };
  },
});

export const tower = definePart({
  about: 'small tower with a pointed roof and a lit window: "mirror": true makes a pair like ears',
  place: { id: 'tower' },
  args: {
    r: arg.number(0.13, 'radius'),
    h: arg.number(0.34, 'height of the wall'),
    c: arg.fade('a', 'colour of the wall'),
    roof: arg.color('b', 'colour of the roof'),
    light: arg.maybe.color('colour of the window'),
    flat: arg.flag(false, 'battlements instead of a roof'),
    mat: finish,
  },
  example: { light: '#ffd45c', mirror: true },
  make({ r, h, c, roof, light, flat, mat, mirror }) {
    const top: PartSpec[] = flat
      ? circle(6, r * 0.92, h + r * 0.3, () => ({
          shape: 'ball',
          r: [r * 0.26, r * 0.3, r * 0.2],
          sq: [4, 4],
          c,
          mat,
          nu: 12,
          nv: 8,
        }))
      : [
          {
            shape: 'lathe',
            prof: [
              [0, 0],
              [r * 1.34, 0, r * 0.08],
              [r * 1.3, r * 0.12, r * 0.06],
              [r * 0.06, r * 1.9, r * 0.05],
              [0, r * 1.92],
            ],
            at: [0, h, 0],
            c: roof,
            mat,
            paint: [{ p: 'scales', c: `${roof}-14`, nu: 9, nv: 6, v: [0.12, 1] }],
          },
          bead([0, h + r * 1.96, 0], r * 0.13, `${roof}+30`, 'gloss'),
        ];
    return {
      on: { at: mirror ? 'ear' : 'top', sink: 0.05, upright: 1 },
      parts: [
        {
          shape: 'lathe',
          prof: [
            [r, -r * 0.6],
            [r, h * 0.84, r * 0.1],
            [r * 1.14, h, r * 0.06],
            [0, h],
          ],
          c,
          mat,
        },
        ...top,
        ...(light
          ? [
              {
                shape: 'slab',
                out: 'arch',
                size: [r * 0.62, r * 0.9],
                depth: 0.05,
                bevel: 0.014,
                at: [0, h * 0.5, r * 0.98],
                c: light,
                mat: 'ember',
                half: true,
                nu: 18,
              },
            ]
          : []),
      ],
    };
  },
});

export const roof = definePart({
  about: 'roof that sits on the head like a hat: gable, cone or thatch, with a smoking chimney if you like',
  place: { id: 'roof' },
  args: {
    kind: arg.choice('gable', ['gable', 'cone', 'thatch'], 'gable, cone, or thatch'),
    size: arg.maybe.numbers('[half width, height, half depth]; fits the head when left out'),
    c: arg.fade('b', 'colour'),
    chimney: arg.maybe.color('colour of a chimney'),
    paint: arg.maybe.paint('paint layers instead of the tiles'),
    mat: finish,
  },
  example: { kind: 'gable', chimney: '#c9705a' },
  make({ kind, size, c, chimney, paint, mat }, fit) {
    const top = fit.section(fit.top - 0.08, fit.head);
    const [w, h, d] = size ?? [top.w * 1.18, top.w * 0.9, top.d * 1.16];
    const base = Array.isArray(c) ? c[0] : c;
    const tiles = paint ?? [{ p: 'scales', c: `${base}-15`, nu: 7, nv: 5 }];
    const y = size ? fit.top - 0.02 : fit.top - 0.07;
    const stack: PartSpec[] = chimney
      ? [
          {
            shape: 'ball',
            r: [w * 0.13, h * 0.34, w * 0.13],
            sq: [4, 5],
            at: [w * 0.5, h * 0.72, -d * 0.1],
            c: chimney,
            mat: 'stone',
            nu: 14,
            nv: 9,
          },
          {
            shape: 'ball',
            r: [w * 0.16, h * 0.07, w * 0.16],
            sq: [4, 4],
            at: [w * 0.5, h * 1.04, -d * 0.1],
            c: `${chimney}-14`,
            mat: 'stone',
            nu: 14,
            nv: 7,
          },
        ]
      : [];
    if (kind !== 'gable') {
      const thatch = kind === 'thatch';
      return {
        at: [top.x, y, top.z],
        parts: [
          {
            shape: 'lathe',
            prof: thatch
              ? [
                  [0, 0.02],
                  [w * 0.96, 0, 0.04],
                  [w * 1.04, h * 0.12, 0.06],
                  [w * 0.66, h * 0.66, h * 0.4],
                  [0, h * 0.94],
                ]
              : [
                  [0, 0],
                  [w, 0, 0.02],
                  [w, h * 0.07, 0.03],
                  [w * 0.05, h * 1.3, 0.03],
                  [0, h * 1.31],
                ],
            stretch: [1, 1, d / w],
            c,
            mat: mat ?? (thatch ? 'flock' : undefined),
            paint: thatch ? [{ p: 'fur', c: `${base}-20`, n: 130, len: 0.17 }] : tiles,
          },
          ...stack,
        ],
      };
    }
    const angle = (Math.atan2(h, w) * 180) / Math.PI;
    const slope = Math.hypot(w, h) + 0.05;
    return {
      at: [top.x, y, top.z],
      parts: [
        ...[-1, 1].map(
          (k): PartSpec => ({
            at: [0, h, 0],
            rot: [0, 0, k * -angle],
            parts: [
              {
                shape: 'slab',
                out: 'rect',
                radius: 0.05,
                size: [slope, d * 2],
                depth: 0.075,
                bevel: 0.032,
                at: [(k * slope) / 2, 0, 0],
                rot: [-90, 0, 0],
                c,
                mat,
                paint: [{ ...tiles[0], ...(paint ? {} : { nu: 5, nv: 6, turn: true }) }],
              },
            ],
          }),
        ),
        {
          shape: 'tube',
          path: [
            [0, h + 0.01, -d],
            [0, h + 0.01, d],
          ],
          r: 0.052,
          c: `${base}-10`,
          mat,
          nu: 12,
        },
        {
          shape: 'slab',
          out: [
            [0.5, -0.5, 0.02],
            [0, 0.5, 0.04],
            [-0.5, -0.5, 0.02],
          ],
          size: [w * 1.72, h * 0.92],
          depth: d * 1.7,
          bevel: 0.02,
          at: [0, h * 0.44, 0],
          c: `${base}+44`,
          mat,
          nu: 18,
        },
        ...stack,
      ],
    };
  },
});

export const window = definePart({
  about: 'window with a frame that glows from inside: house, ship (round), castle (arch), bus',
  place: { id: 'window' },
  args: {
    out: arg.choice('arch', ['arch', 'circle', 'rect'], 'arch, circle (porthole), or rect'),
    size: arg.numbers([0.17, 0.22], '[width, height]'),
    c: arg.color('b', 'colour of the frame'),
    light: arg.color('#ffd45c', 'colour of the light, dark blue for an unlit window'),
    cross: arg.flag(true, 'with bars'),
    mat: finish,
  },
  example: {},
  make({ out, size: [w, h], c, light, cross, mat, free }, fit) {
    const parts: PartSpec[] = [
      {
        shape: 'slab',
        out,
        radius: 0.03,
        size: [w, h],
        depth: 0.03,
        bevel: 0.01,
        c: light,
        mat: 'ember',
        half: true,
        nu: 24,
      },
      {
        shape: 'loop',
        out,
        radius: 0.03,
        size: [w * 1.06, h * 1.06],
        r: Math.min(w, h) * 0.085,
        at: [0, 0, 0.012],
        c,
        mat,
        nu: 28,
        nv: 7,
      },
      ...(cross
        ? [
            rod([0, -h * 0.48, 0.018], [0, h * 0.48, 0.018], w * 0.036, c, mat, { nu: 7 }),
            rod([-w * 0.48, 0, 0.018], [w * 0.48, 0, 0.018], w * 0.036, c, mat, { nu: 7 }),
          ]
        : []),
    ];
    if (!free) return parts;
    const y = (fit.bottom + fit.face.chin) / 2;
    return { at: [fit.section(y).x, y, (fit.front(0, y) ?? fit.section(y).front) + 0.004], parts };
  },
});

export const door = definePart({
  about: 'little door with a knob and a step, in front of the body',
  place: { id: 'door' },
  args: {
    size: arg.numbers([0.24, 0.34], '[width, height]'),
    out: arg.choice('arch', ['arch', 'rect', 'circle'], 'arch, rect, or circle'),
    c: arg.color('b', 'colour'),
    frame: arg.maybe.color('colour of the frame'),
    knob: arg.color('#eab54a', 'colour of the knob'),
    mat: arg.finish('wood', 'finish'),
  },
  example: { frame: '#fff3dc' },
  make({ size: [w, h], out, c, frame, knob, mat, free }, fit) {
    const parts: PartSpec[] = [
      {
        shape: 'slab',
        out,
        radius: 0.02,
        size: [w, h],
        depth: 0.05,
        bevel: 0.014,
        at: [0, h / 2, 0],
        c,
        mat,
        half: true,
        paint: [{ p: 'stripes', c: `${c}-20`, n: 4, w: 0.06 }],
        nu: 24,
      },
      {
        shape: 'loop',
        out,
        radius: 0.02,
        size: [w * 1.08, h * 1.04],
        r: 0.024,
        at: [0, h / 2, 0.012],
        c: frame ?? `${c}-22`,
        mat: 'vinyl',
        nu: 28,
        nv: 7,
      },
      bead([w * 0.27, h * 0.46, 0.036], 0.022, knob, 'metal', { nu: 10, nv: 7 }),
    ];
    if (!free) return parts;
    const y = fit.bottom + 0.05;
    // the belly must not swallow the upper half of the door
    const front = Math.max(...[0.1, 0.4, 0.7, 1].map((k) => fit.section(fit.bottom + h * k).front));
    return { at: [fit.section(y).x, fit.bottom, front - 0.01], parts };
  },
});

export const knob = definePart({
  about: 'round dial knob with a mark: radios, ovens, record players; faces the viewer',
  place: { id: 'knob' },
  args: {
    r: arg.number(0.075, 'radius'),
    c: arg.color('b', 'colour'),
    mark: arg.color('#fff6e6', 'colour of the mark'),
    turn: arg.number(-40, 'direction of the mark in degrees, 0 = up'),
    mat: arg.finish('gloss', 'finish'),
  },
  example: { at: [0, 0.2, 0.52] },
  make({ r, c, mark, turn, mat }) {
    return [
      {
        rot: [90, 0, 0],
        parts: [
          {
            shape: 'lathe',
            prof: [
              [0, 0],
              [r * 1.12, 0, r * 0.05],
              [r * 1.12, r * 0.2, r * 0.08],
              [r * 0.86, r * 0.28, r * 0.05],
              [r * 0.8, r * 0.78, r * 0.16],
              [0, r * 0.82],
            ],
            flute: { n: 10, a: 0.05, from: 0.4, to: 0.9 },
            c,
            mat,
            nu: 20,
          },
        ],
      },
      {
        rot: [0, 0, -turn],
        parts: [rod([0, r * 0.26, r * 0.8], [0, r * 0.66, r * 0.8], r * 0.075, mark, 'matte', { nu: 7 })],
      },
    ];
  },
});

export const speaker = definePart({
  about: 'round loudspeaker with a grille: radios, robots, cassettes; faces the viewer',
  place: { id: 'speaker' },
  args: {
    r: arg.number(0.15, 'radius'),
    c: arg.color('#4a4452', 'colour of the cone'),
    rim: arg.color('b', 'colour of the rim'),
    mat: arg.finish('gloss', 'finish of the rim'),
  },
  example: { at: [0, 0.22, 0.5] },
  make({ r, c, rim, mat }) {
    return [
      {
        shape: 'slab',
        out: 'circle',
        size: [r * 1.9, r * 1.9],
        depth: 0.03,
        bevel: 0.01,
        puff: [-r * 0.2, 0],
        half: true,
        rings: 5,
        c,
        mat: 'matte',
        paint: [{ p: 'rings', c: `${c}+16`, n: 5 }],
      },
      {
        shape: 'loop',
        out: 'circle',
        size: [r * 1.94, r * 1.94],
        r: r * 0.13,
        at: [0, 0, 0.012],
        c: rim,
        mat,
        nu: 30,
        nv: 7,
      },
      bead([0, 0, -r * 0.02], [r * 0.34, r * 0.34, r * 0.2], `${c}+10`, 'gloss', { half: true }),
    ];
  },
});

export const lens = definePart({
  about: 'camera or binocular lens that looks at the viewer: robots, cameras, telescopes, a single eye',
  place: { id: 'lens' },
  args: {
    r: arg.number(0.15, 'radius'),
    long: arg.number(0.1, 'how far it sticks out'),
    c: arg.color('#4a4452', 'colour of the tube'),
    rim: arg.maybe.color('ring in front'),
    glass: arg.color('#3b5b86', 'colour of the glass'),
    mat: arg.finish('gloss', 'finish'),
  },
  example: { at: [0, 0.24, 0.46], rim: '#eab54a' },
  make({ r, long: l, c, rim, glass, mat }) {
    return [
      {
        rot: [90, 0, 0],
        parts: [
          {
            shape: 'lathe',
            prof: [
              [r * 1.08, -0.02],
              [r * 1.08, l * 0.5, r * 0.06],
              [r * 0.96, l * 0.56, r * 0.04],
              [r * 0.96, l, r * 0.08],
              [r * 0.8, l, r * 0.03],
              [r * 0.7, l * 0.5],
            ],
            c,
            bands: rim ? [[0.5, 0.78, rim]] : undefined,
            mat,
          },
        ],
      },
      {
        shape: 'ball',
        r: [r * 0.78, r * 0.78, r * 0.34],
        at: [0, 0, l * 0.5],
        half: true,
        c: [`${glass}-30`, `${glass}+20`, 0.2, 1],
        mat: 'ceramic',
      },
      bead([-r * 0.26, r * 0.28, l * 0.5 + r * 0.27], [r * 0.15, r * 0.11, r * 0.03], '#ffffff', 'glow', {
        nu: 9,
        nv: 6,
      }),
    ];
  },
});

export const funnel = definePart({
  about: 'horn or funnel: gramophone, trumpet bell, megaphone, ship chimney; opens along +y',
  place: { id: 'funnel' },
  args: {
    r: arg.number(0.24, 'radius of the opening'),
    len: arg.number(0.4, 'length'),
    neck: arg.number(0.05, 'radius of the narrow end'),
    n: arg.number(8, 'petals of the opening, 0 = round'),
    bend: arg.number(0, 'bends over, in degrees'),
    c: arg.fade('b', 'colour'),
    inside: arg.maybe.color('colour of the inside'),
    mat: arg.finish('metal', 'finish'),
  },
  example: { on: { at: 'horn', upright: 0.4 } },
  make({ r, len: l, neck, n, bend, c, inside, mat }) {
    const base = Array.isArray(c) ? c[0] : c;
    return {
      on: { at: 'top', sink: 0.03 },
      parts: [
        {
          shape: 'lathe',
          prof: [
            [neck, 0],
            [neck * 1.15, l * 0.42, l * 0.2],
            [r * 0.46, l * 0.78, l * 0.2],
            [r * 0.98, l * 0.97, 0.01],
            [r, l, 0.012],
            [r * 0.95, l * 0.98, 0.01],
            [r * 0.4, l * 0.76, l * 0.2],
            [0, l * 0.55],
          ],
          ...(n ? { flute: { n, a: 0.09, from: 0.42, to: 0.8, crest: true } } : {}),
          deform: bend ? [['bend', bend, 'z']] : undefined,
          c,
          bands: [[0.62, 1, inside ?? `${base}-24`]],
          mat,
          nu: n ? n * 5 : 28,
        },
      ],
    };
  },
});

export const sail = definePart({
  about: 'mast with a sail and a pennant: paper boats, rafts, bath tubs',
  place: { id: 'sail', on: { at: 'top', sink: 0.03 }, move: ['sway', 3, 0.4] },
  args: {
    h: arg.number(0.7, 'height of the mast'),
    w: arg.number(0.5, 'width of the sail'),
    kind: arg.choice('triangle', ['triangle', 'square'], 'triangle or square'),
    c: arg.color('#fff6e6', 'colour of the sail'),
    mast: arg.color('#b98452', 'colour of the mast'),
    pennant: arg.maybe.color('colour of the pennant'),
    paint: arg.maybe.paint('paint layers on the sail'),
    mat: arg.finish('cloth', 'finish of the sail'),
  },
  example: { pennant: 'b', h: 0.6 },
  make({ h, w, kind, c, mast, pennant, paint, mat }) {
    const square = kind === 'square';
    const outline = square
      ? [
          [0.46, 0.5, 0.03],
          [0.5, -0.5, 0.05],
          [-0.5, -0.5, 0.05],
          [-0.46, 0.5, 0.03],
        ]
      : [
          [-0.5, 0.5, 0.03],
          [0.5, -0.42, 0.06],
          [-0.5, -0.5, 0.04],
        ];
    const tall = h * 0.74;
    return [
      rod([0, -0.02, 0], [0, h, 0], 0.02, mast, 'wood', { nu: 9 }),
      {
        shape: 'slab',
        out: outline.slice().reverse(),
        size: [w, tall],
        depth: 0.028,
        bevel: 0.012,
        puff: [0.05, -0.036],
        rings: 5,
        at: [square ? 0 : w * 0.52, h * 0.54, 0.02],
        c,
        paint,
        mat,
        nu: 30,
      },
      ...(square
        ? [0.92, 0.17].map((k) =>
            rod([-w * 0.54, h * k, 0.02], [w * 0.54, h * k, 0.02], 0.014, mast, 'wood', { nu: 8 }),
          )
        : [rod([0, h * 0.165, 0.02], [w * 1.06, h * 0.19, 0.02], 0.014, mast, 'wood', { nu: 8 })]),
      ...(pennant
        ? [
            {
              shape: 'slab',
              out: [
                [-0.5, 0.5, 0.02],
                [0.5, 0, 0.05],
                [-0.5, -0.5, 0.02],
              ].reverse(),
              size: [w * 0.32, w * 0.2],
              depth: 0.018,
              bevel: 0.007,
              at: [w * 0.17, h * 0.97, 0],
              c: pennant,
              mat,
              nu: 14,
            },
          ]
        : []),
    ];
  },
});

export const anchor = definePart({
  about: 'anchor; hangs on the chest unless it gets a place',
  place: { id: 'anchor', move: ['dangle', 6, 0.5] },
  hangs: 0.03,
  args: { size: arg.number(0.3, 'height'), c: arg.color('#7d8794', 'colour'), mat: arg.finish('steel', 'finish') },
  example: {},
  make({ size: s, c, mat, free }, fit) {
    const parts: PartSpec[] = [
      {
        shape: 'loop',
        out: 'circle',
        size: [s * 0.24, s * 0.24],
        r: s * 0.04,
        at: [0, -s * 0.1, 0],
        c,
        mat,
        nu: 18,
        nv: 6,
      },
      rod([0, -s * 0.2, 0], [0, -s * 0.96, 0], s * 0.05, c, mat),
      rod([-s * 0.24, -s * 0.34, 0], [s * 0.24, -s * 0.34, 0], s * 0.042, c, mat),
      {
        shape: 'tube',
        path: [
          [-s * 0.42, -s * 0.62, 0],
          [-s * 0.3, -s * 0.88, 0],
          [0, -s, 0],
          [s * 0.3, -s * 0.88, 0],
          [s * 0.42, -s * 0.62, 0],
        ],
        r: [s * 0.02, s * 0.052, s * 0.062, s * 0.052, s * 0.02],
        c,
        mat,
        nu: 10,
      },
      ...[-1, 1].map(
        (k): PartSpec => ({
          shape: 'slab',
          out: 'ray',
          size: [s * 0.24, s * 0.22],
          depth: s * 0.07,
          bevel: s * 0.028,
          at: [k * s * 0.4, -s * 0.66, 0],
          rot: [0, 0, -k * 18],
          c,
          mat,
          nu: 14,
        }),
      ),
    ];
    if (!free) return parts;
    const y = fit.neck;
    return { at: [fit.section(y).x, y, fit.section(y).front + 0.04], parts };
  },
});

export const lifebuoy = definePart({
  about: 'swimming ring around the body with coloured quarters and a rope',
  place: { id: 'lifebuoy' },
  args: {
    y: arg.maybe.number('height'),
    r: arg.number(0.13, 'thickness'),
    c: arg.color('#ffffff', 'colour'),
    c2: arg.color('#f0605a', 'colour of the quarters'),
    rope: arg.maybe.color('colour of the rope'),
    mat: arg.finish('gloss', 'finish'),
  },
  example: { rope: '#e9d3a4' },
  make({ y, r, c, c2, rope, mat }, fit) {
    const height = y ?? clamp(fit.neck - r * 0.4, fit.bottom + r, fit.top);
    const round = fit.around(height, r * 0.5);
    const R = round.R.map((v) => v + r * 0.62);
    return {
      at: round.at,
      parts: [
        { shape: 'ring', R, r, plan: round.plan, c, paint: [{ p: 'stripes', c: c2, n: 4, w: 0.42, shift: 0.29 }], mat },
        ...(rope
          ? [{ shape: 'ring', R: R.map((v) => v + r * 0.98), r: 0.013, plan: round.plan, c: rope, mat: 'cloth', nv: 6 }]
          : []),
      ],
    };
  },
});

export const headlight = definePart({
  about: 'pair of round lamps: cars, buses, trains, robots',
  place: { id: 'headlight', mirror: true },
  args: {
    r: arg.number(0.08, 'radius'),
    x: arg.maybe.number('distance from the middle'),
    y: arg.maybe.number('height'),
    c: arg.color('#c9ced6', 'colour of the rim'),
    light: arg.color('#fff0b8', 'colour of the light'),
    mat: arg.finish('steel', 'finish of the rim'),
  },
  example: {},
  make({ r, x, y, c, light, mat }, fit) {
    const height = y ?? (fit.bottom + fit.face.chin) / 2;
    const cut = fit.section(height);
    const aside = x ?? cut.w * 0.6;
    const z = fit.front(cut.x + aside, height) ?? cut.front;
    return {
      at: [cut.x + aside, height, z],
      parts: [
        {
          rot: [90, 0, 0],
          parts: [
            {
              shape: 'lathe',
              prof: [
                [r * 0.8, -r * 0.8],
                [r * 1.12, r * 0.1, r * 0.1],
                [r * 1.12, r * 0.3, r * 0.08],
                [r * 0.9, r * 0.3],
              ],
              c,
              mat,
              nu: 20,
            },
          ],
        },
        { shape: 'ball', r: [r * 0.94, r * 0.94, r * 0.42], at: [0, 0, r * 0.2], half: true, c: light, mat: 'ember' },
      ],
    };
  },
});

export const crate = definePart({
  about: 'wicker basket, wooden bucket or flower pot that the figure sits in',
  place: { id: 'crate', bone: 'root' },
  args: {
    kind: arg.choice('basket', ['basket', 'pot', 'bucket', 'cup', 'nest'], 'basket, pot, bucket, cup, or nest'),
    r: arg.maybe.size('radius of the rim; fits the figure when left out'),
    h: arg.number(0.34, 'height'),
    c: arg.color('#d9a566', 'colour'),
    rim: arg.maybe.color('colour of the rim'),
    paint: arg.maybe.paint('paint layers'),
    mat: arg.maybe.finish('finish'),
  },
  example: { kind: 'pot', c: '#c9705a' },
  make({ kind, r, h, c, rim, paint, mat }, fit) {
    const cut = fit.section(h * 0.94);
    const [w, d = w] = [r ?? [cut.w * 1.1, cut.d * 1.1]].flat();
    const styles: Record<string, { foot: number; belly: number; mat: string; paint?: PartSpec['paint']; lip: number }> =
      {
        basket: {
          foot: 0.8,
          belly: 1.0,
          mat: 'cloth',
          lip: 0.05,
          paint: [{ p: 'weave', c: `${c}-22`, nu: 20, nv: 7 }],
        },
        pot: { foot: 0.7, belly: 0.94, mat: 'matte', lip: 0.07 },
        bucket: {
          foot: 0.8,
          belly: 0.95,
          mat: 'steel',
          lip: 0.03,
          paint: [
            {
              p: 'bands',
              c: `${c}-18`,
              at: [
                [0.22, 0.27],
                [0.66, 0.71],
              ],
            },
          ],
        },
        cup: { foot: 0.56, belly: 1.0, mat: 'ceramic', lip: 0.026 },
        nest: {
          foot: 0.8,
          belly: 1.16,
          mat: 'flock',
          lip: 0.09,
          paint: [{ p: 'fur', c: `${c}-26`, n: 160, len: 0.2 }],
        },
      };
    const style = styles[kind] ?? styles.basket;
    return {
      at: r ? [0, 0, 0] : [cut.x, 0, cut.z],
      parts: [
        {
          shape: 'lathe',
          prof: [
            [0, 0],
            [w * style.foot, 0, 0.05],
            [w * style.belly * 0.96, h * 0.5, h * 0.4],
            [w, h, 0.01],
            [w * 0.92, h, 0.01],
            [w * 0.9, h * 0.6],
          ],
          stretch: [1, 1, d / w],
          c,
          paint: paint ?? style.paint,
          mat: mat ?? style.mat,
        },
        {
          shape: 'ring',
          R: [w, d],
          r: style.lip,
          asp: kind === 'pot' ? [0.8, 1.3] : [1, 1],
          sec: kind === 'pot' ? 3.4 : 2,
          at: [0, h - style.lip * 0.4, 0],
          c: rim ?? `${c}+8`,
          mat: mat ?? style.mat,
          nv: 9,
          ...(kind === 'nest' || kind === 'basket' ? { flute: { n: 30, a: 0.12 } } : {}),
        },
      ],
    };
  },
});

export const smoke = definePart({
  about: 'ball of smoke, popcorn or dust made of soft puffs; from a chimney or behind the feet',
  place: { id: 'smoke', move: ['bob', 0.02, 0.4] },
  args: {
    size: arg.number(0.26, 'width'),
    n: arg.number(5, 'puffs'),
    c: arg.fade('#ffffff', 'colour'),
    mat: arg.finish('matte', 'finish'),
  },
  example: { on: { at: 'top' }, c: '#eef1f6' },
  make({ size: s, n, c, mat }) {
    const at = [
      [0, 0.3, 0],
      [0.26, 0.16, 0.06],
      [-0.27, 0.2, 0.03],
      [0.08, 0.04, 0.16],
      [-0.1, 0.52, -0.02],
      [0.2, 0.48, -0.05],
      [-0.3, -0.04, -0.06],
    ];
    return range(Math.min(n, at.length)).map((i) =>
      bead(
        at[i].map((v) => v * s),
        s * (0.31 - (i % 3) * 0.045),
        c,
        mat,
        { nu: 16, nv: 11 },
      ),
    );
  },
});
