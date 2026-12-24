import * as arg from '../look/arguments.ts';
import { definePart } from './part.ts';

/** Ears come in pairs and sit on the upper corners of the body. */
const skin = arg.fade('a', 'colour');
const inner = arg.fade('b', 'colour inside');
const finish = arg.maybe.finish('finish');

export const earRound = definePart({
  about: 'round bear or mouse ear with a lighter inside',
  place: { id: 'ear', mirror: true, move: ['dangle', 5, 0.4] },
  args: { r: arg.number(0.17, 'radius'), c: skin, inner, mat: finish },
  example: { r: 0.18 },
  make({ r, c, inner: inside, mat }) {
    return {
      on: { at: 'ear', sink: r * 0.35, upright: 0.35 },
      parts: [
        { shape: 'ball', r: [r, r, r * 0.55], at: [0, r * 0.6, 0], c, mat },
        { shape: 'ball', r: [r * 0.62, r * 0.62, r * 0.2], at: [0, r * 0.56, r * 0.44], half: true, c: inside, mat },
      ],
    };
  },
});

export const earCat = definePart({
  about: 'pointed cat or fox ear, slightly cupped',
  place: {
    id: 'ear',
    mirror: true,
    on: { az: 62, el: 56, sink: 0.05, upright: 0.5 },
    move: ['dangle', 4, 0.35, 0.2],
  },
  args: {
    w: arg.number(0.34, 'width'),
    h: arg.number(0.36, 'height'),
    c: skin,
    inner,
    tip: arg.maybe.color('dipped tip'),
    mat: finish,
  },
  example: { h: 0.4 },
  make({ w, h, c, inner: inside, tip, mat }) {
    const out = [
      [0.5, -0.5, 0.16],
      [0.06, 0.5, 0.14],
      [-0.5, -0.5, 0.16],
    ];
    return [
      {
        shape: 'slab',
        out,
        size: [w, h],
        depth: 0.13,
        bevel: 0.06,
        puff: [0, 0.05],
        at: [0, h * 0.42, 0],
        c,
        ...(tip ? { paint: [{ p: 'bands', c: tip, at: [[0.62, 1.1]] }] } : {}),
        mat,
        deform: [['wrap', 0.34]],
      },
      {
        shape: 'slab',
        out,
        size: [w * 0.6, h * 0.62],
        half: true,
        depth: 0.05,
        bevel: 0.022,
        puff: 0.012,
        at: [0, h * 0.34, 0.058],
        c: inside,
        mat,
        deform: [['wrap', 0.36]],
      },
    ];
  },
});

export const earFloppy = definePart({
  about: 'hanging dog or sock ear that swings',
  place: { id: 'ear', mirror: true, on: { az: 84, el: 48, upright: 0, sink: 0.02 }, move: ['dangle', 9, 0.42, 0.1] },
  args: {
    len: arg.number(0.46, 'how far it reaches down'),
    w: arg.number(0.17, 'width'),
    c: skin,
    mat: finish,
    bands: arg.maybe.bands('rings'),
    paint: arg.maybe.paint('paint layers'),
  },
  example: { len: 0.5, c: 'b' },
  make({ len: l, w, c, mat, bands, paint }) {
    return [
      {
        shape: 'tube',
        // starts inside the head and leaves it at a shallow angle, so that the wide flap never folds onto itself
        path: [
          [-l * 0.24, -0.07, -0.01],
          [l * 0.04, 0.055, 0],
          [l * 0.34, 0.125, 0.02],
          [l * 0.68, 0.125, 0.04],
          [l, 0.06, 0.05],
        ],
        r: [w * 0.42, w * 0.74, w, w * 1.08, w * 0.7],
        asp: [1, 0.42],
        up: [0.2, 0, 1],
        c,
        mat,
        bands,
        paint,
        nu: 14,
        nv: 22,
        capSeg: 5,
      },
    ];
  },
});

export const earLeaf = definePart({
  about: 'cow, deer or lamb ear: a leaf that points sideways, pink inside',
  place: {
    id: 'ear',
    mirror: true,
    on: { at: 'temple', sink: 0.02 },
    rot: [10, 0, -12],
    move: ['dangle', 8, 0.5, 0.3],
  },
  args: {
    len: arg.number(0.26, 'length'),
    w: arg.number(0.085, 'half width'),
    c: skin,
    inner,
    tip: arg.maybe.color('dipped tip'),
    mat: finish,
  },
  example: { len: 0.3 },
  make({ len: l, w, c, inner: inside, tip, mat }) {
    const path = [
      [0, -0.04, 0],
      [0, l * 0.3, 0],
      [0.01, l * 0.65, 0],
      [0.03, l, 0],
    ];
    return [
      {
        shape: 'tube',
        path,
        r: [w * 0.55, w * 1.02, w, w * 0.42],
        asp: [1, 0.55],
        up: [0, 0, 1],
        c,
        ...(tip ? { bands: [[0.7, 1, tip]] } : {}),
        mat,
      },
      {
        shape: 'tube',
        path: path.map(([x, y]) => [x * 0.9, y * 0.72 + 0.03, w * 0.42]),
        r: [w * 0.25, w * 0.6, w * 0.58, w * 0.2],
        asp: [1, 0.35],
        up: [0, 0, 1],
        c: inside,
        mat,
        nu: 9,
      },
    ];
  },
});

export const earBunny = definePart({
  about: 'long hare ear; one of the pair can be folded',
  place: { id: 'ear', mirror: true, on: { az: 48, el: 68, sink: 0.05, upright: 0.7 }, move: ['dangle', 8, 0.45, 0.15] },
  args: {
    len: arg.number(0.62, 'length'),
    w: arg.number(0.105, 'half width'),
    fold: arg.number(0, '0 = upright, 1 = the tip flops over'),
    c: skin,
    inner,
    mat: finish,
  },
  example: { fold: 0.5 },
  make({ len: l, w, fold, c, inner: inside, mat }) {
    const path = [
      [0, -0.06, 0],
      [0.02, l * 0.3, 0],
      [0.05 + fold * 0.04, l * (0.66 - fold * 0.06), 0.01],
      [0.08 + fold * l * 0.36, l * (1 - fold * 0.5), 0.02 + fold * 0.03],
    ];
    return [
      { shape: 'tube', path, r: [w * 0.6, w * 0.98, w, w * 0.5], asp: [1, 0.5], up: [0, 0, 1], c, mat, nu: 14, nv: 20 },
      {
        shape: 'tube',
        path: path.map(([x, y, z]) => [x * 0.97, y * 0.84 + 0.06, z + w * 0.36]),
        r: [w * 0.3, w * 0.56, w * 0.58, w * 0.22],
        asp: [1, 0.35],
        up: [0, 0, 1],
        c: inside,
        mat,
        nu: 9,
        nv: 14,
      },
    ];
  },
});
