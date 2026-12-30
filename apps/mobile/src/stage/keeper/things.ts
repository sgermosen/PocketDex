/** Everything the keeper carries: glasses, hearing aid, wheelchair, backpacks and the lantern with the ribbon. */
import type { AvatarLook } from '@game/core';
import type { Modeller, Placed } from '../clay/kit.ts';
import { blend, curve, soften } from '../clay/kit.ts';
import type { V3 } from '../math.ts';
import { clamp } from '../math.ts';
import type { Build } from './build.ts';
import { onHead } from './hair.ts';
import type { HatStand } from './hats.ts';
import { hatStand } from './hats.ts';
import { J } from './moves.ts';

const circle = (middle: V3, radius: number, plane: 'front' | 'side' | 'flat', steps = 24): V3[] =>
  Array.from({ length: steps + 1 }, (_, i): V3 => {
    const [s, c] = [Math.sin((i / steps) * Math.PI * 2) * radius, Math.cos((i / steps) * Math.PI * 2) * radius];
    return plane === 'front'
      ? [middle[0] + s, middle[1] + c, middle[2]]
      : plane === 'side'
        ? [middle[0], middle[1] + s, middle[2] + c]
        : [middle[0] + s, middle[1], middle[2] + c];
  });

/** Aids are part of who somebody is: they are drawn with the same love as a crown. */
export function addAid(kit: Modeller, b: Build, look: AvatarLook): void {
  const h = b.head;
  if (look.aid === 'glasses') {
    const frame: Placed = { color: look.color, finish: 'gloss', joint: J.head, shade: 0 };
    for (const side of [-1, 1]) {
      const [x, y, z] = onHead(b, side * 26, -8, 1.13);
      const ring = circle([x, y, z], h * 0.3, 'front').map(
        ([px, py]): V3 => [px, py, z - (Math.abs(px) - Math.abs(x)) * 0.42],
      );
      kit.tube(ring, h * 0.034, frame, 8);
      const corner: V3 = [x + side * h * 0.29, y + h * 0.05, z - h * 0.12];
      kit.tube(
        curve([corner, [side * h * 1.06, y + h * 0.05, h * 0.3], [side * h * 1.05, y - h * 0.04, -h * 0.1]], 4),
        h * 0.026,
        frame,
        6,
      );
    }
    const [bx, by, bz] = onHead(b, 0, -5, 1.17);
    kit.tube(
      [
        [bx - h * 0.16, by, bz - h * 0.02],
        [bx, by + h * 0.05, bz],
        [bx + h * 0.16, by, bz - h * 0.02],
      ],
      h * 0.028,
      frame,
      6,
    );
  }
  if (look.aid === 'hearing-aid') {
    const shell: Placed = { color: look.color, finish: 'gloss', joint: J.head, shade: 0 };
    for (const side of [-1, 1]) {
      const ear: V3 = [side * h * 1.09, b.face + h * 0.08, -h * 0.1];
      kit.tube(
        curve(
          [
            [ear[0], ear[1] - h * 0.24, ear[2] - h * 0.06],
            [ear[0] + side * h * 0.03, ear[1], ear[2] - h * 0.1],
            [ear[0] + side * h * 0.02, ear[1] + h * 0.14, ear[2] + h * 0.06],
          ],
          4,
        ),
        h * 0.075,
        shell,
        8,
      );
      kit.ball(h * 0.075, { ...shell, at: [ear[0], ear[1] - h * 0.24, ear[2] - h * 0.06] }, 8);
      kit.tube(
        curve(
          [
            [ear[0] + side * h * 0.02, ear[1] + h * 0.14, ear[2] + h * 0.06],
            [ear[0] + side * h * 0.05, ear[1] + h * 0.02, ear[2] + h * 0.17],
            [ear[0] + side * h * 0.02, ear[1] - h * 0.14, ear[2] + h * 0.13],
          ],
          4,
        ),
        h * 0.02,
        { ...shell, color: '#ffffff' },
        6,
      );
    }
  }
  if (b.wheels) addWheelchair(kit, b, look.color);
}

