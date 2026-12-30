import { randomFrom, range } from '../geometry/math.ts';
import * as arg from '../look/arguments.ts';
import type { PartSpec } from '../look/types.ts';
import { bead, circle } from './build.ts';
import { definePart } from './part.ts';

/** Weather, water and lights of the sky. */
export const moon = definePart({
  about: 'plump crescent moon, on the tip of the head unless it gets a place; also good as a body',
  place: { id: 'moon' },
  args: {
    size: arg.number(0.34, 'height'),
    fat: arg.number(1, 'thickness'),
    turn: arg.number(-20, 'tilt in degrees; 0 opens to the right, 180 to the left'),
    c: arg.fade('#ffe08a', 'colour'),
    paint: arg.maybe.paint('paint layers'),
    mat: arg.maybe.finish('finish'),
  },
  example: {},
  make({ size: s, fat, turn, c, paint, mat, free }) {
    const arc = range(9).map((i) => {
      const a = ((60 + i * 30) * Math.PI) / 180;
      return [Math.cos(a) * s * 0.4, Math.sin(a) * s * 0.4, 0];
    });
    const parts: PartSpec[] = [
      {
        at: free ? [0, s * 0.5, 0] : [0, 0, 0],
        rot: [0, 0, turn],
        parts: [
          {
            shape: 'tube',
            path: arc,
            r: [0.02, 0.075, 0.12, 0.15, 0.162, 0.15, 0.12, 0.075, 0.02].map((v) => v * s * fat),
            asp: [1, 1],
            c,
            paint,
            mat,
            nu: 18,
            nv: 22,
          },
        ],
      },
    ];
    return free ? { on: { at: 'top', sink: 0.03 }, parts } : parts;
  },
});

export const star = definePart({
  about: 'plump star that faces the viewer, on the tip of the head unless it gets a place',
  place: { id: 'star' },
  args: {
    size: arg.number(0.3, 'width'),
    points: arg.number(5, 'number of points'),
    inner: arg.number(0.55, 'depth of the notches, 0.3 = sharp, 0.8 = round'),
    puff: arg.number(1, 'how plump it is'),
    c: arg.fade('#ffd45c', 'colour'),
    mat: arg.finish('ember', 'finish'),
  },
  example: {},
  make({ size: s, points, inner, puff, c, mat, free }) {
    const parts: PartSpec[] = [
      {
        shape: 'slab',
        out: 'star',
        points,
        inner,
        blunt: 0.14,
        size: [s, s],
        depth: s * 0.2,
        bevel: s * 0.085,
        puff: s * 0.09 * puff,
        at: free ? [0, s * 0.42, 0] : [0, 0, 0],
        c,
        mat,
        nu: points * 9,
      },
    ];
    return free ? { on: { at: 'top', sink: 0.02 }, rot: [0, 0, 8], parts } : parts;
  },
});

export const cloud = definePart({
  about: 'cushion of round cloud puffs under the figure; also snow drifts, foam, wool',
  place: { id: 'cloud', bone: 'root' },
  args: {
    size: arg.maybe.numbers('[half width, height, half depth]; a little wider than the figure when left out'),
    n: arg.number(9, 'puffs around'),
    c: arg.fade('#ffffff', 'colour'),
    mat: arg.finish('matte', 'finish'),
  },
  example: { c: ['#dfeaf7', '#ffffff', 0.1, 0.8] },
  make({ size, n, c, mat }, fit) {
    const base = fit.stance(0.16);
    const [w, h, d] = size ?? [base.w * 1.24, 0.24, base.d * 1.24];
    const random = randomFrom(n);
    const puff = (x: number, z: number, r: number): PartSpec =>
      bead([x, r * 0.62, z], [r, r * 0.94, r], c, mat, { nu: 18, nv: 11, deform: [['sit', 0.2, 0.08]] });
    const around = range(n).map((i) => {
      const a = (i / n) * Math.PI * 2;
      const r = h * (0.62 + random() * 0.24);
      return puff(Math.sin(a) * (w - r * 0.7), Math.cos(a) * (d - r * 0.7), r);
    });
    const middle: PartSpec = {
      shape: 'ball',
      r: [w * 0.86, h * 0.5, d * 0.86],
      sq: [2.2, 3],
      at: [0, h * 0.42, 0],
      c,
      mat,
    };
    return { at: size ? [0, 0, 0] : [base.x, 0, base.z], parts: [middle, ...around] };
  },
});

