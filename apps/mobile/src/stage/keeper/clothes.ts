/** What the keeper wears between neck and shoes. Every outfit is one entry in the table; without one it is a jacket in the favourite colour. */
import type { AvatarLook } from '@game/core';
import { SKIN_TONES } from '@game/core';
import type { Finish, Modeller, Placed, Tint } from '../clay/kit.ts';
import { blend, curve, soften } from '../clay/kit.ts';
import type { V3 } from '../math.ts';
import { add, clamp, mix } from '../math.ts';
import type { Build } from './build.ts';
import { J } from './moves.ts';

interface Cut {
  top: Tint;
  sleeves?: Tint;
  trim: string;
  legs: Tint;
  shoes: string;
  finish?: Finish;
  /** How far it hangs down: 0 = to the hips, 1 = to the ankles. */
  long?: number;
  /** Thicker than usual. */
  puffy?: number;
  collar?: 'roll' | 'hood' | 'fur' | 'cape' | 'none';
  /** Sewn into thick rolls all around: how high one of them is. */
  quilted?: number;
  buttons?: string;
  extra?(kit: Modeller, b: Build): void;
}

const DEPTH = 0.84;
/** Half width of the body at a height between hips (0) and neck (1). */
const girth = (t: number): number =>
  t < 0.45 ? mix(0.128, 0.117, t / 0.45) : mix(0.117, 0.066, ((t - 0.45) / 0.55) ** 1.7);
/** Same, but coats go on below the hips. */
const girthBelow = (t: number): number => (t < 0 ? 0.128 - t * 0.075 : girth(t));
/** Who sits in a wheelchair has no use for a long coat. */
const hemOf = (b: Build, long: number): number => (b.wheels ? b.hip - 0.02 : mix(b.hip - 0.035, 0.075, long));
/** Place on the front of the body: x in half widths, t from hips to neck. */
export const onChest = (b: Build, x: number, t: number, out = 0.004): V3 => {
  const r = girth(t) + out;
  return [x * r, mix(b.hip, b.neck, t), Math.sqrt(Math.max(0, 1 - x * x)) * r * DEPTH];
};
const onBack = (b: Build, x: number, t: number, out = 0): V3 => {
  const [a, y, z] = onChest(b, x, t, out);
  return [a, y, -z];
};

const stripes =
  (a: string, b: string, wide: number): Tint =>
  ([, y]) =>
    blend(a, b, clamp(Math.sin((y / wide) * Math.PI) * 6 + 0.5, 0, 1));
const tuft = (kit: Modeller, at: V3, size: number, color: Tint, joint: number, finish: Finish = 'cloth'): void =>
  void kit.ball(size, { at, color, joint, finish }, 8);
/** Little dots that are sewn on: a painted pattern would be as coarse as the shape below it. */
function sprinkle(kit: Modeller, b: Build, color: string, rows: number, low = 0.06): void {
  for (let row = 0; row < rows; row++) {
    const t = low + (row / rows) * (0.86 - low);
    for (let i = 0; i < 9; i++) {
      const a = ((i + (row % 2) * 0.5) / 9) * Math.PI * 2;
      const r = girthBelow(t) + 0.002;
      kit.ball(
        [0.0115, 0.0115, 0.005],
        {
          at: [Math.sin(a) * r, mix(b.hip, b.neck, t), Math.cos(a) * r * DEPTH],
          turn: [0, (a * 180) / Math.PI, 0],
          color,
          joint: J.body,
          finish: 'gloss',
          shade: 0,
        },
        6,
      );
    }
  }
}
/** Sewn-on stars all around, every row between those of the row below. Below the hips -1 is the hem of a coat that is so `long`. */
function stars(kit: Modeller, b: Build, color: string, rows: readonly number[], size: number, long = 0): void {
  const count = 6;
  rows.forEach((t, row) => {
    for (let i = 0; i < count; i++) {
      const a = ((i + (row % 2) * 0.5 + 0.25) / count) * Math.PI * 2;
      const r = (t < 0 ? 0.128 - t * long * 0.062 : girth(t)) + 0.005;
      const y = t < 0 ? mix(b.hip, hemOf(b, long), -t) : mix(b.hip, b.neck, t);
      const middle: V3 = [Math.sin(a) * r, y, Math.cos(a) * r * DEPTH];
      for (let point = 0; point < 5; point++)
        kit.lathe(
          [
            [size * 0.44, 0],
            [0, size],
          ],
          {
            at: middle,
            turn: [0, (a * 180) / Math.PI, point * 72 + row * 17],
            scale: [1, 1, 0.42],
            color,
            joint: J.body,
            finish: 'gloss',
            shade: 0,
          },
          4,
        );
    }
  });
}
/** A scarf with a knot in front and two ends. */
function neckerchief(kit: Modeller, b: Build, color: string, t: number, out: number): void {
  const cloth: Placed = { color, joint: J.body, finish: 'cloth', shade: 0.1 };
  const [x, y, z] = onChest(b, 0, t, out);
  kit.ball([0.02, 0.018, 0.016], { ...cloth, at: [x, y, z + 0.004] }, 9);
  for (const side of [-1, 1])
    kit.ball([0.018, 0.042, 0.009], { ...cloth, at: [side * 0.02, y - 0.036, z], turn: [-8, 0, side * 24] }, 9);
}
/** Knitted zigzag line all the way round. */
function zigzag(kit: Modeller, b: Build, color: string, t: number, fat: number): void {
  const path = Array.from({ length: 49 }, (_, i): V3 => {
    const a = (i / 48) * Math.PI * 2;
    const r = girth(t) * fat + 0.003;
    return [
      Math.sin(a) * r,
      mix(b.hip, b.neck, t) + (i % 4 === 0 ? 0.013 : i % 4 === 2 ? -0.013 : 0),
      Math.cos(a) * r * DEPTH,
    ];
  });
  kit.tube(path, 0.0075, { color, joint: J.body, finish: 'cloth', shade: 0 }, 6);
}

