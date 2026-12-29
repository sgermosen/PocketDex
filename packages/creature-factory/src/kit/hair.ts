import { clamp, range } from '../geometry/math.ts';
import * as arg from '../look/arguments.ts';
import type { PartSpec } from '../look/types.ts';
import { bead } from './build.ts';
import { definePart } from './part.ts';

/** Manes, crests, beards, feathers: everything that grows on a head. */
const finish = arg.maybe.finish('finish; the finish of the whole creature when left out');

const MANES = ['petal', 'lock', 'fluff', 'leaf', 'ray', 'page'] as const;

export const mane = definePart({
  about:
    'ring around the face, seen from the front: lion mane, sunflower, sun rays, ruff of pages. Sits behind the face',
  place: { id: 'mane' },
  args: {
    kind: arg.choice('petal', MANES, 'petal, lock (hair), fluff (wool balls), leaf, ray (sun), page (paper)'),
    n: arg.number(14, 'how many in the ring'),
    size: arg.maybe.numbers('[width, length] of one; fits the head when left out'),
    rows: arg.number(2, '1 or 2 rings; the second one stands between the first'),
    y: arg.maybe.number('height of the middle'),
    z: arg.maybe.number('how far in front'),
    c: arg.fade('b', 'colour'),
    c2: arg.maybe.fade('colour of the ring behind'),
    lean: arg.number(16, 'degrees the tips lean back, negative leans to the viewer'),
    mat: finish,
  },
  example: { kind: 'petal', c: '#ffc845', c2: '#f0a53a' },
  make({ kind, n, size, rows, y, z, c, c2, lean, mat }, fit) {
    const { face } = fit;
    const depth = fit.section(face.y, fit.head);
    const middle = [depth.x, y ?? face.y, z ?? depth.z + depth.d * 0.12];
    const [w, l] = size ?? [depth.w * (kind === 'ray' ? 0.3 : 0.46), depth.w * (kind === 'fluff' ? 0.42 : 0.6)];
    const one = (color: PartSpec['c'], i: number): PartSpec => {
      if (kind === 'fluff') {
        return {
          shape: 'fluff',
          r: l * 0.52,
          bumps: 10,
          amp: 0.24,
          seed: i + 1,
          at: [0, l * 0.2, 0],
          c: color,
          mat: mat ?? 'flock',
          nu: 14,
          nv: 10,
        };
      }
      if (kind === 'lock') {
        const bend = i % 2 ? 1 : -1;
        return {
          shape: 'tube',
          path: [
            [0, -l * 0.3, 0],
            [bend * w * 0.1, l * 0.3, 0.01],
            [bend * w * 0.2, l * 0.72, 0.01],
            [bend * w * 0.55, l * 1.02, 0.02],
          ],
          r: [w * 0.42, w * 0.5, w * 0.36, w * 0.06],
          asp: [1, 0.62],
          c: color,
          mat,
          nu: 11,
          nv: 8,
        };
      }
      const out = { petal: 'petal', leaf: 'leaf', ray: 'ray', page: 'rect' }[kind as string] ?? 'petal';
      return {
        shape: 'slab',
        out,
        radius: w * 0.12,
        size: [w, l * 1.3],
        depth: kind === 'page' ? 0.016 : 0.05,
        bevel: kind === 'page' ? 0.006 : 0.022,
        puff: kind === 'page' ? 0 : [0.016, 0],
        at: [0, l * 0.36, 0],
        c: color,
        mat: mat ?? (kind === 'page' ? 'paper' : undefined),
        nu: 20,
      };
    };
    const ring = (row: number): PartSpec[] =>
      range(n).map((i) => {
        const degrees = ((i + row * 0.5) / n) * 360;
        const reach = fit.reach(middle, degrees) * (row ? 1.0 : 0.94);
        const turn = (degrees * Math.PI) / 180;
        return {
          at: [Math.cos(turn) * reach, Math.sin(turn) * reach, -row * 0.055],
          rot: [0, 0, degrees - 90],
          parts: [{ rot: [-lean - row * 6, 0, 0], parts: [one(row ? (c2 ?? c) : c, i)] }],
        };
      });
    return { at: middle, parts: range(clamp(rows, 1, 2)).flatMap(ring) };
  },
});