export const rainbow = definePart({
  about: 'rainbow arch behind the head; any row of colours',
  place: { id: 'rainbow' },
  args: {
    size: arg.maybe.number('half width; frames the head when left out'),
    r: arg.maybe.number('thickness of one stripe'),
    cs: arg.colors(['#f0605a', '#f7a541', '#f7dc5a', '#6cc17a', '#5a9fe0'], 'colours from outside to inside'),
    mat: arg.finish('vinyl', 'finish'),
  },
  example: {},
  make({ size, r, cs, mat, free }, fit) {
    const { face } = fit;
    const s = size ?? fit.section(face.y).w * 1.28;
    const thick = r ?? s * 0.075;
    const parts = cs.map((c, k): PartSpec => {
      const R = s - k * thick * 1.7;
      return {
        shape: 'tube',
        path: range(9).map((i) => [Math.cos((i / 8) * Math.PI) * R, Math.sin((i / 8) * Math.PI) * R, 0]),
        r: thick,
        c,
        mat,
        nu: 9,
        nv: 18,
      };
    });
    return free ? { at: [face.x, face.y - face.size * 0.4, fit.section(face.y).back * 0.72], parts } : parts;
  },
});

export const steam = definePart({
  about: 'soft curls of steam, smoke or breath that rise from the top and sway',
  place: { id: 'steam', on: { at: 'top', sink: 0.01, upright: 1 } },
  args: {
    n: arg.number(2, 'curls'),
    size: arg.number(0.36, 'height'),
    r: arg.number(0.045, 'thickness'),
    gap: arg.number(0.18, 'distance between the curls'),
    c: arg.fade('#ffffff', 'colour'),
    mat: arg.finish('gauze', 'finish'),
  },
  example: { c: '#f3f6fb' },
  make({ n, size, r, gap, c, mat }) {
    return range(n).map((i): PartSpec => {
      const k = i - (n - 1) / 2;
      const s = size * (1 - Math.abs(k) * 0.22);
      const bend = 1 - (i % 2) * 0.3;
      return {
        id: `steam${i}`,
        at: [k * gap, 0, 0],
        move: ['sway', 7, 0.45, i * 0.4],
        shape: 'tube',
        path: [
          [0, 0, 0],
          [bend * s * 0.17, s * 0.26, 0],
          [-bend * s * 0.1, s * 0.56, 0],
          [bend * s * 0.1, s * 0.86, 0],
          [bend * s * 0.27, s * 0.84, 0],
          [bend * s * 0.24, s * 0.7, 0],
        ],
        r: [r * 0.45, r, r * 1.08, r * 0.86, r * 0.6, r * 0.3],
        c,
        mat,
        // thin and soft: its bends are seen, the corners around it are not
        nu: 8,
        nv: 26,
      };
    });
  },
});

export const bubbles = definePart({
  about: 'a few soap bubbles, sparks or snow balls floating beside the head',
  place: { id: 'bubbles', loose: true, move: ['bob', 0.03, 0.35] },
  args: {
    n: arg.number(4, 'how many'),
    r: arg.number(0.07, 'radius of the largest'),
    side: arg.number(1, "1 = the viewer's right, -1 = left, 0 = both sides"),
    c: arg.color('#bfe4ff', 'colour'),
    mat: arg.finish('glass', 'finish'),
  },
  example: {},
  make({ n, r, side, c, mat }, fit) {
    const { face } = fit;
    const depth = fit.section(face.y).z;
    const places = [
      [0.06, 0.02],
      [0.2, 0.26],
      [0.02, 0.42],
      [0.26, 0.56],
      [0.12, 0.72],
      [0.34, 0.12],
    ];
    return {
      at: [face.x, face.y, depth + 0.12],
      parts: range(n).map((i) => {
        const [out, up] = places[i % places.length];
        const k = side || (i % 2 ? -1 : 1);
        const size = r * (1 - (i % 3) * 0.24);
        const y = up + Math.floor(i / places.length) * 0.2;
        const beside = fit.cut(face.y + y)?.w ?? 0;
        return bead([k * (beside + size * 1.2 + out * 0.7), y, (i % 2) * 0.1], size, c, mat, { nu: 16, nv: 11 });
      }),
    };
  },
});