function addWheelchair(kit: Modeller, b: Build, color: string): void {
  const frame: Placed = { color, finish: 'gloss', joint: J.root };
  const [seat, side, r] = [b.hip - 0.052, 0.158, b.wheel];
  kit.box([0.28, 0.034, 0.25], 0.014, { color: '#3f4a6b', finish: 'cloth', joint: J.root, at: [0, seat - 0.017, 0] });
  kit.box([0.27, 0.19, 0.03], 0.014, {
    color: '#3f4a6b',
    finish: 'cloth',
    joint: J.root,
    at: [0, seat + 0.02, -0.128],
    turn: [-7, 0, 0],
  });
  for (const s of [-1, 1]) {
    kit.tube(
      curve(
        [
          [s * 0.138, seat + 0.25, -0.19],
          [s * 0.138, seat + 0.2, -0.15],
          [s * 0.138, seat, -0.12],
          [s * 0.138, seat - 0.01, 0.1],
          [s * 0.12, seat - 0.05, 0.155],
          [s * 0.09, 0.062, 0.18],
        ],
        4,
      ),
      0.0125,
      frame,
      8,
    );
    kit.ball([0.015, 0.015, 0.03], { color: '#2b2f45', joint: J.root, at: [s * 0.138, seat + 0.252, -0.205] }, 8);
    // little front wheels
    kit.tube(
      [
        [s * 0.12, seat - 0.03, 0.1],
        [s * 0.12, 0.05, 0.1],
      ],
      0.009,
      frame,
      6,
    );
    kit.lathe(
      [
        [0.02, -0.011],
        [0.036, -0.009],
        [0.036, 0.009],
        [0.02, 0.011],
      ],
      { color: '#3a3f58', joint: J.root, at: [s * 0.12, 0.037, 0.1], turn: [0, 0, 90] },
      16,
    );
    // big wheels lean a little, like the fast ones
    const hub: V3 = [s * side, r, b.axle];
    const lean = (p: V3): V3 => [p[0] - s * (p[1] - r) * 0.12, p[1], p[2]];
    kit.tube(circle(hub, r - 0.013, 'side', 36).map(lean), 0.0135, { color: '#333852', joint: J.wheels, shade: 0 }, 8);
    kit.tube(
      circle([hub[0] + s * 0.021, r, b.axle], r * 0.8, 'side', 32).map(lean),
      0.0055,
      { color: '#dfe5f2', finish: 'metal', joint: J.wheels, shade: 0 },
      6,
    );
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      kit.tube(
        [hub, lean([hub[0], r + Math.sin(a) * (r - 0.016), b.axle + Math.cos(a) * (r - 0.016)])],
        0.0036,
        { color: '#dfe5f2', finish: 'metal', joint: J.wheels, shade: 0 },
        5,
      );
      // one bright bead per spoke tells that the wheel turns
      const m = lean([hub[0] + s * 0.004, r + Math.sin(a) * r * 0.5, b.axle + Math.cos(a) * r * 0.5]);
      kit.ball(
        0.0115,
        {
          at: m,
          color: ['#ffd24d', '#ff7a9c', '#5ad1a0', '#5aa9ff'][i % 4]!,
          finish: 'gloss',
          joint: J.wheels,
          shade: 0,
        },
        7,
      );
    }
    kit.ball([0.014, 0.024, 0.024], { at: hub, color, finish: 'gloss', joint: J.wheels, shade: 0 }, 10);
  }
  kit.box([0.2, 0.014, 0.075], 0.006, { ...frame, color: '#3a3f58', at: [0, 0.052, 0.185] });
}

