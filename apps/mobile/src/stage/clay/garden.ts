/** Furniture of the garden: the meadow with its flowers, Nana's stall and the frame of the photo spot. Metres, front = +z. */
import type { RealmTheme } from '@game/core';
import { mixHex } from '../look/moods.ts';
import type { V3 } from '../math.ts';
import { clamp, mix, seeded, smooth } from '../math.ts';
import { bumps } from './ground.ts';
import type { Modeller } from './kit.ts';
import { blend, modeller, soften, toLinear } from './kit.ts';

const WOOD = '#cf925a';
const WOOD_DARK = '#a86d43';
const CREAM = '#fff3df';
const GOLD = '#ffc94d';
const CANDY = ['#ff7f93', '#ffd166', '#6fc7e8', '#8fd07a', '#b18cf0', '#ff9f5a'];

/** Nana's stall, two metres tall: a counter of planks, a puffy striped awning, a jar full of buttons, and one big button as its sign. */
export function stall(main: string, trim: string): Modeller {
  const kit = modeller();
  for (let i = 0; i < 5; i++)
    kit.box(
      [0.295, 0.66, 0.5],
      0.035,
      { at: [(i - 2) * 0.3, 0, 0.12], color: blend(WOOD, WOOD_DARK, [0.1, 0.55, 0.25, 0.65, 0.2][i]!), shade: 0.4 },
      1,
    );
  kit.box([1.68, 0.075, 0.72], 0.035, { at: [0, 0.66, 0.14], color: '#e2ab72', finish: 'gloss', shade: 0.2 }, 2);
  for (const side of [-1, 1])
    for (const [z, tall] of [
      [0.36, 1.42],
      [-0.3, 1.68],
    ] as const)
      kit.tube(
        [
          [side * 0.76, 0, z],
          [side * 0.76, tall, z],
        ],
        0.038,
        { color: WOOD_DARK },
        8,
      );
  const strips = 6;
  const wide = 1.86 / strips;
  for (let i = 0; i < strips; i++) {
    const x = (i - (strips - 1) / 2) * wide;
    const color = i % 2 ? trim : main;
    kit.ball(
      [wide * 0.56, 0.07, 0.56],
      { at: [x, 1.6, 0.06], turn: [21, 0, 0], color, finish: 'cloth', shade: 0.15 },
      8,
    );
    kit.ball([wide * 0.5, 0.13, 0.035], { at: [x, 1.36, 0.585], color, finish: 'cloth', shade: 0.1 }, 6);
  }
  button(kit, [0, 1.9, 0.2], 0.27, GOLD, main);
  jar(kit, [-0.46, 0.735, 0.2]);
  for (const [x, size, color, ribbon] of [
    [0.24, 0.2, '#6fc7e8', CREAM],
    [0.52, 0.27, '#ff9fb0', GOLD],
  ] as const) {
    kit.box([size, size * 0.8, size], 0.03, { at: [x, 0.735, 0.18], color, finish: 'gloss' }, 1);
    kit.ball([size * 0.24, size * 0.16, size * 0.12], { at: [x, 0.735 + size * 0.88, 0.18], color: ribbon }, 5);
  }
  return kit;
}

/** A sewing button as a sign: a disc with a rim and four holes, sewn on with thread. Looks to the front. */
function button(kit: Modeller, at: V3, radius: number, color: string, thread: string): void {
  kit.lathe(
    [
      [0, -0.03],
      [radius * 0.92, -0.03],
      [radius, 0],
      [radius * 0.94, 0.035],
      [radius * 0.8, 0.035],
      [radius * 0.74, 0.012],
      [0, 0.012],
    ],
    { at, turn: [90, 0, 0], color, finish: 'gloss', shade: 0 },
    26,
  );
  const hole = radius * 0.24;
  for (const [x, y] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const)
    kit.ball(
      [radius * 0.12, radius * 0.12, 0.012],
      { at: [at[0] + x * hole, at[1] + y * hole, at[2] + 0.014], color: '#7a4a2c', shade: 0 },
      4,
    );
  for (const side of [-1, 1])
    kit.tube(
      [
        [at[0] - hole, at[1] - hole * side, at[2] + 0.024],
        [at[0] + hole, at[1] + hole * side, at[2] + 0.024],
      ],
      radius * 0.05,
      { color: thread, finish: 'cloth', shade: 0 },
      5,
    );
}

