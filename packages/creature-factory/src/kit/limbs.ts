import { clamp } from '../geometry/math.ts';
import * as arg from '../look/arguments.ts';
import type { PartSpec } from '../look/types.ts';
import type { Fit } from './fit.ts';
import { definePart } from './part.ts';

/**
 * Limbs. Lengths are world units; the default body is about 1.2 wide. In a socket frame +y points away
 * from the skin and +z towards the viewer.
 */
const skin = arg.fade('a', 'colour');
const finish = arg.maybe.finish('finish; the finish of the whole creature when left out');
const pad = arg.fade('b', 'colour of the pads');

export const arm = definePart({
  about: 'chubby one-piece arm with a mitten hand',
  place: { id: 'arm', mirror: true, move: ['sway', 4, 0.36, 0.25], cheer: [10, 0, 78], droop: [0, 0, -18] },
  args: {
    len: arg.number(0.3, 'length'),
    r: arg.number(0.078, 'thickness'),
    hand: arg.number(1.28, 'size of the hand compared to the arm'),
    bend: arg.number(0.05, 'elbow'),
    up: arg.number(-34, 'degrees above horizontal, negative hangs down'),
    fwd: arg.number(22, 'degrees towards the viewer'),
    c: skin,
    handC: arg.maybe.color('glove colour'),
    cuff: arg.maybe.color('ring where the glove starts'),
    cuffAt: arg.number(0.62, 'where the glove starts, 0..1 along the arm'),
    cuffMat: arg.maybe.finish('finish of the cuff'),
    mat: finish,
    holds: arg.maybe.parts('parts in the hand, placed in the frame of the arm (hand at [0, len, 0])'),
  },
  example: { len: 0.34, handC: 'b', cuff: 'b+20' },
  make({ len, r, hand, bend, up, fwd, c, handC, cuff, cuffAt, cuffMat, mat, holds }, fit) {
    const glove = handC ?? c;
    return {
      on: { p: fit.trunk, az: 80, y: fit.trunk === 'torso' ? 0.74 : 0.45, sink: r * 0.7 },
      rot: [fwd, 0, up],
      parts: [
        {
          shape: 'tube',
          path: [
            [0, -0.02, 0],
            [bend * 0.7, len * 0.35, 0],
            [bend, len * 0.68, 0.01],
            [bend * 0.6, len, 0.03],
          ],
          r: [r * 1.12, r * 0.92, r * 0.98, r * hand],
          c,
          ...(handC ? { bands: [[cuffAt, 1, handC]] } : {}),
          mat,
        },
        {
          shape: 'ball',
          r: [r * 0.44, r * 0.62, r * 0.46],
          at: [-r * 1.06 + bend * 0.5, len * 0.94, r * 0.5],
          rot: [0, 0, 38],
          c: glove,
          mat,
          nu: 9,
          nv: 6,
        },
        ...(cuff
          ? [
              {
                shape: 'ring',
                R: r * 1.02,
                r: r * 0.34,
                at: [bend, len * cuffAt, 0.005],
                c: cuff,
                mat: cuffMat ?? mat,
              },
            ]
          : []),
        ...(holds ?? []),
      ],
    } as PartSpec;
  },
});

/** Feet stand under the figure, a little to the front. */
function footing(fit: Fit, height: number, wide: number, x?: number, z?: number): [number, number] {
  if (x !== undefined && z !== undefined) return [x, z];
  const under = fit.stance(height);
  return [x ?? clamp(under.w * 0.56, wide, 0.36), z ?? under.z + under.d * 0.4];
}
const across = arg.maybe.number('distance from the middle; under the figure when left out');
const ahead = arg.maybe.number('how far in front; under the figure when left out');

