import { clamp } from '../geometry/math.ts';
import * as arg from '../look/arguments.ts';
import type { PartSpec } from '../look/types.ts';
import type { Fit } from './fit.ts';
import { definePart } from './part.ts';

/** Things to wear around the neck and on the back. Whatever the recipe leaves out is measured on the figure. */

/** Middle of the chest: the groove below the head, or lower on a body of one piece, to leave the mouth free. */
function chest(fit: Fit, size: number): number[] {
  const y = fit.neck - (fit.waist === undefined ? size * 0.4 : 0);
  const { at, front } = fit.around(y, size * 0.3);
  return [at[0], y, front + size * 0.12];
}

export const bow = definePart({
  about: 'ribbon bow with two loops, on the chest unless it gets another place',
  args: {
    size: arg.maybe.number('half width; follows the size of the face when left out'),
    c: arg.color('b', 'colour'),
    dark: arg.maybe.color('colour of the hanging ends'),
    knot: arg.maybe.color('colour of the knot'),
    tails: arg.number(0.95, 'length of the ends, 0 = none'),
    mat: arg.finish('satin', 'finish'),
  },
  example: {},
  make({ size, c, dark, knot, tails, mat, free }, fit) {
    const s = size ?? (free ? 0.05 + fit.face.w * 0.24 : 0.2);
    const loop = (k: number): PartSpec => ({
      shape: 'tube',
      path: [
        [0, 0, 0],
        [k * s * 0.42, s * 0.3, 0.01],
        [k * s * 0.98, s * 0.3, 0.02],
        [k * s * 1.02, -s * 0.22, 0.02],
        [k * s * 0.42, -s * 0.22, 0.01],
        [k * 0.01, 0, 0],
      ],
      r: [s * 0.12, s * 0.24, s * 0.26, s * 0.25, s * 0.22, s * 0.1],
      asp: [1, 0.62],
      up: [0, 0, 1],
      c,
      mat,
      nu: 9,
      nv: 18,
    });
    const end = (k: number): PartSpec => ({
      shape: 'sheet',
      w: [s * 0.26, s * 0.46],
      len: s * tails,
      t: s * 0.09,
      folds: [1, s * 0.05, k],
      at: [k * s * 0.1, -s * 0.06, -0.004],
      rot: [0, 0, k * 24],
      c: dark ?? `${c}-14`,
      mat,
      nu: 5,
      nv: 5,
    });
    const parts: PartSpec[] = [
      ...(tails ? [end(-1), end(1)] : []),
      loop(-1),
      loop(1),
      { shape: 'ball', r: [s * 0.2, s * 0.24, s * 0.17], at: [0, 0, s * 0.1], c: knot ?? c, mat, nu: 12, nv: 8 },
    ];
    return free ? { at: chest(fit, s), rot: [-10, 0, 0], parts } : parts;
  },
});

/** Where a cape hangs behind the neck and how it clears the body below. */
function behind(fit: Fit, wanted?: number) {
  const y = fit.waist ?? fit.face.y + fit.face.size * 0.6;
  const cut = fit.section(y);
  const len = wanted ?? clamp(y - 0.09, 0.2, 0.7);
  return {
    at: [cut.x, y, cut.back - 0.012],
    w: [cut.w * 1.2, cut.w * 2.1],
    len,
    wrap: clamp(((cut.w * cut.w) / cut.d) * (cut.plan - 1), 0.12, 4),
    push: fit.drape(cut.x, y, len, -1),
  };
}

