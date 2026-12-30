/** Furniture of the garden: Nana's stall, the dressing screen, the frame of the photo spot, and what grows in the pots. Metres, front = +z. */
import type { V3 } from '../math.ts';
import { mix, seeded } from '../math.ts';
import type { Modeller } from './kit.ts';
import { blend, curve, modeller, soften } from './kit.ts';

const WOOD = '#cf925a';
const WOOD_DARK = '#a86d43';
const CREAM = '#fff3df';
const GOLD = '#ffc94d';
const CANDY = ['#ff7f93', '#ffd166', '#6fc7e8', '#8fd07a', '#b18cf0', '#ff9f5a'];

/** A fat five-pointed star that looks to the front. */
function star(kit: Modeller, [x, y, z]: V3, radius: number, color: string): void {
  for (let i = 0; i < 5; i++)
    kit.lathe(
      [
        [radius * 0.46, 0],
        [0, radius],
      ],
      { at: [x, y, z], turn: [0, 0, i * 72], scale: [1, 1, 0.5], color, finish: 'gloss', shade: 0 },
      6,
    );
}

/** Nana's stall, 1.85 m tall: a counter of planks, a striped awning, a jar full of buttons, and one big button as its sign. */
export function stall(main: string, trim: string): Modeller {
  const kit = modeller();
  for (let i = 0; i < 5; i++)
    kit.box(
      [0.255, 0.56, 0.44],
      0.03,
      { at: [(i - 2) * 0.26, 0, 0.1], color: blend(WOOD, WOOD_DARK, [0.1, 0.55, 0.25, 0.65, 0.2][i]!), shade: 0.4 },
      1,
    );
  kit.box([1.46, 0.07, 0.62], 0.03, { at: [0, 0.56, 0.12], color: '#e2ab72', finish: 'gloss', shade: 0.2 }, 1);
  for (const side of [-1, 1])
    for (const [z, tall] of [
      [0.3, 1.24],
      [-0.26, 1.46],
    ] as const)
      kit.tube(
        [
          [side * 0.67, 0, z],
          [side * 0.67, tall, z],
        ],
        0.034,
        { color: WOOD_DARK },
        8,
      );
  // a sheet of cloth that hangs through a little, with scallops at its front
  const strips = 7;
  const wide = 1.62 / strips;
  for (let i = 0; i < strips; i++) {
    const x = (i - (strips - 1) / 2) * wide;
    const look = { color: i % 2 ? trim : main, finish: 'cloth' as const, shade: 0.12 };
    kit.box([wide * 1.01, 0.05, 0.5], 0.024, { ...look, at: [x, 1.43, -0.1], turn: [15, 0, 0] }, 1);
    kit.box([wide * 1.01, 0.05, 0.44], 0.024, { ...look, at: [x, 1.285, 0.31], turn: [31, 0, 0] }, 1);
    kit.ball([wide * 0.505, 0.115, 0.03], { ...look, at: [x, 1.18, 0.505] }, 4);
  }
  button(kit, [0, 1.62, 0.16], 0.25, GOLD, main);
  jar(kit, [-0.42, 0.63, 0.16]);
  for (const [x, size, color, ribbon] of [
    [0.2, 0.17, '#6fc7e8', CREAM],
    [0.45, 0.23, '#ff9fb0', GOLD],
  ] as const) {
    kit.box([size, size * 0.8, size], 0.03, { at: [x, 0.63, 0.15], color, finish: 'gloss' }, 1);
    // a lathe with four corners is a square lid
    kit.lathe(
      [
        [size * 0.75, 0],
        [size * 0.75, size * 0.16],
        [0, size * 0.17],
      ],
      { at: [x, 0.63 + size * 0.68, 0.15], turn: [0, 45, 0], color: ribbon, finish: 'gloss', shade: 0 },
      4,
    );
    for (const side of [-1, 1])
      kit.ball(
        [size * 0.17, size * 0.1, size * 0.09],
        { at: [x + side * size * 0.14, 0.63 + size * 0.86, 0.15], turn: [0, 0, side * 24], color: ribbon },
        4,
      );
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
    19,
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
      3,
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
        [0.12, 0],
        [0.14, 0.09],
        [0.13, 0.24],
        [0.09, 0.28],
      ],
      1,
    ),
    { at, color: '#cfe9f2', finish: 'gloss', shade: 0.2 },
    12,
  );
  kit.lathe(
    [
      [0, 0.27],
      [0.11, 0.27],
      [0.115, 0.33],
      [0, 0.34],
    ],
    { at, color: '#e4574c', finish: 'gloss' },
    12,
  );
  for (let i = 0; i < 9; i++) {
    const angle = -80 + (i % 5) * 38 + dice() * 10;
    const y = 0.065 + Math.floor(i / 5) * 0.09 + dice() * 0.03;
    const a = (angle * Math.PI) / 180;
    kit.ball(
      [0.042, 0.042, 0.016],
      {
        at: [at[0] + Math.sin(a) * 0.137, at[1] + y, at[2] + Math.cos(a) * 0.137],
        turn: [0, angle, 0],
        color: CANDY[i % CANDY.length]!,
        finish: 'gloss',
        shade: 0,
      },
      3,
    );
  }
}