/** A pocket with the good spoon in it. Who sits has the knees there. */
function spoonPocket(kit: Modeller, b: Build): void {
  const front = 0.128 * (DEPTH + 0.02) + 0.012;
  const wood: Placed = { color: '#c98a55', joint: J.body, shade: 0 };
  kit.box([0.11, 0.062, 0.02], 0.009, {
    color: '#fff3df',
    joint: J.body,
    finish: 'cloth',
    at: [0, b.hip - 0.05, front],
    turn: [-7, 0, 0],
  });
  kit.tube(
    [
      [0.024, b.hip - 0.02, front],
      [0.034, b.hip + 0.05, front],
    ],
    0.0065,
    wood,
    6,
  );
  kit.ball([0.019, 0.026, 0.009], { ...wood, at: [0.038, b.hip + 0.072, front], turn: [0, 0, -8] }, 9);
}

const CUTS: Record<string, (look: AvatarLook) => Cut> = {
  'outfit-raincoat': () => ({
    top: '#ffcb2e',
    trim: '#f0a51d',
    legs: '#3f5f8a',
    shoes: '#e4574c',
    finish: 'gloss',
    long: 0.42,
    collar: 'hood',
    buttons: '#ffffff',
  }),
  'outfit-dungarees': (look) => ({
    top: stripes('#fff6e8', look.color, 0.034),
    trim: '#fff6e8',
    legs: '#4a76a8',
    shoes: '#8a5236',
    collar: 'roll',
    extra(kit, b) {
      const denim: Placed = { color: '#4a76a8', joint: J.body, finish: 'cloth' };
      kit.lathe(
        soften([
          [0.133, b.hip - 0.035],
          [0.137, b.hip],
          [0.128, mix(b.hip, b.neck, 0.36)],
          [0.124, mix(b.hip, b.neck, 0.38)],
        ]),
        { ...denim, scale: [1, 1, DEPTH + 0.03] },
        28,
      );
      kit.box([0.128, 0.13, 0.03], 0.012, { ...denim, at: [0, mix(b.hip, b.neck, 0.3), 0.083] });
      kit.box([0.062, 0.05, 0.012], 0.006, {
        color: '#3d6592',
        joint: J.body,
        finish: 'cloth',
        at: [0, mix(b.hip, b.neck, 0.42), 0.112],
      });
      for (const side of [-1, 1]) {
        const strap = [
          onChest(b, side * 0.48, 0.66, 0.008),
          onChest(b, side * 0.62, 0.86, 0.012),
          [side * 0.066, b.neck - 0.022, 0] as V3,
          onBack(b, side * 0.5, 0.8, 0.01),
          onBack(b, side * 0.1, 0.4, 0.008),
        ];
        kit.tube(curve(strap, 4), 0.012, denim, 6);
        tuft(kit, onChest(b, side * 0.48, 0.66, 0.02), 0.012, '#f0c66f', J.body, 'metal');
      }
    },
  }),
  'outfit-star-pyjamas': () => ({
    top: '#5a6cc4',
    trim: '#f4f0ff',
    legs: '#5a6cc4',
    shoes: '#ffb3c4',
    long: 0.12,
    collar: 'roll',
    extra: (kit, b) => stars(kit, b, '#ffe27a', [0.02, 0.26, 0.5, 0.72], 0.024),
  }),
  'outfit-apron': () => ({
    top: '#fdf3e2',
    trim: '#e8906a',
    legs: '#6b5a72',
    shoes: '#8a5236',
    collar: 'roll',
    extra(kit, b) {
      const cloth: Placed = {
        color: ([x, y]) =>
          blend(
            '#f28c6b',
            '#ffb08f',
            Math.hypot(x - 0.03, y - b.hip - 0.02) < 0.016 || Math.hypot(x + 0.045, y - b.hip + 0.03) < 0.011 ? 1 : 0,
          ),
        joint: J.body,
        finish: 'cloth',
      };
      kit.lathe(
        soften([
          [0.16, b.hip - 0.12],
          [0.148, b.hip - 0.06],
          [0.136, b.hip + 0.02],
          [0.128, mix(b.hip, b.neck, 0.35)],
        ]),
        { ...cloth, scale: [1, 1, DEPTH + 0.02] },
        28,
      );
      kit.box([0.12, 0.13, 0.028], 0.012, { ...cloth, at: [0, mix(b.hip, b.neck, 0.32), 0.086] });
      if (!b.wheels) spoonPocket(kit, b);
      kit.tube(
        curve(
          [
            onChest(b, -0.5, 0.72, 0.01),
            [-0.06, b.neck - 0.012, 0],
            [0, b.neck, -0.06],
            [0.06, b.neck - 0.012, 0],
            onChest(b, 0.5, 0.72, 0.01),
          ],
          4,
        ),
        0.008,
        cloth,
        6,
      );
    },
  }),
  'outfit-sailor': () => ({
    top: stripes('#ffffff', '#3b67b0', 0.04),
    sleeves: stripes('#ffffff', '#3b67b0', 0.04),
    trim: '#2f4f8f',
    legs: '#2f4f8f',
    shoes: '#f4f0e8',
    collar: 'cape',
    extra: (kit, b) => neckerchief(kit, b, '#e4574c', 0.6, 0.02),
  }),
  'outfit-dragon': () => ({
    top: '#56bd7f',
    sleeves: '#4fb577',
    trim: '#ff9f5a',
    legs: '#4fb577',
    shoes: '#46a56b',
    long: 0.06,
    puffy: 0.14,
    collar: 'hood',
    extra(kit, b) {
      kit.ball(
        [0.082, 0.15, 0.03],
        {
          at: onChest(b, 0, 0.32, -0.002),
          turn: [-3, 0, 0],
          color: ([, y]) => blend('#ffe9a6', '#ffd773', clamp(Math.sin(y * 170) * 4, 0, 1)),
          joint: J.body,
          finish: 'cloth',
          shade: 0,
        },
        40,
      );
      const root = onBack(b, 0, 0.05, -0.02);
      const tail = curve(
        [root, [0, root[1] - 0.07, root[2] - 0.12], [0.06, 0.09, root[2] - 0.22], [0.15, 0.12, root[2] - 0.27]],
        6,
      );
      kit.tube(tail, (t) => 0.062 * (1 - t) + 0.008, { color: '#4fb577', joint: J.body, finish: 'cloth' }, 10);
      const spike = (at: V3, size: number, lean: number): void =>
        void kit.lathe(
          [
            [size * 0.62, 0],
            [size * 0.3, size * 0.6],
            [0, size * 1.05],
          ],
          { at, turn: [lean, 0, 0], scale: [0.45, 1, 1], color: '#ff9f5a', joint: J.body, finish: 'cloth' },
          8,
        );
      for (let i = 0; i < 4; i++) spike(onBack(b, 0, 0.3 + i * 0.18, -0.006), 0.05 - i * 0.004, -80);
      for (const i of [4, 8, 12]) spike(add(tail[i]!, [0, 0.036 - i * 0.0016, 0]), 0.044 - i * 0.0018, -18);
    },
  }),
  'outfit-bee': () => ({
    top: stripes('#ffcf33', '#3a2b3a', 0.062),
    sleeves: '#3a2b3a',
    trim: '#fff3c9',
    legs: '#3a2b3a',
    shoes: '#3a2b3a',
    long: 0.1,
    puffy: 0.2,
    collar: 'fur',
    extra(kit, b) {
      for (const side of [-1, 1]) {
        kit.ball(
          [0.075, 0.115, 0.012],
          {
            at: add(onBack(b, side * 0.35, 0.66, 0.012), [side * 0.075, 0.05, -0.02]),
            turn: [0, side * 24, side * -34],
            color: '#eaf6ff',
            joint: J.body,
            finish: 'gloss',
            shade: 0,
          },
          12,
        );
        kit.ball(
          [0.05, 0.075, 0.01],
          {
            at: add(onBack(b, side * 0.35, 0.44, 0.012), [side * 0.066, -0.01, -0.018]),
            turn: [0, side * 24, side * -70],
            color: '#d9eefc',
            joint: J.body,
            finish: 'gloss',
            shade: 0,
          },
          10,
        );
      }
    },
  }),
  'outfit-explorer': () => ({
    top: '#c9a56a',
    trim: '#8f6a3c',
    legs: '#7d8a5a',
    shoes: '#7a4a30',
    long: 0.16,
    collar: 'roll',
    buttons: '#8f6a3c',
    extra(kit, b) {
      for (const side of [-1, 1])
        for (const t of [0.16, 0.6])
          kit.box(
            [0.05, 0.042, 0.014],
            0.006,
            {
              at: add(onChest(b, side * 0.5, t, 0), [0, -0.02, 0]),
              turn: [0, side * 28, 0],
              color: '#b8935a',
              joint: J.body,
              finish: 'cloth',
            },
            2,
          );
      kit.lathe(
        [
          [0.139, b.hip + 0.035],
          [0.141, b.hip + 0.044],
          [0.139, b.hip + 0.062],
        ],
        { scale: [1, 1, DEPTH + 0.02], color: '#7a4a30', joint: J.body },
        28,
      );
      neckerchief(kit, b, '#e4574c', 0.84, 0.03);
    },
  }),
  'outfit-keeper': () => ({
    top: '#34508f',
    trim: '#e7b55c',
    legs: '#4a3f5c',
    shoes: '#6b4030',
    long: 0.62,
    collar: 'cape',
    buttons: '#f0c66f',
  }),
  'outfit-snowsuit': (look) => ({
    top: look.color,
    trim: '#ffffff',
    legs: look.color,
    shoes: '#4a5f9a',
    puffy: 0.34,
    quilted: 0.052,
    collar: 'fur',
    extra(kit, b) {
      // one zip from top to toe, a pocket for a warm bun, and the hood on the back
      kit.tube(
        [0.02, 0.2, 0.4, 0.6, 0.78].map((t) => onChest(b, 0, t, 0.012 + 0.046 * (1 - t * t))),
        0.0065,
        { color: '#ffd24d', joint: J.body, finish: 'metal', shade: 0 },
        6,
      );
      kit.ball(
        [0.01, 0.018, 0.007],
        { color: '#ffd24d', joint: J.body, finish: 'metal', at: onChest(b, 0, 0.7, 0.042) },
        8,
      );
      kit.ball(
        [0.094, 0.066, 0.06],
        { at: [0, b.neck + 0.002, -0.082], color: look.color, joint: J.body, finish: 'cloth' },
        12,
      );
    },
  }),
  'outfit-stargazer': () => ({
    top: '#5d3f9e',
    sleeves: '#5d3f9e',
    trim: '#e7c26a',
    legs: '#43307a',
    shoes: '#c99a4a',
    long: 0.86,
    collar: 'cape',
    extra(kit, b) {
      stars(kit, b, '#ffd87a', [-0.8, -0.38, 0.48], 0.026, 0.86);
      // the moon has the best place
      const [, y, z] = onChest(b, 0, 0.1, 0.012);
      kit.tube(
        Array.from({ length: 15 }, (_, i): V3 => {
          const a = 0.75 + (i / 14) * (Math.PI * 2 - 1.5);
          return [0.008 + Math.cos(a) * 0.036, y + Math.sin(a) * 0.04, z - Math.abs(Math.cos(a)) * 0.004];
        }),
        (t) => 0.002 + 0.015 * Math.sin(Math.PI * t),
        { color: '#fff0b8', joint: J.body, finish: 'gloss', shade: 0 },
        8,
      );
    },
  }),
  'outfit-jumper': (look) => ({
    top: look.color,
    trim: '#fff3df',
    legs: '#55688f',
    shoes: '#8a5236',
    puffy: 0.08,
    collar: 'roll',
    extra(kit, b) {
      for (const t of [0.16, 0.42, 0.68]) zigzag(kit, b, '#fff3df', t, 1 + 0.08 * (1 - t * t));
      for (const t of [0.29, 0.55]) sprinkle(kit, b, '#ffd34d', 1, t);
    },
  }),
};
const usual = (look: AvatarLook): Cut => ({
  top: look.color,
  trim: '#fff3df',
  legs: '#46587f',
  shoes: '#7a4a30',
  long: 0.1,
  collar: 'hood',
  buttons: '#fff3df',
});