const CRESTS = ['plate', 'spike', 'bump', 'sail'] as const;

export const crest = definePart({
  about: 'row over the middle of the head and down the back: dinosaur plates, dragon spikes, a mohawk',
  place: { id: 'crest' },
  args: {
    kind: arg.choice('plate', CRESTS, 'plate, spike, bump, or one sail'),
    n: arg.number(5, 'how many'),
    size: arg.number(0.24, 'height of the largest'),
    from: arg.number(52, 'where the row starts: 0 = face, 90 = top of the head, 180 = middle of the back'),
    to: arg.number(196, 'where it ends'),
    turn: arg.number(0, 'turns the row sideways in degrees, so that it shows from the front'),
    c: arg.fade('b', 'colour'),
    mat: finish,
  },
  example: {},
  make({ kind, n, size, from, to, turn, c, mat }) {
    return range(n).map((i): PartSpec => {
      const t = n > 1 ? i / (n - 1) : 0.4;
      const degrees = from + (to - from) * t;
      const back = degrees > 90;
      const s = size * (0.62 + 0.38 * Math.sin(Math.PI * clamp(0.18 + t * 0.72)));
      const on = { az: back ? 180 + turn : turn, el: back ? 180 - degrees : degrees, sink: s * 0.16 };
      if (kind === 'spike') {
        return {
          on,
          shape: 'tube',
          path: [
            [0, 0, 0],
            [0, s * 0.5, 0],
            [0, s, back ? s * 0.12 : -s * 0.12],
          ],
          r: [s * 0.36, s * 0.24, s * 0.04],
          c,
          mat,
          nu: 11,
          nv: 6,
        };
      }
      if (kind === 'bump')
        return { on, shape: 'ball', r: [s * 0.4, s * 0.52, s * 0.4], at: [0, s * 0.2, 0], c, mat, nu: 14, nv: 9 };
      return {
        on,
        rot: [0, 90, 0],
        parts: [
          {
            shape: 'slab',
            out: kind === 'sail' ? 'petal' : 'plate',
            size: [s * (kind === 'sail' ? 1.3 : 1.05), s * 1.25],
            depth: s * 0.3,
            bevel: s * 0.13,
            puff: s * 0.05,
            at: [0, s * 0.42, 0],
            c,
            mat,
            nu: 20,
          },
        ],
      };
    });
  },
});

export const comb = definePart({
  about: 'cockscomb with round lobes on top, and wattles under the beak if you like',
  place: { id: 'comb', on: { at: 'top', sink: 0.03 }, move: ['dangle', 6, 0.7] },
  args: {
    size: arg.number(0.24, 'width'),
    n: arg.number(3, 'lobes'),
    turn: arg.number(58, 'turned to the side in degrees, so that all lobes show from the front'),
    c: arg.color('#e5484d', 'colour'),
    mat: finish,
  },
  example: {},
  make({ size: s, n, turn, c, mat }) {
    const lobes = range(n).map((i): PartSpec => {
      const k = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
      const h = s * (0.62 - 0.2 * Math.abs(k));
      return {
        shape: 'tube',
        path: [
          [0, -0.03, k * s * 0.24],
          [0, h * 0.55, k * s * 0.42],
          [0, h, k * s * 0.56 - s * 0.04],
        ],
        r: [s * 0.15, s * 0.165, s * 0.18],
        c,
        mat,
        nu: 13,
      };
    });
    return [{ rot: [0, turn, 0], parts: lobes }];
  },
});