const strap = (kit: Modeller, b: Build, color: string): void => {
  for (const s of [-1, 1])
    kit.tube(
      curve(
        [
          [s * 0.074, b.arms - 0.012, -0.085],
          [s * 0.082, b.arms + 0.034, 0],
          [s * 0.078, b.arms - 0.03, 0.082],
          [s * 0.094, b.arms - 0.12, 0.074],
          [s * 0.1, b.arms - 0.15, -0.05],
        ],
        4,
      ),
      0.0125,
      { color, joint: J.body, finish: 'cloth', shade: 0 },
      6,
    );
};
/** The origin is where a backpack touches the back; one unit is 0.1 of the figure. */
export const PACKS: Record<string, (pack: HatStand) => void> = {
  'pack-leaf'(pack) {
    const wide = (y: number): number =>
      0.98 * Math.sqrt(clamp((y + 1.42) / 1.1, 0, 1)) * clamp((1.5 - y) / 1.55, 0, 1) ** 0.8;
    const back = (x: number, y: number): number => -0.3 - 0.46 * Math.sqrt(Math.max(0, wide(y) ** 2 - x ** 2)) - 0.02;
    pack.lathe(
      Array.from({ length: 23 }, (_, i): [number, number] => {
        const y = -1.42 + (i / 22) * 2.92;
        return [wide(y), y];
      }),
      { at: [0, 0, -0.3], scale: [1, 1, 0.46], color: '#7cc05e', shade: 0.4 },
    );
    const vein: Placed = { color: '#d3efa2', shade: 0 };
    pack.tube(
      Array.from({ length: 13 }, (_, i): V3 => {
        const y = -1.3 + (i / 12) * 2.6;
        return [0, y, back(0, y)];
      }),
      0.05,
      vein,
    );
    for (const s of [-1, 1])
      for (const y of [-0.9, -0.35, 0.2])
        pack.tube(
          Array.from({ length: 7 }, (_, i): V3 => {
            const [x, up] = [s * (i / 6) * wide(y + 0.42) * 0.8, y + (i / 6) * 0.42];
            return [x, up, back(x, up)];
          }),
          0.036,
          vein,
        );
    // the stalk is its handle
    pack.tube(
      curve(
        [
          [0, 1.3, -0.3],
          [0.05, 1.66, -0.34],
          [0.3, 1.86, -0.34],
        ],
        4,
      ),
      0.07,
      { color: '#4f8f48' },
    );
  },
  'pack-teddy'(pack) {
    const fur: Placed = { color: '#c08a58', finish: 'cloth' };
    pack.ball([0.78, 0.8, 0.52], { ...fur, at: [0, -0.5, -0.42] });
    pack.ball([0.62, 0.56, 0.5], { ...fur, at: [0, 0.62, -0.48] });
    pack.ball([0.26, 0.2, 0.16], { color: '#f0d2a4', finish: 'cloth', at: [0, 0.52, -0.92] });
    pack.ball(0.07, { color: '#3a2620', finish: 'gloss', at: [0, 0.62, -1.07] }, 7);
    for (const s of [-1, 1]) {
      pack.ball([0.22, 0.22, 0.12], { ...fur, at: [s * 0.46, 1.06, -0.42] }, 8);
      pack.ball(0.065, { color: '#2b1a22', finish: 'gloss', at: [s * 0.24, 0.72, -0.93] }, 7);
      pack.ball([0.21, 0.46, 0.2], { ...fur, at: [s * 0.7, -0.14, -0.5], turn: [16, 0, s * 34] }, 10);
      pack.ball([0.24, 0.26, 0.34], { ...fur, at: [s * 0.48, -1.12, -0.6] }, 9);
    }
  },
  'pack-jamjar'(pack) {
    pack.lathe(
      soften([
        [0, -1.1],
        [0.66, -1.1],
        [0.76, -0.9],
        [0.76, 0.5],
        [0.58, 0.78],
        [0, 0.8],
      ]),
      {
        at: [0, 0, -0.62],
        color: ([x, y]) => blend('#b3203a', '#f05a6a', 0.5 + 0.5 * Math.sin(x * 60 + y * 34)),
        finish: 'gloss',
      },
    );
    pack.lathe(
      soften([
        [0.62, 0.76],
        [0.7, 0.8],
        [0.7, 1.06],
        [0.5, 1.12],
        [0, 1.12],
      ]),
      { at: [0, 0, -0.62], color: '#fff3df', finish: 'cloth' },
    );
    pack.box([0.86, 0.62, 0.05], 0.03, { at: [0, -0.5, -1.38], color: '#fffaf0' });
    pack.ball([0.17, 0.19, 0.05], { at: [0, -0.18, -1.43], color: '#e4374f', finish: 'gloss' }, 9);
  },
  'pack-cloud'(pack) {
    // sky blue from below, or it would be white on white
    const white: Placed = {
      color: (_, normal) => blend('#ffffff', '#8fbdf0', clamp(0.3 - normal[1] * 0.7, 0, 0.9)),
      finish: 'cloth',
      shade: 0.08,
    };
    for (const [x, y, r] of [
      [0, 0, 0.8],
      [-0.72, -0.24, 0.5],
      [0.74, -0.2, 0.52],
      [-0.32, 0.5, 0.52],
      [0.36, 0.42, 0.44],
      [-0.28, -0.5, 0.46],
      [0.32, -0.5, 0.46],
    ] as const)
      pack.ball([r, r, r * 0.8], { ...white, at: [x, y, -0.55] });
    for (const s of [-1, 1]) {
      pack.ball([0.1, 0.13, 0.05], { at: [s * 0.24, 0.1, -1.18], color: '#3f4f7d', finish: 'gloss' }, 8);
      pack.ball(
        [0.12, 0.08, 0.04],
        { at: [s * 0.44, -0.08, -1.09], turn: [0, s * -30, 0], color: '#ff9fb4', shade: 0 },
        8,
      );
    }
    pack.tube(
      Array.from({ length: 7 }, (_, i): V3 => [(i / 3 - 1) * 0.12, -0.1 + (i / 3 - 1) ** 2 * 0.07, -1.2]),
      0.028,
      { color: '#3f4f7d', shade: 0 },
      6,
    );
  },
  'pack-suitcase'(pack) {
    pack.box([1.9, 1.6, 0.66], 0.16, { at: [0, -1.0, -0.42], color: '#a4673f' });
    for (const x of [-0.6, 0.6]) pack.box([0.17, 1.64, 0.72], 0.05, { at: [x, -1.02, -0.42], color: '#7a4a30' });
    pack.tube(
      curve(
        [
          [-0.3, 0.6, -0.42],
          [-0.24, 0.84, -0.42],
          [0.24, 0.84, -0.42],
          [0.3, 0.6, -0.42],
        ],
        4,
      ),
      0.07,
      { color: '#7a4a30' },
    );
    for (const [x, y, color] of [
      [-0.22, 0.12, '#5aa9ff'],
      [0.24, -0.24, '#ffd24d'],
      [-0.1, -0.6, '#5ad1a0'],
    ] as const)
      pack.ball([0.24, 0.2, 0.03], { at: [x, y, -0.77], turn: [0, 0, x * 60], color, finish: 'gloss' }, 9);
  },
  'pack-cooler'(pack) {
    pack.box([1.5, 1.3, 0.86], 0.18, { at: [0, -1.05, -0.5], color: '#5cc3ea', finish: 'gloss' });
    pack.box([1.6, 0.36, 0.96], 0.14, { at: [0, 0.22, -0.5], color: '#ffffff', finish: 'gloss' });
    for (const [x, color] of [
      [-0.4, '#ff7a9c'],
      [0.05, '#ffd24d'],
      [0.46, '#8fd07a'],
    ] as const) {
      pack.box([0.3, 0.52, 0.18], 0.12, { at: [x, 0.62, -0.5], turn: [0, 0, x * -24], color, finish: 'gloss' });
      pack.box([0.07, 0.24, 0.05], 0.02, { at: [x * 0.95, 0.44, -0.5], color: '#e6c893' });
    }
    pack.ball([0.3, 0.3, 0.04], { at: [0, -0.42, -0.94], color: '#ffffff', finish: 'gloss' }, 10);
  },
  'pack-first-day'(pack) {
    pack.box([1.96, 1.72, 0.84], 0.2, { at: [0, -1.24, -0.48], color: '#e4574c' });
    pack.box([2.04, 0.98, 0.92], 0.2, { at: [0, -0.38, -0.5], color: '#f2745f' });
    for (const x of [-0.55, 0.55]) {
      pack.box([0.2, 0.62, 0.06], 0.03, { at: [x, -0.66, -0.98], color: '#fff3df' });
      pack.box([0.3, 0.22, 0.08], 0.04, { at: [x, -0.78, -1.02], color: '#f0c66f', finish: 'metal' });
    }
    pack.ball([0.19, 0.19, 0.04], { at: [0, 0.12, -0.98], color: '#ffd24d', finish: 'gloss' }, 10);
  },
};