export const cape = definePart({
  about: 'soft cape that hangs from a rolled collar behind the neck, clears the body and swings',
  place: { id: 'cape' },
  args: {
    w: arg.maybe.size('[width at the shoulders, width at the hem]'),
    len: arg.maybe.number('length; down to the floor when left out'),
    t: arg.number(0.03, 'thickness'),
    wrap: arg.maybe.number('how far it reaches around the body, smaller = further'),
    folds: arg.numbers([3, 0.05], '[number of folds, depth]'),
    kick: arg.number(0.25, 'swing of the hem away from the body'),
    hem: arg.maybe.number('height of a scalloped hem'),
    flare: arg.maybe.number('wider towards the hem'),
    c: arg.fade('b', 'colour'),
    paint: arg.maybe.paint('paint layers'),
    mat: arg.finish('cloth', 'finish'),
    chain: arg.number(3, 'number of joints'),
    wave: arg.maybe.move('motion of the joints'),
  },
  example: { c: 'b' },
  make({ t, folds, kick, hem, flare, c, paint, mat, chain, wave, free, ...given }, fit) {
    const own = free ? behind(fit, given.len) : { w: [0.5, 1], len: 0.7, wrap: 0.4, push: undefined };
    const w = [given.w ?? own.w].flat();
    const wrap = given.wrap ?? own.wrap;
    const motion = wave ?? ['sway', 9, 0.45, 0, 0];
    const cloth = {
      ...{ shape: 'sheet', w, len: given.len ?? own.len, t, wrap, push: own.push, folds, kick, hem, flare, c, mat },
      ...{ paint, chain, wave: motion },
    } as PartSpec;
    if (!free || !('at' in own)) return { rot: [0, 180, 0], ...cloth };
    const edge = [-1, -0.5, 0, 0.5, 1].map((k) => {
      const turn = (k * w[0]) / 2 / wrap;
      return [Math.sin(turn) * wrap, 0, (Math.cos(turn) - 1) * wrap];
    });
    const collar = { shape: 'tube', path: edge, r: [0.02, 0.036, 0.04, 0.036, 0.02], c, mat, nu: 9, nv: 12 };
    return { at: own.at, rot: [0, 180, 0], parts: [{ id: 'capeCloth', ...cloth }, collar] };
  },
});

export const scarf = definePart({
  about: 'scarf or collar, snug around the neck, with a hanging end, with a bell if you like',
  place: { id: 'scarf' },
  args: {
    R: arg.maybe.size('radius of the neck, or [half width, half depth]'),
    r: arg.number(0.06, 'thickness'),
    c: arg.color('b', 'colour'),
    ribs: arg.maybe.number('number of knitted ribs'),
    end: arg.number(0.26, 'length of the hanging end, 0 = none'),
    bell: arg.maybe.color('colour of a jingle bell'),
    bellSize: arg.number(0.075, 'size of the bell'),
    mat: arg.finish('cloth', 'finish'),
  },
  example: { mat: 'knit' },
  make({ R, r, c, ribs, end, bell, bellSize, mat, free, at }, fit) {
    const round = free ? fit.around(fit.neck, r) : undefined;
    const [wide, deep = wide] = [R ?? round?.R ?? 0.5].flat();
    const plan = round?.plan ?? 2;
    const side = 0.42; // the end hangs a little to the right
    const deepest = Math.max(0.92, (1 - side ** plan) ** (1 / plan));
    const [x = 0, y = 0] = round?.at ?? at ?? [];
    const parts: PartSpec[] = [
      {
        shape: 'ring',
        R: [wide, deep],
        r,
        asp: [0.8, 1.1],
        plan,
        c,
        mat,
        ...(ribs ? { flute: { n: ribs, a: 0.06 } } : {}),
      },
    ];
    if (end) {
      parts.push({
        shape: 'sheet',
        w: [r * 2, r * 2.6],
        len: end,
        t: 0.035,
        at: [wide * side, -r * 0.4, deep * deepest],
        rot: [-8, 22 * side ** Math.max(0, plan - 2.2), 14],
        folds: [1, 0.012],
        ...(round ? { push: fit.drape(x + wide * side, y, end, 1) } : {}),
        c,
        mat,
        nu: 6,
        nv: 6,
      });
    }
    if (bell) parts.push({ use: 'jingle', at: [0, -r * 1.35, deep + r * 0.5], size: bellSize, c: bell });
    return { at: round?.at ?? at, parts };
  },
});