export const spikes = definePart({
  about: 'coat of small cones over back and top, the face stays free: hedgehog, cactus, chestnut',
  place: { id: 'spikes' },
  args: {
    n: arg.number(70, 'how many'),
    size: arg.number(0.13, 'length'),
    r: arg.number(0.032, 'thickness at the root'),
    v: arg.numbers([0.2, 0.97], 'lowest and highest place on the body, 0..1'),
    face: arg.number(0.5, 'share of the way around that stays free in front'),
    c: arg.fade('b', 'colour'),
    tip: arg.maybe.color('light tips'),
    mat: finish,
  },
  example: { tip: 'b+40' },
  make({ n, size, r, v, face, c, tip, mat }) {
    return {
      shape: 'scatter',
      host: 'body',
      n,
      u: [0.5 + face / 2, 1.5 - face / 2],
      v,
      sink: 0.015,
      item: {
        shape: 'lathe',
        prof: [
          [r, 0],
          [r * 0.62, size * 0.5, r],
          [0, size],
        ],
        rot: [-14, 0, 0],
        c: tip ? [Array.isArray(c) ? c[0] : c, tip, 0.35, 1] : c,
        mat,
        nu: 7,
        nv: 2,
      },
    } as PartSpec;
  },
});

export const antler = definePart({
  about: 'pair of branching antlers, or bare twigs',
  place: { id: 'antler', mirror: true, on: { at: 'horn', sink: 0.03, upright: 0.7 } },
  args: {
    h: arg.number(0.4, 'height'),
    r: arg.number(0.036, 'thickness'),
    spread: arg.number(0.5, 'how far they reach outwards'),
    c: arg.fade('#c99a6b', 'colour'),
    mat: arg.finish('matte', 'finish'),
  },
  example: {},
  make({ h, r, spread, c, mat }) {
    const twig = (path: number[][], k: number): PartSpec => ({
      shape: 'tube',
      path: path.map(([x, y, z]) => [x * h * spread, y * h, z * h]),
      r: [r * k, r * k * 0.9, r * k * 0.62],
      c,
      mat,
      nu: 10,
    });
    return [
      twig(
        [
          [0, -0.08, 0],
          [0.5, 0.3, 0],
          [0.62, 0.66, 0],
          [0.42, 1, 0.04],
        ],
        1.15,
      ),
      twig(
        [
          [0.42, 0.24, 0],
          [0.86, 0.4, 0.05],
          [1.16, 0.66, 0.08],
        ],
        0.86,
      ),
      twig(
        [
          [0.62, 0.58, 0],
          [0.98, 0.76, 0],
          [1.1, 0.98, 0.02],
        ],
        0.78,
      ),
    ];
  },
});

export const trunk = definePart({
  about:
    'elephant trunk below the eyes that swings and curls up at the end; use "mouth": false or put the mouth beside it',
  place: { id: 'trunk' },
  args: {
    len: arg.number(0.5, 'length'),
    r: arg.number(0.1, 'thickness at the root'),
    curl: arg.number(1, '1 = the tip curls up, -1 = it curls in, 0 = straight'),
    side: arg.number(0.3, 'swings to the side'),
    c: arg.fade('a', 'colour'),
    bands: arg.maybe.bands('rings'),
    tip: arg.maybe.color('colour of the tip'),
    mat: finish,
  },
  example: {},
  make({ len: l, r, curl, side, c, bands, tip, mat }, fit) {
    // the socket on the face: +y points to the viewer, +z down
    return {
      on: fit.onFace(-fit.face.size * 0.35),
      parts: [
        {
          shape: 'tube',
          path: [
            [0, -r * 0.6, -r * 0.2],
            [0, l * 0.24, l * 0.1],
            [side * l * 0.1, l * 0.34, l * 0.42],
            [side * l * 0.3, l * 0.38, l * 0.74],
            [side * l * 0.52, l * (0.38 + 0.26 * curl), l * 0.92],
            [side * l * 0.66, l * (0.38 + 0.5 * curl), l * (0.92 - 0.2 * Math.abs(curl))],
          ],
          r: [r * 1.25, r * 1.06, r * 0.86, r * 0.72, r * 0.64, r * 0.7],
          c,
          bands: bands ?? (tip ? [[0.88, 1, tip]] : undefined),
          paint: bands
            ? undefined
            : [
                {
                  p: 'bands',
                  c: `${Array.isArray(c) ? c[0] : c}-14`,
                  at: range(9).map((i) => [0.2 + i * 0.07, 0.212 + i * 0.07]),
                  a: 0.7,
                },
              ],
          mat,
          chain: 3,
          wave: ['sway', 8, 0.5],
          nu: 16,
          nv: 18,
        },
      ],
    };
  },
});