export const foot = definePart({
  about: 'little foot that rests on the ground',
  place: { id: 'foot', mirror: true, bone: 'root' },
  args: {
    r: arg.numbers([0.14, 0.1, 0.18], '[half width, height, half length]'),
    sq: arg.size([2.4, 2.2], 'squareness: 2 = round, 4 = blocky'),
    x: across,
    z: ahead,
    yaw: arg.number(14, 'turned out, in degrees'),
    c: skin,
    toes: arg.maybe.color('colour of three painted toe lines'),
    mat: finish,
    paint: arg.maybe.paint('paint layers'),
    bands: arg.maybe.bands('rings'),
  },
  example: { toes: 'a-30' },
  make({ r: [w, low, l], sq, x, z, yaw, c, toes, mat, paint, bands }, fit) {
    const [flat, tall] = Array.isArray(sq) ? sq : [sq, sq];
    const depth = (a: number, b: number) =>
      l * Math.max(0, 1 - Math.abs(a) ** flat - Math.abs(b) ** tall) ** (1 / flat);
    const place = footing(fit, low, w * 0.98, x, z);
    // no daylight between a foot and the body it carries
    const h = clamp(((fit.under(place[0], place[1]) ?? 0) + 0.03) / 1.58, low, low * 1.8);
    const parts: PartSpec[] = [
      { shape: 'ball', r: [w, h, l], sq: [flat, tall], deform: [['sit', 0.22, 0.12]], c, mat, paint, bands },
    ];
    for (const k of toes ? [-0.42, 0, 0.42] : []) {
      const path = [0.08, 0.34, 0.6].map((y) => [k * w, y * h, depth(k, y)]);
      parts.push({ shape: 'tube', path, r: w * 0.055, c: toes, nu: 6, nv: 6 });
    }
    return { at: [place[0], h * 0.58, place[1]], rot: [0, yaw, 0], parts };
  },
});

export const paw = definePart({
  about: 'sitting paw: the sole faces the viewer and shows soft pads',
  place: { id: 'paw', mirror: true, bone: 'root' },
  args: {
    r: arg.numbers([0.16, 0.17, 0.11], '[half width, half height, half depth]'),
    x: across,
    y: arg.maybe.number('height; rests on the ground when left out'),
    z: ahead,
    pitch: arg.number(-14, 'leaning back'),
    yaw: arg.number(16, 'turned out'),
    roll: arg.number(0, 'tilted sideways'),
    c: skin,
    pad,
    mat: finish,
    padMat: arg.maybe.finish('finish of the pads'),
  },
  example: { pad: 'b' },
  make({ r: [w, h, l], x, y = h * 0.96, z, pitch, yaw, roll, c, pad: soft, mat, padMat }, fit) {
    const cushion = { half: true, c: soft, mat: padMat ?? mat };
    const aside = x ?? Math.max(fit.stance(y).w * 0.68, w * 1.12);
    const skinAt = () => fit.front(aside, Math.max(y, fit.bottom + 0.06)) ?? fit.stance(y).z;
    return {
      at: [aside, y, z ?? skinAt() + l * 0.35],
      rot: [pitch, yaw, roll],
      parts: [
        { shape: 'ball', r: [w, h, l], sq: [2.2, 2.2], c, mat },
        { shape: 'ball', r: [w * 0.5, h * 0.42, l * 0.3], at: [0, -h * 0.2, l * 0.82], ...cushion },
        ...[-1, 0, 1].map((k) => ({
          shape: 'ball',
          r: [w * 0.17, h * 0.17, l * 0.24],
          at: [k * w * 0.44, h * (0.5 - Math.abs(k) * 0.12), l * (0.8 - Math.abs(k) * 0.08)],
          ...cushion,
          nu: 14,
          nv: 3,
        })),
      ],
    };
  },
});

export const boot = definePart({
  about: 'rain boot with a rolled lip and a thick sole',
  place: { id: 'boot', mirror: true, bone: 'root' },
  args: {
    size: arg.number(1, 'scale; 1 is about 0.32 high'),
    x: across,
    z: ahead,
    yaw: arg.number(10, 'turned out'),
    c: arg.color('b', 'colour'),
    sole: arg.maybe.color('colour of the sole'),
    lip: arg.maybe.color('colour of the rolled lip'),
    mat: arg.finish('rubber', 'finish'),
  },
  example: { c: 'b', sole: 'b-30' },
  make({ size, x, z, yaw, c, sole, lip, mat }, fit) {
    const place = footing(fit, 0.3 * size, 0.14 * size, x, z);
    return {
      at: [place[0], 0, place[1]],
      rot: [0, yaw, 0],
      scale: size,
      parts: [
        {
          shape: 'lathe',
          prof: [
            [0.11, 0],
            [0.136, 0.004, 0.012],
            [0.136, 0.05, 0.012],
            [0.118, 0.056],
          ],
          stretch: [1, 1, 1.52],
          sec: 2.6,
          at: [0, 0, 0.035],
          c: sole ?? c,
          mat: 'matte',
          nu: 20,
        },
        { shape: 'ball', r: [0.127, 0.105, 0.185], sq: [2.5, 2.2], at: [0, 0.115, 0.05], c, mat, nu: 20, nv: 11 },
        {
          shape: 'lathe',
          prof: [
            [0.112, 0.1],
            [0.112, 0.268, 0],
            [0.13, 0.285, 0.012],
            [0.13, 0.318, 0.012],
            [0.1, 0.322, 0],
            [0.095, 0.22],
          ],
          at: [0, 0, -0.03],
          c,
          bands: [
            [0.42, 0.7, lip ?? `${c}+18`],
            [0.7, 1, `${c}-45`],
          ],
          mat,
          nu: 18,
          nv: 4,
        },
      ],
    };
  },
});