export const puddle = definePart({
  about: 'flat pool on the floor with a ripple: water, melted ice, spilled paint',
  place: { id: 'puddle', bone: 'ground' },
  args: {
    r: arg.maybe.size('half width, or [half width, half depth]'),
    seed: arg.number(2, 'another number gives another outline'),
    c: arg.color('#8fd0ee', 'colour'),
    ripple: arg.maybe.color('colour of a ring on the water'),
    mat: arg.finish('gloss', 'finish'),
  },
  example: { ripple: '#d6f1fb' },
  make({ r, seed, c, ripple, mat }, fit) {
    const base = fit.stance(0.05);
    const [w, d = w] = [r ?? [base.w * 1.5, base.d * 1.5]].flat();
    const random = randomFrom(seed);
    const phase = [random() * 6, random() * 6, random() * 6];
    const outline = range(44).map((i) => {
      const a = (i / 44) * Math.PI * 2;
      const k =
        0.44 *
        (1 + 0.09 * Math.sin(2 * a + phase[0]) + 0.07 * Math.sin(3 * a + phase[1]) + 0.04 * Math.sin(5 * a + phase[2]));
      return [Math.cos(a) * k, Math.sin(a) * k];
    });
    const flat = (size: number, y: number, more: Partial<PartSpec>): PartSpec => ({
      out: outline,
      size: [w * 2 * size, d * 2 * size],
      at: [0, y, 0],
      rot: [-90, 0, 0],
      c,
      mat,
      ...more,
    });
    return {
      at: [base.x, 0, base.z],
      parts: [
        flat(1, 0.014, { shape: 'slab', depth: 0.028, bevel: 0.013, puff: [0.012, 0], half: true, nu: 44 }),
        ...(ripple ? [flat(0.78, 0.034, { shape: 'loop', r: 0.011, c: ripple, nu: 44, nv: 5 })] : []),
      ],
    };
  },
});

export const splash = definePart({
  about: 'crown of water that jumps up around the base, with drops on its tips',
  place: { id: 'splash', bone: 'root' },
  args: {
    n: arg.number(9, 'tongues'),
    h: arg.number(0.34, 'height'),
    R: arg.maybe.size('radius, or [half width, half depth]'),
    c: arg.fade('#9fdcf5', 'colour'),
    drop: arg.maybe.color('colour of the drops'),
    mat: arg.finish('jelly', 'finish'),
  },
  example: {},
  make({ n, h, R, c, drop, mat }, fit) {
    const base = fit.section(h * 0.4);
    const [w, d = w] = [R ?? [base.w * 1.04, base.d * 1.04]].flat();
    const root = (w * Math.PI) / n;
    const tongues = circle(n, [w, d], 0, (i) => {
      const k = [1, 0.66, 0.86][i % 3];
      const top = h * k;
      return [
        {
          shape: 'tube',
          path: [
            [0, -0.02, 0],
            [0, top * 0.35, h * 0.05],
            [0, top * 0.74, h * 0.18],
            [0, top, h * 0.36],
          ],
          r: [root * 1.12, root * 0.95, root * 0.42, root * 0.2],
          asp: [1, 0.5],
          up: [0, 0, 1],
          c,
          mat,
          nu: 11,
          nv: 9,
        },
        bead([0, top + root * 0.34, h * 0.42], root * 0.36, drop ?? c, mat, { nu: 11, nv: 8 }),
      ];
    });
    const rim: PartSpec = { shape: 'ring', R: [w, d], r: h * 0.13, at: [0, h * 0.08, 0], c, mat };
    return { at: R ? [0, 0, 0] : [base.x, 0, base.z], parts: [rim, ...tongues] };
  },
});

export const crystal = definePart({
  about: 'cluster of cut crystals or ice, on the head unless it gets a place',
  place: { id: 'crystal' },
  args: {
    n: arg.number(3, 'crystals'),
    size: arg.number(0.3, 'height of the largest'),
    r: arg.number(0.28, 'width compared to the height'),
    c: arg.fade('b', 'colour'),
    mat: arg.finish('jelly', 'finish'),
  },
  example: { c: '#a9c8ff' },
  make({ n, size, r, c, mat, free }) {
    const parts = range(n).map((i): PartSpec => {
      const k = i === 0 ? 0 : i % 2 ? 1 : -1;
      const far = Math.ceil(i / 2);
      const s = size * (i === 0 ? 1 : 0.78 - far * 0.12);
      const w = s * r;
      return {
        at: [k * size * 0.17 * far, -0.02, i ? size * 0.05 : 0],
        rot: [i ? 8 : -2, k * 24, -k * (14 + far * 10)],
        parts: [
          {
            shape: 'slab',
            out: [
              [0.5, 0.2, 0.02],
              [0.06, 0.5, 0.03],
              [-0.5, 0.26, 0.02],
              [-0.42, -0.5, 0.02],
              [0.42, -0.5, 0.02],
            ],
            size: [w * 1.15, s],
            depth: w,
            bevel: w * 0.3,
            at: [0, s * 0.46, 0],
            c,
            mat,
            nu: 20,
          },
        ],
      };
    });
    return free ? { on: { at: 'top', sink: 0.02 }, parts } : parts;
  },
});