export const tusk = definePart({
  about: 'pair of tusks beside the mouth: walrus, elephant, warthog',
  place: { id: 'tusk', mirror: true },
  args: {
    len: arg.number(0.17, 'length'),
    r: arg.number(0.032, 'thickness'),
    x: arg.maybe.number('distance from the middle'),
    up: arg.number(-1, '-1 points down like a walrus, 1 curves up like an elephant'),
    c: arg.fade('#fff6e2', 'colour'),
    mat: arg.finish('pearl', 'finish'),
  },
  example: {},
  make({ len: l, r, x, up, c, mat }, fit) {
    const { face } = fit;
    const aside = x ?? face.size * 0.5;
    const y = face.y - face.size * 0.78;
    const z = fit.front(face.x + aside, y) ?? fit.section(y).front;
    return {
      at: [face.x + aside, y, z - 0.02],
      parts: [
        {
          shape: 'tube',
          path: [
            [0, 0, -0.02],
            [l * 0.06, up * l * 0.24, l * 0.2],
            [l * 0.1, up * l * 0.66, l * 0.26],
            [l * 0.04, up * l, l * 0.2],
          ],
          r: [r, r * 0.95, r * 0.7, r * 0.16],
          c,
          mat,
          nu: 11,
        },
      ],
    };
  },
});

export const beard = definePart({
  about: 'beard below the mouth: soft wool, long locks or a pointed goatee',
  place: { id: 'beard', move: ['dangle', 4, 0.6] },
  args: {
    kind: arg.choice('wool', ['wool', 'locks', 'goat'], 'wool, locks, or goat'),
    size: arg.maybe.number('width; fits the face when left out'),
    len: arg.number(1, 'length compared to the width'),
    c: arg.fade('#fff6ea', 'colour'),
    mat: arg.finish('flock', 'finish'),
  },
  example: { kind: 'wool' },
  make({ kind, size, len, c, mat }, fit) {
    const { face } = fit;
    const s = size ?? face.gap + face.size * 0.9;
    const y = face.chin - 0.01;
    const z = fit.front(face.x, y - s * 0.12) ?? fit.section(y).front;
    const lock = (x: number, l: number, r: number): PartSpec => ({
      shape: 'tube',
      path: [
        [x, 0, -r * 0.7],
        [x * 0.86, -l * 0.5, r * 0.12],
        [x * 0.6, -l, r * 0.3],
      ],
      r: [r, r * 0.86, r * 0.18],
      asp: [1, 0.7],
      c,
      mat,
      nu: 12,
      nv: 8,
    });
    const kinds: Record<string, () => PartSpec[]> = {
      wool: () => [
        {
          shape: 'fluff',
          r: [s * 0.5, s * 0.36 * len, s * 0.2],
          bumps: 26,
          amp: 0.3,
          at: [0, -s * 0.24 * len, 0],
          c,
          mat,
        },
        ...[-1, 1].map(
          (k): PartSpec => ({
            shape: 'fluff',
            r: [s * 0.13, s * 0.2, s * 0.12],
            bumps: 9,
            amp: 0.28,
            seed: 3,
            at: [k * s * 0.46, -s * 0.06, -s * 0.12],
            c,
            mat,
            nu: 13,
            nv: 10,
          }),
        ),
      ],
      locks: () =>
        [-0.84, -0.42, 0, 0.42, 0.84].map((k) => lock(k * s * 0.44, s * len * (0.86 - 0.36 * Math.abs(k)), s * 0.155)),
      goat: () => [lock(0, s * 0.62 * len, s * 0.16)],
    };
    return { at: [face.x, y, z], parts: (kinds[kind] ?? kinds.wool)() };
  },
});