const BRASS = '#dba24a';
const EMBER: Placed = { color: '#ffd37a', finish: 'ember', shade: 0 };
/**
 * Hangs from its handle at the origin; one unit is a tenth of the figure. The light inside is the same Wick in every lantern.
 * The handle ends `wide` beside the middle at the height `low`: inside the body, or it would float above it.
 */
function framed(lamp: HatStand, frame: Placed, cage: () => void, { wide = 0.42, low = -0.72 } = {}): void {
  lamp.tube(
    curve(
      [
        [-wide, low, 0],
        [-wide * 0.86, low * 0.28, 0],
        [0, 0.03, 0],
        [wide * 0.86, low * 0.28, 0],
        [wide, low, 0],
      ],
      5,
    ),
    0.045,
    frame,
    7,
  );
  cage();
}
const ringOf = (radius: number, y: number): V3[] => circle([0, y, 0], radius, 'flat');
/** The same light behind glass that nobody can look through: its shape stands out of the front. */
const glimmer = (lamp: HatStand, y: number, z: number, size: number): void =>
  lamp.lathe(
    soften([
      [0, 0],
      [0.2 * size, 0.03 * size],
      [0.29 * size, 0.22 * size],
      [0.16 * size, 0.52 * size],
      [0, 0.84 * size],
    ]),
    { ...EMBER, at: [0, y, z], scale: [1, 1, 0.6] },
    18,
  );
const flame = (lamp: HatStand, y: number, size = 1): void => {
  lamp.lathe(
    soften([
      [0, 0],
      [0.2 * size, 0.03],
      [0.27 * size, 0.2 * size],
      [0.15 * size, 0.46 * size],
      [0, 0.72 * size],
    ]),
    { ...EMBER, at: [0, y, 0] },
    14,
  );
};
const posts = (lamp: HatStand, frame: Placed, r: number, low: number, high: number, count = 4): void => {
  for (let i = 0; i < count; i++) {
    const a = ((i + 0.5) / count) * Math.PI * 2;
    lamp.tube(
      [
        [Math.sin(a) * r, low, Math.cos(a) * r],
        [Math.sin(a) * r, high, Math.cos(a) * r],
      ],
      0.036,
      frame,
      6,
    );
  }
};
const base = (lamp: HatStand, frame: Placed, r: number, y: number, tall = 0.2): void =>
  lamp.lathe(
    soften(
      [
        [0, y],
        [r, y],
        [r * 1.06, y + tall * 0.5],
        [r * 0.94, y + tall],
        [0, y + tall],
      ],
      1,
    ),
    frame,
    24,
  );