/** More rings on the same outline: stripes need them. */
function dense(outline: ReadonlyArray<readonly [number, number]>, step: number): Array<[number, number]> {
  return outline.flatMap(([r, y], i): Array<[number, number]> => {
    const next = outline[i + 1];
    if (!next) return [[r, y]];
    const count = Math.max(1, Math.round(Math.abs(next[1] - y) / step));
    return Array.from({ length: count }, (_, k) => [mix(r, next[0], k / count), mix(y, next[1], k / count)]);
  });
}

export function addClothes(kit: Modeller, b: Build, look: AvatarLook, outfit: string | undefined): void {
  const cut = (outfit && CUTS[outfit]?.(look)) || usual(look);
  const { finish = 'cloth', long = 0, puffy = 0, trim, quilted } = cut;
  const roll = (along: number): number => (quilted ? 0.93 + 0.1 * Math.abs(Math.sin((along / quilted) * Math.PI)) : 1);
  const fat = 1 + puffy;
  const cloth = (color: Tint, joint: number): Placed => ({ color, joint, finish, shade: 0.34 });
  const skin: Placed = { color: SKIN_TONES[look.skin], joint: J.head, shade: 0.1 };
  const hem = hemOf(b, long);
  const flare = 0.128 + long * 0.062;

  const line = [0.02, 0.2, 0.42, 0.62, 0.78, 0.9, 1].map((t): [number, number] => [
    girth(t) * (1 + puffy * (1 - t * t)),
    mix(b.hip, b.neck, t),
  ]);
  const outline = soften(
    [
      [0, hem],
      [flare * 0.93 * fat, hem],
      [flare * fat, hem + 0.012],
      [mix(flare, 0.128, 0.6) * fat, mix(hem, b.hip, 0.6)],
      ...line,
      [0.03, b.neck + 0.02],
    ],
    1,
  );
  kit.lathe(
    quilted
      ? dense(outline, 0.0065).map(([r, y]) => [r * roll(y - hem), y] as const)
      : typeof cut.top === 'function'
        ? dense(outline, 0.0055)
        : outline,
    { ...cloth(cut.top, J.body), scale: [1, 1, DEPTH] },
    32,
  );
  kit.lathe(
    [
      [flare * 0.97 * fat, hem - 0.004],
      [flare * 1.03 * fat, hem + 0.004],
      [flare * 1.02 * fat, hem + 0.02],
    ],
    { ...cloth(trim, J.body), scale: [1, 1, DEPTH] },
    32,
  );
  kit.tube(
    [
      [0, b.neck - 0.03, 0],
      [0, b.neck + 0.05, 0],
    ],
    0.05,
    skin,
    12,
  );

  for (const side of [-1, 1] as const) {
    const [arm, leg] = side > 0 ? [J.armL, J.legL] : [J.armR, J.legR];
    const top: V3 = [side * b.shoulder * 0.86, b.arms, 0];
    const wrist: V3 = [side * (b.shoulder + 0.01), b.arms - b.arm + 0.04, 0.01];
    const sleeve = cloth(cut.sleeves ?? cut.top, arm);
    kit.ball(b.limb * 1.22 * fat, { ...sleeve, at: top }, 12);
    kit.tube(
      curve(
        [top, [side * (b.shoulder + 0.014), mix(top[1], wrist[1], 0.5), 0.002], wrist],
        quilted || typeof sleeve.color === 'function' ? 18 : 4,
      ),
      (t) => b.limb * mix(1.2, 1.14, t) * fat * roll(t * (b.arm - 0.04)),
      sleeve,
      14,
    );
    kit.tube([add(wrist, [0, 0.012, 0]), add(wrist, [0, -0.008, 0])], b.limb * 1.26 * fat, cloth(trim, arm), 14);
    // mittens with a thumb hold things better than five thin fingers
    const hand: V3 = [wrist[0], b.arms - b.arm, 0.014];
    kit.ball([b.limb * 0.98, b.limb * 1.12, b.limb * 1.02], { ...skin, joint: arm, at: hand }, 14);
    kit.ball(
      [b.limb * 0.34, b.limb * 0.56, b.limb * 0.36],
      { ...skin, joint: arm, at: add(hand, [side * -0.018, 0.008, 0.032]), turn: [-24, 0, side * 18] },
      8,
    );

    const trousers = cloth(cut.legs, leg);
    const [knee, foot]: [V3, V3] = b.wheels
      ? [
          [side * b.stance, b.hip - 0.004, 0.13],
          [side * b.stance, b.hip - 0.165, 0.15],
        ]
      : [
          [side * b.stance, b.hip * 0.55, 0.004],
          [side * b.stance, 0.055, 0],
        ];
    kit.tube(
      curve([[side * b.stance, b.hip + 0.01, 0], knee, foot], quilted ? 14 : 5),
      (t) => mix(0.058, 0.05, t) * (1 + puffy * 0.6) * roll(t * b.hip),
      trousers,
      14,
    );
    kit.tube([add(foot, [0, 0.016, 0]), add(foot, [0, -0.012, 0])], 0.054 * (1 + puffy * 0.5), cloth(trim, leg), 12);
    kit.ball(
      [0.053, 0.042, 0.08],
      {
        at: [foot[0] + side * 0.006, foot[1] - 0.016, foot[2] + 0.026],
        turn: [0, side * 7, 0],
        color: cut.shoes,
        joint: leg,
        finish: 'gloss',
      },
      14,
    );
    kit.ball(
      [0.056, 0.015, 0.083],
      {
        at: [foot[0] + side * 0.006, foot[1] - 0.042, foot[2] + 0.026],
        turn: [0, side * 7, 0],
        color: '#fbf3e2',
        joint: leg,
      },
      12,
    );
  }

  if (cut.buttons)
    for (const t of [0.12, 0.36, 0.6])
      kit.ball(
        [0.0115, 0.0115, 0.006],
        { at: onChest(b, 0, t, 0.004 + puffy * 0.08), color: cut.buttons, joint: J.body, finish: 'gloss' },
        8,
      );
  addCollar(kit, b, cut);
  cut.extra?.(kit, b);
}