export const moustache = definePart({
  about: 'moustache between eyes and mouth; lower the mouth a little with "mouthY"',
  place: { id: 'moustache', move: ['dangle', 3, 0.7] },
  args: {
    kind: arg.choice('curl', ['curl', 'walrus', 'brush'], 'curl (tips turn up), walrus (hangs down), brush (short)'),
    size: arg.maybe.number('width; fits the face when left out'),
    y: arg.maybe.number('height above or below the eyes, -0.12 for example'),
    c: arg.color('#6b4636', 'colour'),
    mat: arg.finish('flock', 'finish'),
  },
  example: { kind: 'curl' },
  make({ kind, size, y, c, mat }, fit) {
    const { face } = fit;
    const s = (size ?? face.gap * 0.62 + face.size * 0.4) / 2;
    const height = face.y + (y ?? -face.size * 0.46);
    const z = fit.front(face.x, height) ?? fit.section(height).front;
    const tips: Record<string, number[][]> = {
      curl: [
        [0, 0, 0],
        [0.42, -0.14, 0.1],
        [0.86, -0.02, 0],
        [1.02, 0.3, -0.04],
        [0.82, 0.38, 0],
      ],
      walrus: [
        [0, 0.04, 0],
        [0.4, -0.08, 0.12],
        [0.76, -0.4, 0.06],
        [0.86, -0.86, 0],
      ],
      brush: [
        [0, 0, 0],
        [0.36, -0.06, 0.1],
        [0.7, -0.14, 0.02],
      ],
    };
    const widths: Record<string, number[]> = {
      curl: [0.16, 0.23, 0.15, 0.075, 0.03],
      walrus: [0.18, 0.27, 0.25, 0.1],
      brush: [0.2, 0.26, 0.14],
    };
    const path = tips[kind] ?? tips.curl;
    return {
      at: [face.x, height, z + s * 0.02],
      parts: [
        {
          mirror: true,
          parts: [
            {
              shape: 'tube',
              path: path.map((p) => p.map((v) => v * s)),
              r: (widths[kind] ?? widths.curl).map((v) => v * s),
              c,
              mat,
              nu: 12,
              nv: 12,
            },
          ],
        },
      ],
    };
  },
});

export const whiskers = definePart({
  about: 'three fine whiskers on each cheek',
  place: { id: 'whiskers', mirror: true, move: ['dangle', 3, 1.1] },
  args: {
    len: arg.number(0.19, 'length'),
    r: arg.number(0.0075, 'thickness'),
    c: arg.color('#ffffff', 'colour'),
  },
  example: { c: '#5a4046' },
  make({ len, r, c }, fit) {
    const { face } = fit;
    const x = face.gap / 2 + face.size * 0.62;
    const y = face.y - face.size * 0.62;
    const z = fit.front(face.x + x, y) ?? fit.section(y).z;
    return {
      at: [face.x + x, y, z],
      parts: [-1, 0, 1].map((k) => ({
        shape: 'tube',
        path: [
          [0, k * 0.032, -0.01],
          [len * 0.5, k * 0.06, len * 0.1],
          [len, k * 0.115 - 0.012, len * 0.02],
        ],
        r: [r, r * 0.9, r * 0.5],
        c,
        mat: 'satin',
        nu: 6,
      })),
    };
  },
});

export const feather = definePart({
  about: 'one big feather, at the side of the head unless it gets a place',
  place: { id: 'feather', move: ['dangle', 8, 0.6] },
  args: {
    size: arg.number(0.5, 'length'),
    w: arg.number(0.34, 'width compared to the length'),
    bend: arg.number(24, 'how far the tip bends over, in degrees'),
    c: arg.fade('b', 'colour'),
    quill: arg.maybe.color('colour of the quill'),
    paint: arg.maybe.paint('paint layers'),
    mat: arg.finish('satin', 'finish'),
  },
  example: { quill: '#fff6e6' },
  make({ size: s, w, bend, c, quill, paint, mat, free }) {
    const stem = quill ?? `${Array.isArray(c) ? c[0] : c}+35`;
    return {
      ...(free ? { on: { az: 118, el: 52, sink: 0.03, upright: 0.7 }, rot: [0, -12, -10] } : {}),
      parts: [
        {
          shape: 'slab',
          out: 'feather',
          size: [s * w, s],
          depth: s * 0.05,
          bevel: s * 0.022,
          puff: [s * 0.02, s * 0.01],
          at: [0, s * 0.56, 0],
          c,
          mat,
          paint: paint ?? [{ p: 'veins', c: stem, n: 6, w: 0.02, a: 0.55 }],
          deform: [['bend', bend, 'z']],
          nu: 40,
        },
        {
          shape: 'tube',
          path: [
            [0, -s * 0.05, 0],
            [0, s * 0.18, 0],
          ],
          r: [s * 0.024, s * 0.018],
          c: stem,
          mat,
          nu: 8,
        },
      ],
    };
  },
});