/** Three panels to change clothes behind, 1.25 m tall. The coat stand of the wardrobe stands in front of it. */
export function dressingScreen(main: string): Modeller {
  const kit = modeller();
  const cloth = [blend(main, CREAM, 0.62), blend('#b9a3f0', CREAM, 0.42), blend(main, CREAM, 0.62)];
  for (let i = 0; i < 3; i++) {
    const yaw = i % 2 ? -20 : 20;
    const a = (yaw * Math.PI) / 180;
    const x = (i - 1) * 0.47;
    const put = (aside: number, y: number, front: number): V3 => [
      x + aside * Math.cos(a) + front * Math.sin(a),
      y,
      -aside * Math.sin(a) + front * Math.cos(a),
    ];
    const turn: V3 = [0, yaw, 0];
    kit.box([0.5, 1.08, 0.05], 0.022, { at: put(0, 0.05, 0), turn, color: WOOD, finish: 'gloss', shade: 0.3 }, 1);
    kit.lathe(
      [
        [0, -0.024],
        [0.25, -0.024],
        [0.25, 0.024],
        [0, 0.024],
      ],
      { at: put(0, 1.12, 0), turn: [90, yaw, 0], scale: [1, 1, 0.62], color: WOOD, finish: 'gloss', shade: 0 },
      18,
    );
    kit.box([0.39, 0.93, 0.062], 0.02, { at: put(0, 0.13, 0), turn, color: cloth[i]!, finish: 'cloth', shade: 0.1 }, 1);
    kit.lathe(
      [
        [0, -0.03],
        [0.195, -0.03],
        [0.195, 0.03],
        [0, 0.03],
      ],
      { at: put(0, 1.055, 0), turn: [90, yaw, 0], scale: [1, 1, 0.68], color: cloth[i]!, finish: 'cloth', shade: 0 },
      16,
    );
    for (let dot = 0; dot < 8; dot++)
      kit.ball(
        [0.026, 0.026, 0.008],
        {
          at: put(dot % 2 ? 0.09 : -0.09, 0.24 + dot * 0.115, 0.032),
          turn,
          color: dot % 3 ? '#ffffff' : GOLD,
          finish: 'cloth',
          shade: 0,
        },
        4,
      );
    for (const side of [-1, 1]) kit.ball(0.034, { at: put(side * 0.2, 0.03, 0), color: WOOD_DARK, finish: 'gloss' }, 6);
  }
  return kit;
}