export const wing = definePart({
  about: 'pair of thin wings: gauze for insects, any other finish for paper, cloth or leaf wings',
  place: { id: 'wing', mirror: true, move: ['flap', 20, 5, 0, 1] },
  args: {
    size: arg.numbers([0.42, 0.72], '[width, length]'),
    out: arg.choice('wing', [], 'outline'),
    tilt: arg.number(0, 'turn of the outline in degrees'),
    curl: arg.number(1.4, 'radius of the bend, smaller curls more'),
    c: skin,
    mat: arg.finish('gauze', 'finish'),
    alpha: arg.maybe.number('opacity of a translucent finish'),
    paint: arg.maybe.paint('paint layers'),
    thick: arg.number(0.028, 'thickness'),
  },
  example: { paint: [{ p: 'veins', c: 'b', n: 3 }] },
  make({ size: [w, h], out, tilt, curl, c, mat, alpha, paint, thick, free }, fit) {
    return {
      // spread behind the back, so that both show beside the body
      ...(free
        ? { on: { p: fit.trunk, az: 146, el: 24, sink: 0.02, upright: 1 }, rot: [-14, 22, -56] }
        : { rot: [0, 0, 0] }),
      parts: [
        {
          shape: 'slab',
          out,
          size: [w, h],
          depth: thick,
          bevel: thick * 0.43,
          rings: 2,
          nu: 30,
          at: [0, h * 0.47, 0],
          rot: [0, 0, tilt],
          c,
          mat,
          paint,
          alpha,
          deform: [['curl', curl]],
        },
      ],
    };
  },
});

export const antenna = definePart({
  about: 'curly feeler, with a bead at the end if you like',
  place: {
    id: 'antenna',
    mirror: true,
    on: { az: 42, el: 66, sink: 0.02, upright: 0.6 },
    move: ['dangle', 10, 0.7, 0.2],
  },
  args: {
    h: arg.number(0.34, 'height'),
    out: arg.number(0.16, 'how far it curls outwards'),
    r: arg.number(0.022, 'thickness'),
    taper: arg.flag(false, 'thinner towards the end'),
    path: arg.maybe.points('own curve instead of the curl'),
    c: arg.fade('b', 'colour'),
    mat: finish,
    bead: arg.maybe.color('colour of the bead'),
    beadR: arg.maybe.number('radius of the bead'),
    beadAt: arg.maybe.numbers('place of the bead for an own path'),
    beadMat: arg.maybe.finish('finish of the bead'),
  },
  example: { bead: 'b', beadMat: 'gloss' },
  make({ h, out, r, taper, path, c, mat, bead, beadR, beadAt, beadMat }) {
    const curl = [
      [0, 0, 0],
      [0.01, h * 0.45, 0.01],
      [out * 0.45, h * 0.86, 0.03],
      [out, h * 0.94, 0.05],
      [out * 1.25, h * 0.72, 0.06],
      [out * 0.95, h * 0.64, 0.05],
    ];
    const line = path ?? curl;
    return [
      { shape: 'tube', path: line, r: taper ? [r, r, r * 0.8, r * 0.7] : r, c, mat },
      ...(bead
        ? [
            {
              shape: 'ball',
              r: beadR ?? r * 2.4,
              at: beadAt ?? line[line.length - 1],
              c: bead,
              mat: beadMat ?? mat,
              nu: 12,
              nv: 8,
            },
          ]
        : []),
    ];
  },
});