export const LANTERNS: Record<string, (lamp: HatStand) => void> = {
  'lantern-classic'(lamp) {
    const frame: Placed = { color: BRASS, finish: 'metal' };
    framed(lamp, frame, () => {
      base(lamp, frame, 0.55, -1.95);
      lamp.lathe(
        soften([
          [0.5, -0.92],
          [0.58, -0.88],
          [0.3, -0.6],
          [0, -0.52],
        ]),
        frame,
        24,
      );
      posts(lamp, frame, 0.45, -1.8, -0.9);
      flame(lamp, -1.72, 1.1);
    });
  },
  'lantern-jar'(lamp) {
    const glass: Placed = { color: '#d5f2f7', finish: 'gloss', shade: 0 };
    framed(lamp, { color: '#9aa6bd', finish: 'metal' }, () => {
      base(lamp, { color: '#bfe6ef', finish: 'gloss' }, 0.52, -1.98, 0.3);
      posts(lamp, glass, 0.5, -1.74, -0.98, 10);
      for (const [y, r] of [
        [-1.0, 0.5],
        [-0.92, 0.44],
      ] as const)
        lamp.tube(ringOf(r, y), 0.045, glass, 7);
      base(lamp, { color: '#9aa6bd', finish: 'metal' }, 0.5, -0.92, 0.18);
      // grass for them to sit in, and five of them with their little wings
      lamp.ball([0.42, 0.12, 0.42], { at: [0, -1.68, 0], color: '#7fc06a', finish: 'cloth' }, 10);
      for (const [x, y, z] of [
        [0.12, -1.42, 0.24],
        [-0.2, -1.18, 0.16],
        [0.2, -1.1, -0.06],
        [-0.12, -1.5, -0.16],
        [-0.3, -1.46, 0.1],
      ] as const) {
        lamp.ball(0.11, { ...EMBER, at: [x, y, z] }, 8);
        lamp.ball(0.066, { at: [x + 0.08, y + 0.09, z + 0.02], color: '#4a3a3a', finish: 'gloss' }, 6);
      }
    });
  },
  'lantern-seashell'(lamp) {
    // a snail shell from the sea: one long tube, rolled up, with the light in its mouth
    const [turns, steps] = [2.35, 58];
    const place = (t: number): V3 => {
      const [a, r] = [t * turns * Math.PI * 2 - 1.05, 0.03 + 0.42 * t ** 1.35];
      return [Math.cos(a) * r - 0.05, -1.42 + Math.sin(a) * r, 0.14 * (1 - t)];
    };
    framed(
      lamp,
      { color: '#e9a78f', finish: 'gloss' },
      () => {
        lamp.tube(
          Array.from({ length: steps }, (_, i) => place(i / (steps - 1))),
          (t) => 0.035 + 0.2 * t ** 1.3,
          {
            color: ([x, y]) =>
              blend(
                '#ffe9dc',
                '#f2957c',
                Math.sin(Math.atan2(y / 0.128 + 1.42, x / 0.128 + 0.05) * 11) > 0.1 ? 0.95 : 0,
              ),
            finish: 'gloss',
            shade: 0.16,
          },
          14,
        );
        const mouth = place(1);
        const lean = turns * 360 - 60;
        lamp.ball(
          [0.25, 0.09, 0.25],
          { at: mouth, turn: [0, 0, lean], color: '#ffe9dc', finish: 'gloss', shade: 0 },
          12,
        );
        lamp.ball([0.18, 0.16, 0.18], { ...EMBER, at: mouth, turn: [0, 0, lean] }, 12);
      },
      { wide: 0.3, low: -1.16 },
    );
  },
  'lantern-toast'(lamp) {
    framed(
      lamp,
      { color: '#c7d0de', finish: 'metal' },
      () => {
        lamp.box([1.05, 0.72, 0.66], 0.16, { at: [0, -1.95, 0], color: '#e4574c', finish: 'gloss' });
        for (const z of [-0.14, 0.14]) lamp.box([0.62, 0.5, 0.12], 0.06, { ...EMBER, at: [0, -1.4, z] });
        lamp.ball(0.09, { at: [0.58, -1.6, 0], color: '#fff3df', finish: 'gloss' }, 8);
      },
      { low: -1.32 },
    );
  },
  'lantern-star'(lamp) {
    framed(
      lamp,
      { color: BRASS, finish: 'metal' },
      () => {
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          lamp.lathe(
            [
              [0.3, 0],
              [0, 0.72],
            ],
            {
              at: [Math.sin(a) * 0.2, -1.34 + Math.cos(a) * 0.2, 0],
              turn: [0, 0, (-a * 180) / Math.PI],
              scale: [1, 1, 0.62],
              color: '#ffcf4d',
              finish: 'gloss',
            },
            4,
          );
        }
        lamp.ball([0.3, 0.3, 0.3], { ...EMBER, at: [0, -1.34, 0] }, 10);
      },
      { low: -1.14 },
    );
  },
  'lantern-quilt'(lamp) {
    framed(
      lamp,
      { color: '#8a5236' },
      () => {
        const patches = ['#ff8fa3', '#ffd166', '#7cc7ff', '#8fd07a', '#c4a0ff'];
        const shape = soften([
          [0, -1.95],
          [0.5, -1.93],
          [0.62, -1.4],
          [0.48, -0.86],
          [0, -0.8],
        ]);
        const seams = [-1.72, -1.4, -1.08];
        lamp.lathe(
          shape.flatMap(([r, y], i): [number, number][] => {
            const next = shape[i + 1];
            return next ? [0, 1, 2].map((k) => [r + ((next[0] - r) * k) / 3, y + ((next[1] - y) * k) / 3]) : [[r, y]];
          }),
          {
            color: ([x, y, z]) => {
              const gore = Math.floor((Math.atan2(x, z) / Math.PI) * 4 + 8.001) % 8;
              const row = seams.filter((seam) => y / 0.128 > seam).length;
              return patches[(gore * 3 + row) % 5]!;
            },
            finish: 'cloth',
          },
          32,
        );
        // the thread between the patches
        const thread: Placed = { color: '#fff6e8', finish: 'cloth', shade: 0 };
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          lamp.tube(
            shape.map(([r, y]): V3 => [Math.sin(a) * r, y, Math.cos(a) * r]),
            0.026,
            thread,
            5,
          );
        }
        for (const [y, r] of [
          [-1.72, 0.555],
          [-1.4, 0.598],
          [-1.08, 0.545],
        ] as const)
          lamp.tube(ringOf(r, y), 0.026, thread, 5);
        lamp.ball(0.16, { ...EMBER, at: [0, -0.74, 0] }, 9);
        lamp.ball(0.16, { ...EMBER, at: [0, -2, 0] }, 9);
      },
      { low: -1 },
    );
  },
  'lantern-dewdrop'(lamp) {
    framed(
      lamp,
      { color: '#8fcf6b' },
      () => {
        lamp.lathe(
          soften([
            [0, -1.98],
            [0.44, -1.8],
            [0.5, -1.4],
            [0.24, -0.94],
            [0, -0.66],
          ]),
          { color: ([, y]) => blend('#9ad8f2', '#dcf5fc', clamp(y / 0.128 + 2, 0, 1)), finish: 'gloss', shade: 0 },
          32,
        );
        glimmer(lamp, -1.79, 0.43, 0.66);
        // the light of the morning on it, and the leaf from which it hangs
        lamp.ball([0.07, 0.14, 0.05], { at: [-0.3, -1.34, 0.32], turn: [0, -40, -14], color: '#ffffff', shade: 0 }, 9);
        for (const s of [-1, 1])
          lamp.ball([0.3, 0.06, 0.17], { at: [s * 0.25, -0.68, 0], turn: [0, 0, s * 24], color: '#8fcf6b' }, 9);
      },
      { wide: 0.3, low: -1.16 },
    );
  },
  'lantern-lighthouse'(lamp) {
    const red: Placed = { color: '#e4574c', finish: 'gloss' };
    framed(
      lamp,
      { color: '#8a5236' },
      () => {
        // a rubber boot that shows ships the way: leg, foot and sole
        lamp.lathe(
          soften([
            [0, -1.98],
            [0.36, -1.98],
            [0.36, -1.6],
            [0.34, -1.16],
            [0.42, -1.14],
            [0.42, -1.04],
            [0, -1.04],
          ]),
          {
            color: ([, y]) =>
              blend('#ffffff', '#e4574c', y / 0.128 < -1.62 || Math.abs(y / 0.128 + 1.32) < 0.1 ? 1 : 0),
            finish: 'gloss',
          },
          22,
        );
        lamp.ball([0.35, 0.3, 0.5], { ...red, at: [0.36, -1.78, 0.12], turn: [0, 72, 0] }, 14);
        lamp.ball([0.4, 0.09, 0.74], { color: '#4a3f5c', at: [0.2, -2.0, 0.07], turn: [0, 72, 0] }, 14);
        flame(lamp, -1.08, 0.6);
        lamp.lathe(
          soften([
            [0.38, -0.74],
            [0.42, -0.7],
            [0, -0.42],
          ]),
          red,
          20,
        );
        posts(lamp, { color: '#fff3df' }, 0.31, -1.08, -0.7);
      },
      { wide: 0.34 },
    );
  },
  'lantern-jam'(lamp) {
    framed(lamp, { color: '#c7d0de', finish: 'metal' }, () => {
      lamp.lathe(
        soften([
          [0, -1.95],
          [0.48, -1.95],
          [0.54, -1.7],
          [0.52, -1.1],
          [0.4, -0.94],
          [0, -0.92],
        ]),
        { color: '#e4475c', finish: 'gloss' },
        22,
      );
      base(lamp, { color: '#fff3df', finish: 'cloth' }, 0.5, -0.96, 0.24);
      glimmer(lamp, -1.78, 0.5, 0.84);
      // a strawberry on the lid tells what is in it
      lamp.lathe(
        soften([
          [0, -0.78],
          [0.2, -0.76],
          [0.17, -0.6],
          [0, -0.4],
        ]),
        { color: '#f0384f', finish: 'gloss', at: [0, 0, 0.02] },
        14,
      );
    });
  },
  'lantern-carousel'(lamp) {
    framed(lamp, { color: BRASS, finish: 'metal' }, () => {
      base(lamp, { color: '#ff8fa3', finish: 'gloss' }, 0.62, -1.98, 0.18);
      lamp.lathe(
        soften([
          [0.62, -1.0],
          [0.72, -0.96],
          [0.3, -0.7],
          [0, -0.52],
        ]),
        {
          color: ([x, , z]) => blend('#fff6e8', '#e4574c', Math.sin(Math.atan2(x, z) * 6) > 0 ? 1 : 0),
          finish: 'gloss',
        },
        36,
      );
      posts(lamp, { color: BRASS, finish: 'metal' }, 0.46, -1.8, -0.96, 3);
      flame(lamp, -1.78, 0.8);
      for (let i = 0; i < 3; i++) {
        const [a, up] = [i * 2.094, i === 1 ? -1.34 : -1.44];
        // a horse in its own directions: forwards along the way around
        const horse = (forwards: number, y: number, size: V3, lean: number, color: string): void =>
          lamp.ball(
            size,
            {
              at: [Math.sin(a) * 0.56 + Math.cos(a) * forwards, up + y, Math.cos(a) * 0.56 - Math.sin(a) * forwards],
              turn: [0, (a * 180) / Math.PI, lean],
              color,
              finish: 'gloss',
              shade: 0.1,
            },
            7,
          );
        horse(0, 0, [0.24, 0.14, 0.11], 0, '#ffffff');
        horse(-0.2, 0.17, [0.085, 0.19, 0.08], 28, '#ffffff');
        horse(-0.34, 0.29, [0.16, 0.085, 0.08], 26, '#ffffff');
        horse(-0.15, 0.27, [0.045, 0.15, 0.05], 30, '#ffb13d');
        horse(0.03, 0.09, [0.11, 0.08, 0.125], 0, ['#5aa9ff', '#5ad1a0', '#c4a0ff'][i]!);
        horse(0.25, 0.0, [0.05, 0.15, 0.05], 24, '#ffb13d');
        for (const x of [-0.14, 0.14]) horse(x, -0.19, [0.05, 0.15, 0.055], x * 180, '#ffffff');
      }
    });
  },
  'lantern-radio'(lamp) {
    framed(
      lamp,
      { color: '#6b4030' },
      () => {
        lamp.box([1.1, 0.84, 0.44], 0.14, { at: [0, -1.92, 0], color: '#c98a55', finish: 'gloss' });
        lamp.ball([0.27, 0.27, 0.06], { ...EMBER, at: [-0.22, -1.5, 0.23] }, 12);
        for (const y of [-1.36, -1.6])
          lamp.ball([0.1, 0.1, 0.06], { at: [0.32, y, 0.24], color: '#fff3df', finish: 'gloss' }, 8);
        lamp.tube(
          [
            [0.44, -1.1, 0],
            [0.62, -0.6, 0],
          ],
          0.026,
          { color: '#c7d0de', finish: 'metal' },
        );
      },
      { low: -1.16 },
    );
  },
  'lantern-snowglobe'(lamp) {
    framed(
      lamp,
      { color: '#c7d0de', finish: 'metal' },
      () => {
        base(lamp, { color: '#8a5236', finish: 'gloss' }, 0.5, -1.98, 0.26);
        lamp.ball(
          0.52,
          {
            at: [0, -1.34, 0],
            color: ([, y]) => blend('#9fd4f5', '#e4f4fd', clamp((y / 0.128 + 1.7) * 1.4, 0, 1)),
            finish: 'gloss',
            shade: 0,
          },
          24,
        );
        // snow in the lower part, two fir trees in it, and flakes that have not settled yet
        lamp.lathe(
          Array.from({ length: 9 }, (_, i): [number, number] => {
            const y = -0.48 + (i / 8) * 0.27;
            return [Math.sqrt(0.53 ** 2 - y ** 2), y - 1.34];
          }),
          { color: '#ffffff', finish: 'cloth', shade: 0.06 },
          26,
        );
        for (const [x, y, size] of [
          [-0.1, -1.6, 1],
          [0.2, -1.58, 0.72],
        ] as const)
          for (const [low, r] of [
            [0, 0.17],
            [0.16, 0.12],
          ] as const)
            lamp.lathe(
              [
                [r * size, 0],
                [0, 0.26 * size],
              ],
              { at: [x, y + low * size, 0.42], color: '#3f9a6a', shade: 0.2 },
              12,
            );
        for (const [x, y, z] of [
          [-0.34, -1.24, 0.38],
          [-0.18, -1.0, 0.38],
          [0.06, -0.92, 0.34],
          [0.38, -1.36, 0.38],
          [-0.4, -1.44, 0.34],
        ] as const)
          lamp.ball(0.04, { at: [x, y, z], color: '#ffffff', shade: 0 }, 5);
        lamp.ball(0.15, { ...EMBER, at: [0.24, -1.12, 0.38] }, 12);
      },
      { low: -1.1 },
    );
  },
  'lantern-moon'(lamp) {
    lamp.tube(
      [
        [0, 0, 0],
        [0, -0.7, 0],
      ],
      0.03,
      { color: BRASS, finish: 'metal' },
    );
    const crescent = Array.from({ length: 31 }, (_, i): V3 => {
      const a = 0.72 + (i / 30) * (Math.PI * 2 - 1.44);
      return [0.12 + Math.cos(a) * 0.48, -1.3 + Math.sin(a) * 0.54, 0];
    });
    lamp.tube(crescent, (t) => 0.012 + 0.21 * Math.sin(Math.PI * t) ** 0.8, { ...EMBER }, 14);
    // it sleeps while it is on loan
    for (const [x, y, wide, bend] of [
      [-0.26, -1.2, 0.09, 0.05],
      [-0.17, -1.42, 0.06, 0.035],
    ] as const)
      lamp.tube(
        Array.from({ length: 7 }, (_, i): V3 => {
          const t = i / 3 - 1;
          return [x + t * wide, y + t * t * bend, 0.215 - Math.abs(t) * 0.035];
        }),
        0.022,
        { color: '#8a5236', shade: 0 },
        6,
      );
    lamp.ball([0.06, 0.045, 0.03], { at: [-0.36, -1.33, 0.19], color: '#ff9f7a', shade: 0 }, 7);
  },
  'lantern-paper'(lamp) {
    framed(
      lamp,
      { color: '#6b4030' },
      () => {
        lamp.lathe(
          Array.from({ length: 15 }, (_, i): [number, number] => [
            (0.3 + 0.3 * Math.sin((i / 14) * Math.PI)) * (i % 2 ? 0.93 : 1),
            -1.94 + i * 0.078,
          ]),
          { ...EMBER, color: '#ffdca0' },
          24,
        );
        base(lamp, { color: '#e4574c' }, 0.32, -2.0, 0.12);
        base(lamp, { color: '#e4574c' }, 0.32, -0.88, 0.12);
      },
      { wide: 0.27, low: -0.86 },
    );
  },
  'lantern-golden'(lamp) {
    const gold: Placed = { color: '#ffcf4d', finish: 'metal' };
    framed(lamp, gold, () => {
      base(lamp, gold, 0.6, -1.98, 0.22);
      lamp.lathe(
        soften([
          [0.52, -0.94],
          [0.64, -0.88],
          [0.4, -0.66],
          [0.16, -0.58],
          [0, -0.36],
        ]),
        gold,
        28,
      );
      posts(lamp, gold, 0.48, -1.8, -0.9, 6);
      flame(lamp, -1.76, 1.15);
      for (let i = 0; i < 6; i++)
        lamp.ball(
          0.075,
          {
            at: [Math.sin((i * Math.PI) / 3) * 0.62, -0.88, Math.cos((i * Math.PI) / 3) * 0.62],
            color: '#e4574c',
            finish: 'gloss',
          },
          7,
        );
    });
  },
};