/** The button jar that Nana has had for ever. */
function jar(kit: Modeller, at: V3): void {
  const dice = seeded('jar');
  kit.lathe(
    soften(
      [
        [0, 0],
        [0.13, 0],
        [0.15, 0.1],
        [0.14, 0.26],
        [0.1, 0.31],
      ],
      1,
    ),
    { at, color: '#cfe9f2', finish: 'gloss', shade: 0.2 },
    14,
  );
  kit.lathe(
    [
      [0.12, 0.3],
      [0.125, 0.36],
      [0, 0.37],
    ],
    { at, color: '#e4574c', finish: 'gloss' },
    12,
  );
  for (let i = 0; i < 9; i++) {
    const angle = -80 + (i % 5) * 38 + dice() * 10;
    const y = 0.07 + Math.floor(i / 5) * 0.1 + dice() * 0.03;
    const a = (angle * Math.PI) / 180;
    kit.ball(
      [0.045, 0.045, 0.016],
      {
        at: [at[0] + Math.sin(a) * 0.147, at[1] + y, at[2] + Math.cos(a) * 0.147],
        turn: [0, angle, 0],
        color: CANDY[i % CANDY.length]!,
        finish: 'gloss',
        shade: 0,
      },
      4,
    );
  }
}

/** A picture frame to stand behind, wide enough for three friends, with paper flags and a camera on top. 1.6 m tall. */
export function photoSpot(main: string): Modeller {
  const kit = modeller();
  const [half, low, high] = [0.78, 0.3, 1.22];
  for (const side of [-1, 1])
    kit.box(
      [0.15, high + 0.16, 0.11],
      0.045,
      { at: [side * half, 0, 0], color: WOOD, finish: 'gloss', shade: 0.35 },
      2,
    );
  for (const y of [low - 0.15, high])
    kit.box(
      [half * 2 + 0.26, 0.15, 0.13],
      0.05,
      { at: [0, y, 0], color: y === high ? main : WOOD_DARK, finish: 'gloss', shade: 0.25 },
      2,
    );
  for (const side of [-1, 1])
    for (const y of [low - 0.075, high + 0.075])
      kit.ball([0.055, 0.055, 0.03], { at: [side * half, y, 0.075], color: GOLD, finish: 'gloss', shade: 0 }, 6);
  const flags = 7;
  for (let i = 0; i < flags; i++) {
    const t = (i + 0.5) / flags;
    kit.lathe(
      [
        [0.095, 0],
        [0, 0.17],
      ],
      {
        at: [mix(-half + 0.08, half - 0.08, t), high - 0.005 - Math.sin(t * Math.PI) * 0.07, 0.085],
        turn: [180, 0, 0],
        scale: [1, 1, 0.12],
        color: CANDY[i % CANDY.length]!,
        finish: 'cloth',
        shade: 0,
      },
      4,
    );
  }
  // the camera says what this place is for
  const y = high + 0.15;
  kit.box([0.42, 0.27, 0.18], 0.05, { at: [0, y, 0.01], color: '#4b4468', finish: 'gloss', shade: 0.2 }, 2);
  kit.box([0.16, 0.07, 0.12], 0.025, { at: [0, y + 0.26, 0.01], color: '#6a6192', finish: 'gloss' }, 1);
  kit.ball([0.04, 0.03, 0.04], { at: [-0.14, y + 0.28, 0.01], color: '#ff6b6b', finish: 'gloss' }, 5);
  kit.lathe(
    [
      [0.115, 0],
      [0.115, 0.05],
      [0.085, 0.06],
      [0.08, 0.03],
      [0, 0.03],
    ],
    { at: [0, y + 0.13, 0.09], turn: [90, 0, 0], color: CREAM, finish: 'gloss', shade: 0 },
    18,
  );
  kit.ball([0.07, 0.07, 0.03], { at: [0, y + 0.13, 0.125], color: '#2c2a4e', finish: 'gloss', shade: 0 }, 8);
  return kit.ball([0.018, 0.018, 0.01], { at: [0.025, y + 0.155, 0.152], color: '#ffffff', shade: 0 }, 4);
}

/** The garden inside of the globe: a round lawn that is always a little green, whatever the globe is made of. */
const LAWN = { x: 0, z: -0.75, rx: 3.5, rz: 3.9 };
const GRASS = '#a9cf66';
export const GROUND = { radius: 10, flat: 6 };
/** 0 in the middle of the lawn, 1 at its edge. */
const fromLawn = (x: number, z: number): number => Math.hypot((x - LAWN.x) / LAWN.rx, (z - LAWN.z) / LAWN.rz);
const mixLinear = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