function addCollar(kit: Modeller, b: Build, { collar = 'roll', trim, top, finish = 'cloth' }: Cut): void {
  const y = b.neck - 0.012;
  const ring = (radius: number, thick: number, color: Tint, height = y, back = 0): void => {
    // the last step lies on the first one, so that there is no slit
    const path = Array.from(
      { length: 26 },
      (_, i): V3 => [
        Math.sin((i / 24) * Math.PI * 2) * radius,
        height + Math.cos((i / 24) * Math.PI * 2) * -0.014 + back * Math.max(0, -Math.cos((i / 24) * Math.PI * 2)),
        Math.cos((i / 24) * Math.PI * 2) * radius * 0.92,
      ],
    );
    kit.tube(path, thick, { color, joint: J.body, finish: 'cloth', shade: 0.2 }, 8);
  };
  if (collar === 'roll') ring(0.062, 0.021, trim);
  if (collar === 'fur')
    for (let i = 0; i < 14; i++)
      tuft(
        kit,
        [Math.sin(i * 0.449) * 0.074, y + (i % 2) * 0.008, Math.cos(i * 0.449) * 0.068],
        0.032,
        '#fffaf0',
        J.body,
      );
  if (collar === 'hood') {
    ring(0.066, 0.026, typeof top === 'function' ? trim : top, y, 0.012);
    kit.ball(
      [0.086, 0.05, 0.05],
      {
        at: [0, y + 0.002, -0.07],
        turn: [24, 0, 0],
        color: typeof top === 'function' ? trim : top,
        joint: J.body,
        finish,
      },
      12,
    );
    ring(0.054, 0.012, trim, y + 0.012);
  }
  if (collar === 'cape') {
    kit.lathe(
      soften([
        [0.152, b.arms - 0.05],
        [0.158, b.arms - 0.042],
        [0.118, b.arms + 0.012],
        [0.07, y + 0.006],
        [0.056, y + 0.014],
      ]),
      { color: trim, joint: J.body, finish: 'cloth', scale: [1, 1, 0.86] },
      32,
    );
    ring(0.058, 0.014, '#fff3df', y + 0.012);
  }
}