export const braid = definePart({
  about: 'pair of braids or pigtails with a ribbon, at the sides of the head',
  place: { id: 'braid', mirror: true, move: ['dangle', 10, 0.7] },
  args: {
    n: arg.number(4, 'knots; 1 = a loose pigtail'),
    r: arg.number(0.085, 'thickness'),
    c: arg.color('b', 'colour'),
    ribbon: arg.maybe.color('colour of the ribbon'),
    mat: finish,
  },
  example: { ribbon: 'a' },
  make({ n, r, c, ribbon, mat }) {
    const beads = range(n).map((i) =>
      bead(
        [Math.sin(i * 0.5) * r * 0.5, -r * (0.5 + i * 1.18), 0],
        [r * (1.06 - i * 0.11), r * (0.94 - i * 0.07), r * (0.96 - i * 0.1)],
        i % 2 ? `${c}-7` : c,
        mat,
        { nu: 14, nv: 9 },
      ),
    );
    const end = -r * (0.5 + n * 1.1);
    return {
      on: { at: 'temple', sink: 0.01, upright: 0 },
      // hangs straight down, whatever the head looks like
      parts: [
        {
          rot: [0, 0, 78],
          at: [0, r * 0.5, 0],
          parts: [
            ...beads,
            {
              shape: 'tube',
              path: [
                [Math.sin(n * 0.5) * r * 0.5, end + r * 0.3, 0],
                [0, end - r * 0.5, 0],
                [r * 0.2, end - r * 1.3, 0.01],
              ],
              r: [r * 0.3, r * 0.56, r * 0.08],
              c,
              mat,
              nu: 11,
            },
            ...(ribbon
              ? [
                  {
                    shape: 'ring',
                    R: r * 0.4,
                    r: r * 0.2,
                    at: [Math.sin(n * 0.5) * r * 0.4, end + r * 0.1, 0],
                    c: ribbon,
                    mat: 'satin',
                    nu: 14,
                    nv: 7,
                  },
                ]
              : []),
          ],
        },
      ],
    };
  },
});

export const bun = definePart({
  about: 'round bun of hair, wool or dough on top; "mirror": true makes two',
  place: { id: 'bun' },
  args: {
    r: arg.number(0.15, 'radius'),
    c: arg.color('b', 'colour'),
    band: arg.maybe.color('ribbon around it'),
    mat: finish,
  },
  example: { band: 'a' },
  make({ r, c, band, mat, mirror }) {
    return {
      on: { at: mirror ? 'ear' : 'top', sink: r * 0.3 },
      parts: [
        {
          shape: 'lathe',
          smooth: true,
          prof: [
            [0, -r * 0.5],
            [r * 0.74, -r * 0.34],
            [r, r * 0.3],
            [r * 0.66, r * 0.98],
            [0, r * 1.2],
          ],
          flute: { n: 7, a: 0.09, twist: 90 },
          c,
          mat,
        },
        ...(band ? [{ shape: 'ring', R: r * 0.8, r: r * 0.17, at: [0, -r * 0.1, 0], c: band, mat: 'satin' }] : []),
      ],
    };
  },
});