export function meadow(theme: RealmTheme): Modeller {
  const height = bumps(GROUND);
  const [ground, other, road] = [toLinear(theme.ground), toLinear(theme.groundAlt), toLinear(theme.path)];
  const grass = mixHex(GRASS, theme.ground, 0.22);
  const [light, deep] = [toLinear(mixHex(grass, '#fff2b8', 0.28)), toLinear(mixHex(grass, '#4f9a5a', 0.3))];
  const dice = seeded('garden');
  const kit = modeller().land(
    GROUND.radius,
    height,
    {
      finish: 'cloth',
      color: ([x, , z]) => {
        const d = Math.hypot(x, z);
        const patches = smooth(0.1, 0.9, 0.5 + 0.5 * Math.sin(x * 1.3 + Math.sin(z * 1.1) * 1.4) * Math.cos(z * 1.2));
        const outside = mixLinear(ground, other, patches * 0.7);
        const inside = mixLinear(light, deep, 0.25 + 0.5 * patches);
        const edge = fromLawn(x, z) + 0.035 * Math.sin(Math.atan2(x, z) * 9) + 0.02 * Math.sin(Math.atan2(x, z) * 17);
        const color = mixLinear(inside, outside, smooth(0.97, 1.05, edge));
        return mixLinear(color, [color[0] * 0.6, color[1] * 0.6, color[2] * 0.7], smooth(8.4, 10, d));
      },
    },
    64,
    128,
  );
  // stepping stones lead from the pots to the doors
  for (let i = 0; i < 9; i++) {
    const z = 2.35 - i * 0.66;
    const x = 0.34 * Math.sin(z * 1.15 + 0.4);
    kit.lathe(
      soften(
        [
          [0.2, -0.03],
          [0.21, 0.012],
          [0.17, 0.03],
          [0, 0.032],
        ],
        1,
      ),
      {
        at: [x, height(x, z), z],
        turn: [0, dice() * 180, 0],
        scale: [1, 1, 0.8],
        color: mixLinear(road, [1, 1, 1], dice() * 0.12),
        shade: 0.3,
      },
      16,
    );
  }
  hem(kit, theme, height, dice);
  return kit;
}

/** Tufts and flowers all the way round the lawn. */
function hem(kit: Modeller, theme: RealmTheme, height: (x: number, z: number) => number, dice: () => number): void {
  const colors = [theme.accent, '#ffffff', '#ffd166', '#ff9fb8', '#b9a3f0'];
  const count = 64;
  for (let i = 0; i < count; i++) {
    const angle = ((i + dice() * 0.7) / count) * Math.PI * 2;
    const away = 1 + (dice() - 0.35) * 0.12;
    const [x, z] = [LAWN.x + Math.sin(angle) * LAWN.rx * away, LAWN.z + Math.cos(angle) * LAWN.rz * away];
    const y = height(x, z);
    if (i % 3 === 0) flower(kit, [x, y, z], 0.1 + dice() * 0.05, 0.16 + dice() * 0.12, colors[(i / 3) % 5]!, dice);
    else tuft(kit, [x, y, z], 0.12 + dice() * 0.1, theme, dice);
  }
}

function tuft(kit: Modeller, [x, y, z]: V3, tall: number, theme: RealmTheme, dice: () => number): void {
  const color = blend(mixHex('#6fb35a', theme.ground, 0.12), '#b6d977', dice());
  for (let blade = 0; blade < 5; blade++) {
    const lean = (blade - 2) * 0.03 + (dice() - 0.5) * 0.02;
    const depth = (dice() - 0.5) * 0.06;
    kit.tube(
      [
        [x + lean * 0.4, y - 0.01, z + depth * 0.4],
        [x + lean * 0.8, y + tall * 0.6, z + depth * 0.7],
        [x + lean * 2, y + tall * (1 - Math.abs(blade - 2) * 0.12), z + depth],
      ],
      (t) => 0.016 * (1 - t * 0.85),
      { color, finish: 'cloth' },
      4,
    );
  }
}

function flower(kit: Modeller, [x, y, z]: V3, size: number, tall: number, color: string, dice: () => number): void {
  const lean = (dice() - 0.5) * 0.08;
  const head: V3 = [x + lean, y + tall, z + 0.02];
  kit.tube(
    [[x, y - 0.01, z], [x + lean * 0.4, y + tall * 0.6, z], head],
    0.011,
    { color: '#6fae58', finish: 'cloth' },
    5,
  );
  for (let petal = 0; petal < 5; petal++) {
    const a = (petal / 5) * Math.PI * 2 + dice() * 0.2;
    kit.ball(
      [size * 0.36, size * 0.14, size * 0.36],
      {
        at: [head[0] + Math.sin(a) * size * 0.42, head[1], head[2] + Math.cos(a) * size * 0.42],
        turn: [18, (a * 180) / Math.PI, 0],
        color,
        finish: 'cloth',
        shade: 0.1,
      },
      5,
    );
  }
  kit.ball(
    [size * 0.24, size * 0.18, size * 0.24],
    {
      at: [head[0], head[1] + size * 0.06, head[2]],
      color: clamp(size, 0, 1) && color === '#ffd166' ? '#ff9f5a' : '#ffd166',
    },
    5,
  );
}