/** The ribbon is tied around the handle of the lantern, its ends flutter. A rainbow shows all of its colours, one below the other. */
export function addRibbon(lamp: HatStand, colours: readonly string[]): void {
  const [light, main] = [colours[0] ?? '#eef4ff', colours[1] ?? '#9fb7d9'];
  const cloth: Placed = {
    color:
      colours.length > 2
        ? ([, y]) => colours[clamp(Math.floor((-y / 0.128) * 4.4), 0, 99) % colours.length]!
        : ([x, y]) => blend(main, light, 0.5 + 0.5 * Math.sin((x + y) * 90)),
    finish: 'cloth',
    shade: 0,
  };
  for (const s of [-1, 1]) {
    lamp.ball([0.3, 0.17, 0.09], { ...cloth, at: [s * 0.27, -0.1, 0.07], turn: [0, s * 14, s * 22] }, 9);
    lamp.tube(
      curve(
        [
          [s * 0.05, -0.12, 0.08],
          [s * 0.2, -0.5, 0.13],
          [s * 0.13, -0.86, 0.1],
          [s * 0.3, -1.16, 0.14],
        ],
        4,
      ),
      (t) => 0.065 * (1 - t * 0.35),
      cloth,
      6,
    );
  }
  lamp.ball(0.1, { ...cloth, at: [0, -0.1, 0.12] }, 8);
}

export function addPack(kit: Modeller, b: Build, id: string): void {
  const draw = PACKS[id];
  if (!draw) return;
  strap(kit, b, '#8a5236');
  draw(hatStand(kit, [0, b.arms - 0.065, -0.082], 0.122, J.body));
}
/** In the wheelchair the lantern hangs from a hook on the frame, because both hands are needed for the wheels. */
export function lampStand(kit: Modeller, b: Build): HatStand {
  if (!b.wheels) return hatStand(kit, [b.hand[0], b.hand[1] - 0.012, b.hand[2] + 0.004], 0.128, J.lamp);
  const hook: V3 = [-0.172, b.hip + 0.27, 0.15];
  kit.tube(
    curve(
      [
        [-0.142, b.hip - 0.04, 0.11],
        [-0.166, b.hip + 0.14, 0.125],
        [-0.172, b.hip + 0.27, 0.15],
      ],
      4,
    ),
    0.0095,
    { color: BRASS, finish: 'metal', joint: J.root },
    7,
  );
  return hatStand(kit, hook, 0.112, J.root);
}
