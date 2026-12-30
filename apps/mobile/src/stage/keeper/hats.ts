/** Sixteen hats. Numbers are radii of the head, the origin sits where a brim would rest. */
import type { Modeller, Placed, Tint } from '../clay/kit.ts';
import { blend, soften } from '../clay/kit.ts';
import type { V3 } from '../math.ts';

/** Places a shape on the head. Everything that is added is given in head radii. */
export interface HatStand {
  lathe(outline: ReadonlyArray<readonly [number, number]>, look: Placed, segments?: number): void;
  ball(radius: number | V3, look: Placed, detail?: number): void;
  box(size: V3, round: number, look: Placed): void;
  tube(path: V3[], radius: number | ((t: number) => number), look: Placed, segments?: number): void;
}
export function hatStand(kit: Modeller, middle: V3, radius: number, joint: number): HatStand {
  // a pattern goes around its own thing, wherever that is worn
  const tint = ({ color }: Placed): Tint =>
    typeof color === 'function'
      ? ([x, y, z], normal) => color([x - middle[0], y - middle[1], z - middle[2]], normal)
      : color;
  const place = (look: Placed): Placed => ({
    ...look,
    color: tint(look),
    joint,
    at: [
      middle[0] + (look.at?.[0] ?? 0) * radius,
      middle[1] + (look.at?.[1] ?? 0) * radius,
      middle[2] + (look.at?.[2] ?? 0) * radius,
    ],
  });
  return {
    lathe: (outline, look, segments = 36) =>
      void kit.lathe(
        outline.map(([r, y]) => [r * radius, y * radius] as const),
        place(look),
        segments,
      ),
    ball: (size, look, detail = 12) =>
      void kit.ball(
        typeof size === 'number' ? size * radius : (size.map((v) => v * radius) as V3),
        place(look),
        detail,
      ),
    box: (size, round, look) => void kit.box(size.map((v) => v * radius) as V3, round * radius, place(look), 2),
    tube: (path, thick, look, segments = 8) =>
      void kit.tube(
        path.map((p): V3 => [middle[0] + p[0] * radius, middle[1] + p[1] * radius, middle[2] + p[2] * radius]),
        typeof thick === 'number' ? thick * radius : (t) => thick(t) * radius,
        { ...look, color: tint(look), joint },
        segments,
      ),
  };
}

/** The last step lies on the first one: otherwise a thick tube has a slit where its ends meet. */
const circle = (radius: number, y: number, steps = 32): V3[] =>
  Array.from(
    { length: steps + 2 },
    (_, i): V3 => [Math.sin((i / steps) * Math.PI * 2) * radius, y, Math.cos((i / steps) * Math.PI * 2) * radius],
  );
const around = (count: number, draw: (x: number, z: number, angle: number, i: number) => void): void => {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    draw(Math.sin(angle), Math.cos(angle), (angle * 180) / Math.PI, i);
  }
};
const DOME: ReadonlyArray<readonly [number, number]> = [
  [1.09, -0.02],
  [1.09, 0.2],
  [0.98, 0.46],
  [0.72, 0.68],
  [0.36, 0.79],
  [0, 0.82],
];

/** Five flat points that look forwards, a little raised in the middle. */
export function star(stand: HatStand, [x, y, z]: V3, size: number, look: Placed): void {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    stand.lathe(
      [
        [size * 0.42, 0],
        [0, size],
      ],
      { ...look, at: [x, y, z], turn: [0, 0, (-a * 180) / Math.PI], scale: [1, 1, 0.3] },
      4,
    );
  }
}

/** Point on the face in head radii, `out` above the skin. */
const onFace = (x: number, y: number, out: number): V3 => [
  x,
  y - 0.44,
  0.97 * Math.sqrt(Math.max(0, 1 - (x / 1.03) ** 2 - (y / 0.98) ** 2)) + 0.1 + out,
];

