/** Sixteen hats. Numbers are radii of the head, the origin sits where a brim would rest. */
import type { Modeller, Placed, Tint } from '../clay/kit.ts';
import { blend, soften } from '../clay/kit.ts';
import type { V3 } from '../math.ts';
import { seeded } from '../math.ts';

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
  const dice = seeded(main);
  hat.ball(0.27, { at: [0, 1.1, 0], color: bobble, finish: 'cloth' });
  for (let i = 0; i < 14; i++)
    hat.ball(
      0.12,
      {
        at: [(dice() - 0.5) * 0.42, 1.1 + (dice() - 0.5) * 0.42, (dice() - 0.5) * 0.42],
        color: bobble,
        finish: 'cloth',
      },
      6,
    );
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
          6,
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
    for (const side of [-1, 1])
      hat.ball(
        [0.13, 0.17, 0.06],
        { at: [side * 0.08, 0.42, 1.08], turn: [-22, 0, side * 38], color: '#fff3df', finish: 'cloth' },
        9,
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
        [1.08, 0.28],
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
    hat.ball([0.78, 0.07, 0.42], { at: [0, -0.02, 0.98], turn: [16, 0, 0], color: '#26335c', finish: 'gloss' }, 14);
    hat.ball([0.14, 0.16, 0.06], { at: [0, 0.3, 1.16], color: '#f0c66f', finish: 'metal' }, 9);
  },
  'hat-chef'(hat) {
    const white: Placed = { color: '#fffaf2', finish: 'cloth', shade: 0.2 };
    hat.lathe(
      [
        [1.06, 0],
        [1.1, 0.03],
        [1.08, 0.5],
      ],
      white,
    );
    around(8, (x, z) => hat.ball([0.46, 0.5, 0.46], { ...white, at: [x * 0.68, 0.92, z * 0.68] }));
    hat.ball([0.84, 0.66, 0.84], { ...white, at: [0, 1.05, 0] }, 16);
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
    hat.lathe(soften(DOME), { color: '#a77a52', finish: 'cloth' });
    hat.tube(circle(1.09, 0.03), 0.09, { color: '#8a5f3e', finish: 'cloth' });
    hat.tube(
      [
        [0, 0.76, 0],
        [0.02, 1.0, 0.02],
        [0, 1.22, 0],
      ],
      0.055,
      { color: '#7fc06a' },
    );
    leaf(hat, [0.26, 1.28, 0], [0, 90, 22], '#8fd07a', 1.25);
    leaf(hat, [-0.24, 1.22, 0.04], [0, 80, -26], '#6fbd62', 1.1);
  },
  'hat-space-helmet'(hat) {
    const card: Placed = {
      color: ([x, y]) => blend('#c99a63', '#ddb27c', 0.5 + 0.5 * Math.sin((x + y) * 420)),
      shade: 0.18,
    };
    const [half, top, low] = [1.34, 1.08, -1.26];
    const tall = top - low;
    for (const side of [-1, 1]) hat.box([0.09, tall, 2.6], 0.03, { ...card, at: [side * half, low, 0.04] });
    hat.box([half * 2, tall, 0.09], 0.03, { ...card, at: [0, low, -1.26] });
    hat.box([half * 2 + 0.09, 0.09, 2.6], 0.03, { ...card, at: [0, top - 0.04, 0.04] });
    // the front is a frame around the face
    hat.box([half * 2, 0.34, 0.09], 0.03, { ...card, at: [0, top - 0.34, 1.3] });
    for (const side of [-1, 1]) hat.box([0.3, tall, 0.09], 0.03, { ...card, at: [side * (half - 0.14), low, 1.3] });
    hat.box([0.9, 0.2, 0.03], 0.02, { at: [0, top - 0.28, 1.36], color: '#e4574c' });
    for (const [x, color] of [
      [-0.86, '#5aa9ff'],
      [0.86, '#ffd24d'],
    ] as const)
      hat.ball([0.1, 0.1, 0.05], { at: [x, top - 0.18, 1.36], color, finish: 'gloss' }, 8);
    hat.tube(
      [
        [0.9, top, -0.6],
        [0.95, top + 0.5, -0.62],
      ],
      0.035,
      { color: '#9aa6bd', finish: 'metal' },
    );
    hat.ball(0.12, { at: [0.95, top + 0.56, -0.62], color: '#e4574c', finish: 'gloss' }, 9);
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
    const cloth: Placed = { color: '#5b8def', finish: 'cloth' };
    for (const side of [-1, 1]) {
      const ring = Array.from({ length: 25 }, (_, i): V3 => {
        const a = (i / 24) * Math.PI * 2;
        return onFace(side * 0.43 + Math.cos(a) * 0.31, -0.15 + Math.sin(a) * 0.32, 0.03);
      });
      hat.tube(ring, 0.085, cloth);
      hat.ball(
        [0.17, 0.07, 0.05],
        { ...cloth, at: onFace(side * 0.79, 0.16, 0.05), turn: [0, side * 50, side * 34] },
        8,
      );
      hat.tube(
        [
          onFace(side * 0.72, -0.12, 0.04),
          [side * 1.05, -0.56, 0.16],
          [side * 1.06, -0.52, -0.14],
          [side * 0.8, -0.48, -0.76],
          [0, -0.46, -1.08],
        ],
        0.045,
        cloth,
        6,
      );
    }
    hat.ball([0.11, 0.1, 0.05], { at: onFace(0, -0.06, 0.06), color: '#ffd24d', finish: 'gloss' }, 8);
  },
};