export const shell = definePart({
  about: 'shell: a ribbed scallop behind the body, a turtle dome on the back, or a wound cone',
  place: { id: 'shell' },
  args: {
    kind: arg.choice('scallop', ['scallop', 'turtle', 'cone'], 'scallop, turtle, or cone'),
    size: arg.maybe.number('size; follows the figure when left out'),
    c: arg.fade('b', 'colour'),
    rim: arg.maybe.color('colour of the rim or the grooves'),
    paint: arg.maybe.paint('paint layers'),
    mat: finish,
  },
  example: { kind: 'scallop', c: '#ffb3a0' },
  make({ kind, size, c, rim, paint, mat, free }, fit) {
    const trunk = fit.section((fit.bottom + fit.top) / 2);
    const base = Array.isArray(c) ? c[0] : c;
    if (kind === 'cone') {
      const s = size ?? trunk.w * 0.8;
      return {
        on: { at: 'top', sink: 0.04 },
        parts: [
          {
            shape: 'lathe',
            prof: [
              [s * 0.6, 0],
              [s * 0.62, s * 0.1, s * 0.1],
              [s * 0.05, s * 1.5, s * 0.04],
              [0, s * 1.52],
            ],
            flute: { n: 3, a: 0.16, twist: 420 },
            c,
            paint,
            mat,
            nv: 26,
          },
        ],
      };
    }
    if (kind === 'turtle') {
      const s = size ?? (fit.top - fit.bottom) * 0.5;
      const place = free
        ? { at: [trunk.x, (fit.top + fit.bottom) / 2 - s * 0.05, trunk.back + s * 0.16], rot: [-90, 0, 0] }
        : {};
      return {
        ...place,
        parts: [
          {
            shape: 'lathe',
            prof: [
              [0, -s * 0.05],
              [s * 1.02, -s * 0.05, s * 0.05],
              [s * 1.02, s * 0.1, s * 0.06],
              [s * 0.86, s * 0.4, s * 0.3],
              [s * 0.3, s * 0.66, s * 0.3],
              [0, s * 0.68],
            ],
            c,
            mat,
            bands: rim ? [[0.3, 0.47, rim]] : undefined,
            paint: paint ?? [{ p: 'scales', c: `${base}-16`, nu: 9, nv: 5, v: [0.5, 1] }],
          },
        ],
      };
    }
    const s = size ?? (fit.top - fit.bottom) * 1.12;
    const place = free ? { at: [trunk.x, fit.bottom + s * 0.5, trunk.back + 0.02], rot: [-6, 0, 0] } : {};
    return {
      ...place,
      parts: [
        {
          shape: 'slab',
          out: 'shell',
          size: [s * 1.16, s],
          depth: 0.07,
          bevel: 0.03,
          puff: [-s * 0.05, s * 0.12],
          rings: 6,
          c,
          mat,
          paint: paint ?? [{ p: 'rays', c: rim ?? `${base}-12`, n: 11, at: [0.5, 0.06], from: 14, to: 166 }],
          nu: 66,
        },
      ],
    };
  },
});

export const brows = definePart({
  about: 'thick eyebrows above the eyes: grandfathers, strict teachers, surprised potatoes',
  place: { id: 'brows', mirror: true },
  args: {
    size: arg.maybe.number('length; follows the eyes when left out'),
    r: arg.maybe.number('thickness'),
    up: arg.maybe.number('distance above the middle of the eyes'),
    angle: arg.number(10, 'positive = worried, negative = angry, in degrees'),
    c: arg.color('#6b4636', 'colour'),
    mat: arg.finish('flock', 'finish'),
  },
  example: { c: '#fff6ea', angle: 12 },
  make({ size, r, up, angle, c, mat }, fit) {
    const { face } = fit;
    const s = size ?? face.size * 0.92;
    const thick = r ?? s * 0.17;
    const x = face.x + face.gap / 2;
    const y = face.y + (up ?? face.size * 0.84);
    const z = (at: number) => (fit.front(at, y, fit.faceSkin) ?? fit.section(y).front) + thick * 0.35;
    const [inner, middle, outer] = [x - s / 2, x, x + s / 2].map(z);
    const tilt = (Math.tan((angle * Math.PI) / 180) * s) / 2;
    return {
      at: [0, y, 0],
      parts: [
        {
          shape: 'tube',
          path: [
            [x - s / 2, tilt, inner],
            [x, thick * 0.9, middle],
            [x + s / 2, -tilt, outer],
          ],
          r: [thick * 0.8, thick, thick * 0.42],
          c,
          mat,
          nu: 11,
          nv: 8,
        },
      ],
    };
  },
});