function knitted(hat: HatStand, main: string, stripe: string, bobble: string): void {
  hat.lathe(soften(DOME.map(([r, y]) => [r * 1.08, y * 1.32 - 0.12] as const)), {
    color: ([x, y, z]) =>
      blend(main, stripe, Math.abs(Math.sin(y * 34 + 1.5)) < 0.3 ? 1 : 0.06 + 0.06 * Math.sin(Math.atan2(x, z) * 34)),
    finish: 'cloth',
  });
  hat.tube(circle(1.13, -0.1), 0.17, { color: stripe, finish: 'cloth', shade: 0.4 }, 10);
  // tufts all over a ball, evenly like seeds on a sunflower
  hat.ball(0.25, { at: [0, 1.08, 0], color: bobble, finish: 'cloth' }, 9);
  for (let i = 0; i < 26; i++) {
    const up = 1 - ((i + 0.5) / 26) * 1.8;
    const [out, angle] = [Math.sqrt(1 - up * up), i * 2.4];
    hat.ball(
      0.1,
      {
        at: [Math.sin(angle) * out * 0.23, 1.08 + up * 0.23, Math.cos(angle) * out * 0.23],
        color: i % 3 ? bobble : blend(bobble, stripe === bobble ? main : stripe, 0.22),
        finish: 'cloth',
      },
      5,
    );
  }
}
const leaf = (hat: HatStand, at: V3, turn: V3, color: string, size = 1): void =>
  hat.ball([0.15 * size, 0.04 * size, 0.27 * size], { at, turn, color }, 8);