/** A picture frame to stand behind, wide enough for three friends, with paper flags and a camera on top. 1.45 m tall. */
export function photoSpot(main: string): Modeller {
  const kit = modeller();
  const [half, low, high] = [0.7, 0.24, 1.05];
  for (const side of [-1, 1])
    kit.box([0.14, high + 0.15, 0.1], 0.04, { at: [side * half, 0, 0], color: WOOD, finish: 'gloss', shade: 0.35 }, 2);
  for (const y of [low - 0.14, high])
    kit.box(
      [half * 2 + 0.24, 0.14, 0.12],
      0.045,
      { at: [0, y, 0], color: y === high ? main : WOOD_DARK, finish: 'gloss', shade: 0.25 },
      2,
    );
  for (const side of [-1, 1]) for (const y of [low - 0.07, high + 0.07]) star(kit, [side * half, y, 0.07], 0.07, GOLD);
  const flags = 7;
  for (let i = 0; i < flags; i++) {
    const t = (i + 0.5) / flags;
    kit.lathe(
      [
        [0.085, 0],
        [0, 0.155],
      ],
      {
        at: [mix(-half + 0.08, half - 0.08, t), high - 0.005 - Math.sin(t * Math.PI) * 0.06, 0.08],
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
  const y = high + 0.13;
  kit.box([0.42, 0.26, 0.18], 0.05, { at: [0, y, 0.01], color: '#4b4468', finish: 'gloss', shade: 0.2 }, 2);
  kit.box([0.16, 0.07, 0.12], 0.025, { at: [0, y + 0.25, 0.01], color: '#6a6192', finish: 'gloss' }, 1);
  kit.ball([0.04, 0.03, 0.04], { at: [-0.14, y + 0.27, 0.01], color: '#ff6b6b', finish: 'gloss' }, 5);
  kit.lathe(
    [
      [0, 0],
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

/** A heap of earth with a hollow in the middle: something belongs in here. y = 0 at the earth of the pot. */
export function seedBed(): Modeller {
  return modeller().lathe(
    soften(
      [
        [0, -0.05],
        [0.13, -0.05],
        [0.1, 0.012],
        [0.062, 0.03],
        [0.036, 0.012],
        [0, -0.006],
      ],
      1,
    ),
    {
      at: [0, 0, 0],
      scale: [1, 1, 0.92],
      color: ([x, , z]) => blend('#4d3126', '#8a5f49', Math.hypot(x, z) / 0.06),
      finish: 'cloth',
      shade: 0,
    },
    14,
  );
}

const LEAF = '#8bcf62';
const LEAF_DARK = '#5fae52';
function leaf(kit: Modeller, at: V3, long: number, yaw: number, lift: number): void {
  const a = (yaw * Math.PI) / 180;
  const reach = Math.cos((lift * Math.PI) / 180) * long * 0.92;
  kit.ball(
    [long, long * 0.13, long * 0.46],
    {
      at: [
        at[0] + Math.cos(a) * reach,
        at[1] + Math.sin((lift * Math.PI) / 180) * long * 0.92,
        at[2] - Math.sin(a) * reach,
      ],
      turn: [0, yaw, lift],
      color: (_, normal) => blend(LEAF_DARK, LEAF, 0.35 + 0.65 * Math.max(0, normal[1])),
      finish: 'cloth',
      shade: 0,
    },
    9,
  );
}
/** What looks out of the earth of a dream pot, y = 0 at the earth. It never tells who is asleep in it. */
export function seedling(bud: boolean): Modeller {
  const kit = modeller();
  const tall = bud ? 0.36 : 0.2;
  const stem = curve(
    [
      [0, -0.03, 0],
      [0.012, tall * 0.35, 0.004],
      [-0.012, tall * 0.7, 0],
      [0, tall, 0.008],
    ],
    4,
  );
  kit.tube(stem, (t) => mix(0.026, 0.018, t), { color: LEAF_DARK, finish: 'cloth', shade: 0.1 }, 8);
  if (!bud) {
    leaf(kit, [0, tall - 0.01, 0.008], 0.105, 8, 28);
    leaf(kit, [0, tall - 0.01, 0.008], 0.095, 176, 34);
    return kit;
  }
  leaf(kit, [0.008, 0.09, 0], 0.11, -14, 22);
  leaf(kit, [-0.008, 0.13, 0], 0.11, 190, 26);
  leaf(kit, [0, 0.2, 0.004], 0.075, 60, 34);
  // closed petals, in the pink of the flower that comes later
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    kit.ball(
      [0.046, 0.082, 0.034],
      {
        at: [Math.sin(a) * 0.026, tall + 0.062, 0.008 + Math.cos(a) * 0.026],
        turn: [0, (a * 180) / Math.PI, 0],
        color: ([, y]) => blend('#ff9dc0', '#ffd0e0', (y - tall) / 0.14),
        finish: 'cloth',
        shade: 0,
      },
      8,
    );
  }
  kit.ball([0.05, 0.03, 0.05], { at: [0, tall + 0.002, 0.008], color: LEAF_DARK, finish: 'cloth', shade: 0 }, 7);
  return kit;
}
/** The dream itself: a little star over the plant. */
export function dreamStar(): Modeller {
  const kit = modeller();
  star(kit, [0, 0, 0], 0.075, '#ffd766');
  return kit;
}

/** Three mushrooms that stand close together. Their caps shine in the evening: they are a file of their own (`glow`). */
export function mushrooms(): Modeller {
  const kit = modeller();
  for (const [x, z, size, color, dots] of [
    [0, 0, 1, '#ffb866', 6],
    [0.13, 0.07, 0.62, '#ff9f8a', 4],
    [-0.1, 0.09, 0.46, '#ffd27a', 3],
  ] as const) {
    kit.lathe(
      [
        [0.05, -0.02],
        [0.038, 0.07],
        [0.032, 0.17],
      ],
      { at: [x, 0, z], scale: size, color: CREAM, shade: 0.3 },
      9,
    );
    kit.lathe(
      soften(
        [
          [0, 0.135],
          [0.1, 0.13],
          [0.132, 0.165],
          [0.092, 0.23],
          [0, 0.25],
        ],
        1,
      ),
      { at: [x, 0, z], scale: size, color, finish: 'glow' },
      15,
    );
    for (let dot = 0; dot < dots; dot++) {
      const a = (dot / dots) * Math.PI * 2 + size * 3;
      kit.ball(
        [0.022, 0.014, 0.022],
        {
          at: [x + Math.sin(a) * 0.08 * size, 0.222 * size, z + Math.cos(a) * 0.08 * size],
          scale: size,
          color: '#fffaf0',
          shade: 0,
        },
        3,
      );
    }
  }
  return kit;
}

/** A checked quilt for a picnic, 1.2 m wide. Lies on the ground. */
export function blanket(main: string): Modeller {
  const kit = modeller();
  const [columns, rows, cell] = [8, 6, 0.15];
  const [light, middle, strong] = [blend('#ffffff', CREAM, 0.4), blend(main, CREAM, 0.5), blend(main, CREAM, 0.08)];
  for (let i = 0; i < columns; i++)
    for (let k = 0; k < rows; k++)
      // four corners on the potter's wheel are a little pillow
      kit.lathe(
        [
          [cell * 0.71, -0.01],
          [cell * 0.69, 0.018],
          [cell * 0.4, 0.027],
          [0, 0.028],
        ],
        {
          at: [(i - (columns - 1) / 2) * cell, 0, (k - (rows - 1) / 2) * cell],
          turn: [0, 45, 0],
          color: i % 2 && k % 2 ? strong : i % 2 || k % 2 ? middle : light,
          finish: 'cloth',
          shade: 0,
        },
        4,
      );
  for (const side of [-1, 1])
    for (let i = 0; i < 20; i++) {
      const [x, z] = [((i + 0.5) / 20 - 0.5) * columns * cell, (side * rows * cell) / 2];
      kit.tube(
        [
          [x, 0.014, z - side * 0.01],
          [x, 0.008, z + side * 0.05],
        ],
        (t) => 0.012 - t * 0.008,
        { color: CREAM, finish: 'cloth', shade: 0 },
        4,
      );
    }
  return kit;
}

/** Right wing of a butterfly, flat, with its joint in the middle. Turned over it is the left one. */
export function butterflyWing(color: string): Modeller {
  const kit = modeller();
  const [edge, light] = [blend(color, '#5b3b6b', 0.28), blend(color, '#ffffff', 0.62)];
  for (const [at, size, turned] of [
    [[0.082, 0, 0.036], [0.08, 0.007, 0.058], -28],
    [[0.06, 0, -0.046], [0.056, 0.006, 0.046], 30],
  ] as Array<[V3, V3, number]>) {
    const flat = { at, turn: [0, turned, 0] as V3, finish: 'cloth' as const, shade: 0 };
    kit.ball(size, { ...flat, color: edge }, 6);
    kit.ball([size[0] * 0.8, size[1] * 1.3, size[2] * 0.76], { ...flat, color }, 6);
    kit.ball([size[0] * 0.3, size[1] * 1.7, size[2] * 0.34], { ...flat, color: light }, 4);
  }
  return kit;
}
export function butterflyBody(): Modeller {
  const kit = modeller();
  const dark = { color: '#5b3b4f', finish: 'cloth' as const, shade: 0 };
  kit.ball([0.013, 0.013, 0.07], { ...dark, at: [0, 0, 0] }, 5);
  kit.ball([0.019, 0.019, 0.019], { ...dark, at: [0, 0.006, 0.075] }, 5);
  for (const side of [-1, 1])
    kit.tube(
      [
        [side * 0.006, 0.016, 0.085],
        [side * 0.022, 0.04, 0.115],
        [side * 0.036, 0.046, 0.14],
      ],
      0.003,
      dark,
      4,
    );
  return kit;
}