export const HATS: Record<string, (hat: HatStand) => void> = {
  'hat-sun'(hat) {
    const straw: Placed = {
      color: ([x, y, z]) => blend('#e9bd63', '#ffe3a1', 0.5 + 0.5 * Math.sin(Math.hypot(x, z) * 240 + y * 160)),
      finish: 'cloth',
      shade: 0.2,
    };
    hat.lathe(
      soften([
        [0.9, 0.05],
        [1.35, 0.02],
        [1.95, -0.16],
        [2.02, -0.12],
        [1.4, 0.09],
        [1.07, 0.12],
        [1.02, 0.46],
        [0.76, 0.74],
        [0.3, 0.84],
        [0, 0.85],
      ]),
      straw,
      44,
    );
    hat.lathe(
      [
        [1.1, 0.1],
        [1.12, 0.2],
        [1.08, 0.33],
      ],
      { color: '#e4574c', finish: 'cloth' },
      44,
    );
    hat.ball([0.2, 0.14, 0.1], { at: [0.86, 0.22, 0.72], turn: [0, 50, 24], color: '#e4574c', finish: 'cloth' });
    hat.ball([0.2, 0.14, 0.1], { at: [0.66, 0.2, 0.9], turn: [0, 50, -24], color: '#c9433a', finish: 'cloth' });
  },
  'hat-rain'(hat) {
    const yellow: Placed = { color: '#ffcb2e', finish: 'gloss' };
    hat.lathe(
      soften([
        [1.0, 0],
        [1.52, -0.2],
        [1.55, -0.14],
        [1.1, 0.1],
        [1.06, 0.4],
        [0.8, 0.7],
        [0.34, 0.86],
        [0, 0.88],
      ]),
      { ...yellow, turn: [-9, 0, 0] },
    );
    hat.lathe(
      [
        [1.115, 0.09],
        [1.13, 0.14],
        [1.11, 0.2],
      ],
      { color: '#f0a51d', turn: [-9, 0, 0] },
    );
    hat.ball(0.09, { at: [0, 0.88, 0], color: '#f0a51d', finish: 'gloss' }, 8);
    // it is raining
    for (const [x, y, z, size] of [
      [-0.62, 0.52, 0.76, 0.13],
      [0.12, 0.62, 0.84, 0.1],
      [0.74, 0.34, 0.82, 0.12],
      [-0.86, 0.06, 1.0, 0.1],
      [0.3, 0.1, 1.3, 0.13],
      [0.5, 0.86, 0.3, 0.09],
    ] as const)
      hat.ball([size, size * 1.15, size], { at: [x, y, z], color: '#8fd2ff', finish: 'gloss', shade: 0.1 }, 8);
  },
  'hat-party'(hat) {
    hat.lathe(
      soften(
        [
          [0.62, 0.42],
          [0.6, 0.45],
          [0.02, 1.9],
          [0, 1.9],
        ],
        1,
      ),
      {
        at: [0, 0.06, 0],
        color: ([x, y, z]) => blend('#ff6b7f', '#ffe27a', Math.sin(Math.atan2(x, z) * 2 + y * 60) > 0.2 ? 1 : 0),
        finish: 'gloss',
      },
    );
    hat.ball(0.17, { at: [0, 1.98, 0], color: '#5aa9ff', finish: 'cloth' });
    around(12, (x, z) => hat.ball(0.1, { at: [x * 0.62, 0.5, z * 0.62], color: '#fff6e8', finish: 'cloth' }, 7));
  },
  'hat-flower'(hat) {
    hat.tube(circle(1.09, 0.12), 0.07, { color: '#6fae5a' });
    around(11, (x, z, angle, i) => {
      const at: V3 = [x * 1.14, 0.15 + (i % 2) * 0.05, z * 1.14];
      for (let p = 0; p < 7; p++) {
        const turn = (p / 7) * 360;
        const [c, s] = [Math.cos((turn * Math.PI) / 180) * 0.13, Math.sin((turn * Math.PI) / 180) * 0.13];
        hat.ball(
          [0.1, 0.06, 0.03],
          { at: [at[0] + z * c, at[1] + s, at[2] - x * c], turn: [0, angle, turn], color: '#ffffff' },
          5,
        );
      }
      hat.ball(0.085, { at: [x * 1.2, at[1], z * 1.2], color: '#ffc93d' }, 7);
      leaf(hat, [x * 1.1, 0.04, z * 1.1], [20, angle + 40, 0], '#7fc06a', 0.7);
    });
  },
  'hat-frog'(hat) {
    hat.lathe(soften(DOME.map(([r, y]) => [r * 1.02, y * 1.08] as const)), { color: '#6cc06a', finish: 'cloth' });
    hat.tube(circle(1.09, 0.03), 0.1, { color: '#58ab5c', finish: 'cloth' });
    for (const side of [-1, 1]) {
      hat.ball(0.3, { at: [side * 0.5, 0.88, 0.22], color: '#6cc06a', finish: 'cloth' });
      hat.ball(0.22, { at: [side * 0.52, 0.93, 0.36], color: '#ffffff', finish: 'gloss' });
      hat.ball(0.12, { at: [side * 0.52, 0.93, 0.52], color: '#2b1a22', finish: 'gloss' }, 9);
      hat.ball([0.12, 0.08, 0.04], { at: [side * 0.72, 0.36, 0.86], turn: [0, side * 40, 0], color: '#ff9fae' }, 8);
    }
  },
  'hat-paper-crown'(hat) {
    const paper: Placed = { color: '#ffd24d', finish: 'gloss', shade: 0.15 };
    hat.lathe(
      [
        [1.1, 0.02],
        [1.14, 0.05],
        [1.16, 0.34],
        [1.12, 0.36],
        [1.08, 0.05],
      ],
      paper,
      40,
    );
    around(9, (x, z, angle, i) => {
      hat.lathe(
        [
          [0.37, 0],
          [0, 0.52],
        ],
        { ...paper, at: [x * 1.12, 0.3, z * 1.12], turn: [0, angle, 0], scale: [1, 1, 0.13] },
        4,
      );
      hat.ball(
        0.07,
        { at: [x * 1.12, 0.84, z * 1.12], color: ['#e4574c', '#5aa9ff', '#5ad1a0'][i % 3]!, finish: 'gloss' },
        7,
      );
    });
  },
  'hat-bobble': (hat) => knitted(hat, '#4d8fc4', '#fff3df', '#fff3df'),
  'hat-supporter'(hat) {
    knitted(hat, '#e0578f', '#ffd9e8', '#fff3df');
    // two halves that meet at the tip below
    for (const side of [-1, 1])
      hat.ball(
        [0.15, 0.27, 0.08],
        { at: [side * 0.1, 0.4, 1.08], turn: [-22, 0, side * -40], color: '#fffaf0', finish: 'cloth', shade: 0 },
        12,
      );
  },
  'hat-acorn'(hat) {
    hat.lathe(
      soften([
        [1.0, 0],
        [1.24, 0.05],
        [1.2, 0.26],
        [0.95, 0.56],
        [0.5, 0.75],
        [0, 0.8],
      ]),
      {
        color: ([x, y, z]) =>
          blend(
            '#8a5a38',
            '#b98350',
            0.5 + 0.5 * Math.sin(Math.atan2(x, z) * 16 + (Math.floor(y * 90) % 2) * 3.1) * Math.sin(y * 260),
          ),
      },
    );
    hat.tube(
      [
        [0, 0.76, 0],
        [0.03, 0.98, 0],
        [0.13, 1.14, 0],
      ],
      (t) => 0.1 - t * 0.03,
      { color: '#7a4a30' },
    );
  },
  'hat-captain'(hat) {
    hat.lathe(
      [
        [1.06, 0],
        [1.1, 0.04],
        [1.1, 0.3],
      ],
      { color: '#2f4f8f' },
    );
    hat.lathe(
      soften([
        [1.0, 0.06],
        [1.05, 0.26],
        [1.42, 0.5],
        [1.4, 0.6],
        [0.9, 0.68],
        [0, 0.7],
      ]),
      { color: '#fffaf0', finish: 'cloth', turn: [-6, 0, 0] },
    );
    hat.lathe(
      [
        [1.105, 0.24],
        [1.13, 0.27],
        [1.11, 0.32],
      ],
      { color: '#f0c66f', finish: 'metal' },
    );
    hat.ball([0.8, 0.08, 0.46], { at: [0, 0.05, 0.96], turn: [16, 0, 0], color: '#26335c', finish: 'gloss' }, 14);
    // a golden anchor
    const gold: Placed = { color: '#ffc94d', finish: 'metal', shade: 0 };
    const front = (x: number, y: number): V3 => [x, y, 1.21 + (y - 0.1) * 0.42 - x * x * 0.4];
    hat.tube([front(0, 0.62), front(0, 0.4), front(0, 0.12)], 0.05, gold, 6);
    hat.tube([front(-0.15, 0.48), front(0.15, 0.48)], 0.045, gold, 6);
    hat.tube(
      Array.from({ length: 9 }, (_, i) =>
        front(Math.sin((i / 4 - 1) * 1.2) * 0.26, 0.32 - Math.cos((i / 4 - 1) * 1.2) * 0.2),
      ),
      0.05,
      gold,
      6,
    );
    hat.ball(0.085, { ...gold, at: front(0, 0.66) }, 7);
  },
  'hat-chef'(hat) {
    // white on white paper: the folds have to draw it
    const puff: Placed = {
      color: (_, normal) => blend('#ffffff', '#a9bbdc', Math.max(0, 0.34 - normal[1] * 0.75)),
      finish: 'cloth',
      shade: 0.12,
    };
    hat.lathe(
      [
        [1.06, 0],
        [1.1, 0.03],
        [1.08, 0.56],
      ],
      { color: ([x, , z]) => blend('#ffffff', '#c3d0ea', Math.sin(Math.atan2(x, z) * 18) > 0 ? 0.9 : 0), shade: 0.1 },
      72,
    );
    hat.tube(circle(1.09, 0.1), 0.075, { color: '#f2745f', finish: 'cloth', shade: 0 });
    around(8, (x, z) => hat.ball([0.46, 0.5, 0.46], { ...puff, at: [x * 0.72, 0.86, z * 0.72] }));
    hat.ball([0.8, 0.66, 0.8], { ...puff, at: [0, 1.1, 0] }, 16);
  },
  'hat-ringmaster'(hat) {
    hat.lathe(
      soften([
        [0.95, -0.04],
        [1.5, -0.04],
        [1.62, 0.04],
        [1.52, 0.13],
        [1.06, 0.12],
        [0.98, 0.22],
        [1.0, 1.1],
        [1.12, 1.36],
        [1.05, 1.44],
        [0, 1.45],
      ]),
      { color: '#3a2b48', finish: 'gloss', turn: [0, 0, -7] },
    );
    hat.lathe(
      [
        [1.0, 0.12],
        [1.04, 0.16],
        [1.03, 0.4],
      ],
      { color: '#e4574c', turn: [0, 0, -7] },
    );
    hat.ball([0.12, 0.12, 0.05], { at: [0.04, 0.26, 1.06], color: '#ffd24d', finish: 'metal' }, 9);
  },
  'hat-sprout'(hat) {
    // a flower pot with earth in it, and somebody has already come up
    hat.lathe(
      soften([
        [1.02, -0.06],
        [1.12, 0.0],
        [1.2, 0.34],
        [1.28, 0.36],
        [1.28, 0.56],
        [1.14, 0.58],
        [1.1, 0.46],
      ]),
      { color: '#e07a4e', shade: 0.2 },
    );
    hat.lathe(
      soften([
        [1.14, 0.44],
        [1.0, 0.6],
        [0.56, 0.74],
        [0, 0.8],
      ]),
      { color: ([x, y, z]) => blend('#6f4a34', '#8d6244', 0.5 + 0.5 * Math.sin(x * 170 + y * 90) * Math.sin(z * 150)) },
    );
    hat.tube(
      [
        [0, 0.7, 0],
        [0.02, 1.0, 0.02],
        [0, 1.28, 0],
      ],
      0.075,
      { color: '#7fc06a' },
    );
    leaf(hat, [0.36, 1.4, 0], [0, 90, 28], '#8fd07a', 1.7);
    leaf(hat, [-0.33, 1.34, 0.04], [0, 80, -30], '#6fbd62', 1.55);
  },
  'hat-space-helmet'(hat) {
    const card: Placed = {
      color: ([x, y]) => blend('#c99a63', '#ddb27c', 0.5 + 0.5 * Math.sin((x + y) * 420)),
      shade: 0.18,
    };
    const [half, top, low] = [1.36, 1.14, -1.47];
    const tall = top - low;
    for (const side of [-1, 1]) hat.box([0.09, tall, 2.6], 0.03, { ...card, at: [side * half, low, 0.04] });
    hat.box([half * 2, tall, 0.09], 0.03, { ...card, at: [0, low, -1.26] });
    hat.box([half * 2 + 0.09, 0.09, 2.6], 0.03, { ...card, at: [0, top - 0.04, 0.04] });
    // the front has a round window for the face: four boards, four corners, and foil around it
    const [eye, wide] = [-0.24, 0.96];
    hat.box([half * 2, top - eye - wide, 0.09], 0.03, { ...card, at: [0, eye + wide, 1.3] });
    hat.box([half * 2, eye - wide - low, 0.09], 0.03, { ...card, at: [0, low, 1.3] });
    for (const side of [-1, 1]) {
      hat.box([half - wide, tall, 0.09], 0.03, { ...card, at: [(side * (half + wide)) / 2, low, 1.3] });
      for (const up of [-1, 1])
        hat.box([0.72, 0.4, 0.085], 0.02, {
          ...card,
          at: [side * wide * 0.7, eye + up * wide * 0.7, 1.3],
          turn: [0, 0, up > 0 ? side * -45 : side * -135],
        });
    }
    // painted dark inside, like space
    hat.box([half * 2 - 0.1, tall - 0.1, 0.03], 0.01, { at: [0, low + 0.04, -1.18], color: '#3b4a86', shade: 0 });
    const foil: Placed = { color: '#cfd8e8', finish: 'metal', shade: 0.1 };
    hat.tube(
      Array.from({ length: 34 }, (_, i): V3 => {
        const a = (i / 32) * Math.PI * 2;
        return [Math.sin(a) * wide, eye + Math.cos(a) * wide, 1.35];
      }),
      0.1,
      foil,
    );
    // red tape all around, a star on it, paper cups on the ears and two buttons where the chin is
    hat.box([half * 2 + 0.16, 0.24, 2.72], 0.04, { at: [0, top - 0.34, 0.04], color: '#e4574c', shade: 0 });
    star(hat, [0, top - 0.16, 1.42], 0.36, { color: '#ffd24d', finish: 'gloss', shade: 0 });
    for (const side of [-1, 1]) {
      hat.lathe(
        soften([
          [0.52, 0],
          [0.52, 0.08],
          [0.28, 0.34],
          [0, 0.36],
        ]),
        { ...foil, at: [side * 1.38, eye - 0.1, 0.1], turn: [0, 0, side * -90] },
        18,
      );
      hat.ball(0.15, { at: [side * 1.76, eye - 0.1, 0.1], color: '#ffd24d', finish: 'gloss' }, 9);
      hat.ball(
        [0.14, 0.14, 0.06],
        { at: [side * 1.06, low + 0.3, 1.36], color: side < 0 ? '#5aa9ff' : '#5ad1a0', finish: 'gloss' },
        9,
      );
    }
    hat.tube(
      [
        [0.8, top, -0.4],
        [0.86, top + 0.56, -0.42],
      ],
      0.045,
      { color: '#9aa6bd', finish: 'metal' },
    );
    hat.ball(0.17, { at: [0.86, top + 0.62, -0.42], color: '#e4574c', finish: 'gloss' }, 10);
  },
  'hat-leaf-wreath'(hat) {
    hat.tube(circle(1.08, 0.1), 0.06, { color: '#9a7442' });
    around(16, (x, z, angle, i) => {
      leaf(
        hat,
        [x * 1.13, 0.13 + (i % 2) * 0.1, z * 1.13],
        [i % 2 ? 34 : -26, angle + 66, 0],
        ['#e08a3c', '#d9b04c', '#b9643a'][i % 3]!,
        0.92,
      );
      if (i % 3 === 0) hat.ball(0.09, { at: [x * 1.22, 0.16, z * 1.22], color: '#c8374a', finish: 'gloss' }, 7);
    });
  },
  'hat-kind-mask'(hat) {
    // sits lower than a hat: around the eyes
    const cloth: Placed = { color: '#5b8def', finish: 'cloth', shade: 0.12 };
    for (const side of [-1, 1]) {
      // two rings side by side: wide enough for a mask, open enough for the eyes, and the smile stays free
      for (const [r, thick, out, up, tall] of [
        [0.3, 0.07, 0.035, -0.14, 1.02],
        [0.41, 0.085, 0.02, -0.06, 0.86],
      ] as const)
        hat.tube(
          Array.from({ length: 26 }, (_, i): V3 => {
            const a = (i / 24) * Math.PI * 2;
            return onFace(side * 0.43 + Math.cos(a) * r, up + Math.sin(a) * r * tall, out);
          }),
          thick,
          cloth,
        );
      // friendly ears, and a stitched line in cream
      hat.ball(
        [0.13, 0.25, 0.07],
        { ...cloth, at: onFace(side * 0.72, 0.3, 0.06), turn: [-14, side * 40, side * -34] },
        10,
      );
      hat.tube(
        Array.from({ length: 26 }, (_, i): V3 => {
          const a = (i / 24) * Math.PI * 2;
          return onFace(side * 0.43 + Math.cos(a) * 0.36, -0.1 + Math.sin(a) * 0.33, 0.115);
        }),
        0.022,
        { color: '#fff3df', finish: 'cloth', shade: 0 },
        5,
      );
      hat.tube(
        [
          onFace(side * 0.8, -0.12, 0.04),
          [side * 1.05, -0.56, 0.16],
          [side * 1.06, -0.52, -0.14],
          [side * 0.8, -0.48, -0.76],
          [0, -0.46, -1.08],
        ],
        0.05,
        cloth,
        6,
      );
    }
    // and a heart in the middle
    for (const side of [-1, 1])
      hat.ball(
        [0.075, 0.14, 0.06],
        { at: onFace(side * 0.05, 0.12, 0.13), turn: [-8, 0, side * -40], color: '#ff6f8e', finish: 'gloss', shade: 0 },
        9,
      );
  },
};
