/** Things that stand on the big map: a wishing well, the lantern of home, the gate, a heap of snow, the edge and the foot of the globe. */
import type { V3 } from '../math.ts';
import { clamp, mix, mix3, seeded, smooth } from '../math.ts';
import type { Modeller } from './kit.ts';
import { blend, modeller, soften } from './kit.ts';
import { addLantern } from './lantern.ts';

const STONE = '#b9b4c9';
const STONE_DARK = '#8f8aa8';
const WOOD = '#9a6242';
const CREAM = '#fff3df';

function ringOfStones(kit: Modeller, radius: number, rows: number, tall: number, key: string): void {
  const dice = seeded(key);
  for (let row = 0; row < rows; row++) {
    const count = Math.round((radius * 6.2832) / (tall * 1.55));
    for (let i = 0; i < count; i++) {
      const a = ((i + (row % 2) * 0.5) / count) * Math.PI * 2;
      kit.box(
        [tall * 1.5, tall * 0.96, tall * 1.1],
        tall * 0.3,
        {
          at: [Math.sin(a) * radius, row * tall * 0.95, Math.cos(a) * radius],
          turn: [0, (a * 180) / Math.PI, 0],
          color: blend(STONE, STONE_DARK, dice()),
          shade: 0.4,
        },
        2,
      );
    }
  }
}

/** Well of a globe whose own model is not on the phone yet. 3 m tall. The water is of light: finish glow. */
export function wishingWell(accent: string): Modeller {
  const kit = modeller();
  ringOfStones(kit, 0.95, 3, 0.29, 'well');
  kit.lathe(
    soften([
      [0.78, 0.78],
      [0.8, 0.86],
      [1.16, 0.86],
      [1.17, 0.79],
      [1.1, 0.76],
    ]),
    { color: '#d8d2e2', finish: 'gloss' },
    40,
  );
  kit.lathe(
    [
      [0.86, 0.6],
      [0, 0.6],
    ],
    { color: ([x, , z]) => blend('#4fe0d8', '#c9fff4', 0.5 + 0.5 * Math.sin(Math.hypot(x, z) * 22)), finish: 'glow' },
    32,
  );
  for (const side of [-1, 1]) {
    kit.tube(
      [
        [side * 0.98, 0.8, 0],
        [side * 0.98, 2.15, 0],
      ],
      0.075,
      { color: WOOD },
      10,
    );
    kit.ball(0.11, { at: [side * 0.98, 2.17, 0], color: '#ffd166', finish: 'gloss' }, 10);
  }
  kit.tube(
    [
      [-1.0, 1.75, 0],
      [1.0, 1.75, 0],
    ],
    0.055,
    { color: '#7a4a33' },
    10,
  );
  kit.tube(
    [
      [0, 1.75, 0],
      [0, 1.2, 0],
    ],
    0.018,
    { color: CREAM },
    5,
  );
  kit.lathe(
    soften([
      [0.13, 0],
      [0.19, 0.02],
      [0.23, 0.28],
      [0.21, 0.29],
      [0.18, 0.05],
      [0, 0.04],
    ]),
    { at: [0, 0.94, 0], color: '#c98a55', finish: 'gloss' },
    18,
  );
  // a round hat with scallops
  kit.lathe(
    soften([
      [1.32, 1.94],
      [1.36, 2.0],
      [0.8, 2.5],
      [0.24, 2.84],
      [0, 2.9],
    ]),
    {
      color: ([x, y, z]) => blend(accent, CREAM, Math.sin(Math.atan2(x, z) * 8) > 0 && y < 2.82 ? 0.85 : 0),
      finish: 'gloss',
      shade: 0.12,
    },
    48,
  );
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * Math.PI * 2;
    kit.ball(
      [0.26, 0.17, 0.05],
      {
        at: [Math.sin(a) * 1.31, 1.92, Math.cos(a) * 1.31],
        turn: [0, (a * 180) / Math.PI, 0],
        color: i % 2 ? accent : CREAM,
        finish: 'gloss',
      },
      8,
    );
  }
  return kit.ball(0.11, { at: [0, 2.94, 0], color: '#ffd166', finish: 'gloss' }, 12);
}

export const GATE = { half: 2.5, tall: 4.2, lamps: 5 };
/** Point of the arch, t = 0 left foot to 1 right foot. */
const arch = (t: number): V3 => {
  const a = Math.PI * (1 - t);
  const high = GATE.tall - 2.1;
  if (t < 0.18) return [-GATE.half, (t / 0.18) * high, 0];
  if (t > 0.82) return [GATE.half, ((1 - t) / 0.18) * high, 0];
  const u = Math.PI * (1 - (t - 0.18) / 0.64);
  return [Math.cos(u) * GATE.half, high + Math.sin(u) * 2.1, 0 * a];
};
/** Lantern gate: an arch with paper lanterns, which are files of their own because they light up one by one. */
export function lanternGate(accent: string): Modeller {
  const kit = modeller();
  const line = Array.from({ length: 41 }, (_, i) => arch(i / 40));
  kit.tube(
    line,
    0.17,
    { color: ([x, y]) => blend(WOOD, '#c98a55', 0.5 + 0.5 * Math.sin(x * 7 + y * 9)), finish: 'gloss' },
    14,
  );
  // a scarf of cloth winds around the wood
  const scarf = Array.from({ length: 220 }, (_, i): V3 => {
    const t = i / 219;
    const [x, y] = arch(t);
    const a = t * Math.PI * 2 * 17;
    const out: V3 = t < 0.18 || t > 0.82 ? [1, 0, 0] : [x / GATE.half, (y - (GATE.tall - 2.1)) / 2.1, 0];
    return [x + out[0] * Math.cos(a) * 0.19, y + out[1] * Math.cos(a) * 0.19, Math.sin(a) * 0.19];
  });
  kit.tube(scarf, 0.045, { color: accent, finish: 'cloth', shade: 0 }, 6);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      kit.ball(
        [0.26, 0.2, 0.22],
        {
          at: [side * GATE.half + Math.sin(a) * 0.32, 0.12, Math.cos(a) * 0.32],
          turn: [0, i * 50, 0],
          color: i % 2 ? STONE : STONE_DARK,
        },
        9,
      );
    }
  }
  for (let i = 0; i < GATE.lamps; i++) {
    const [x, y] = lampSpot(i);
    kit.tube(
      [
        [x, y + 0.62, 0],
        [x, y + 0.3, 0],
      ],
      0.02,
      { color: '#4a3548' },
      5,
    );
    for (const [at, wide] of [
      [0.3, 0.16],
      [-0.3, 0.16],
    ] as const)
      kit.lathe(
        [
          [wide, -0.03],
          [wide, 0.03],
          [0, 0.035],
        ],
        { at: [x, y + at, 0], color: '#5d4038' },
        14,
      );
  }
  return kit;
}
/** Middle of lantern number i. */
export function lampSpot(i: number): V3 {
  const [x, y] = arch(mix(0.27, 0.73, i / (GATE.lamps - 1)));
  return [x, y - 0.78, 0];
}
/** One paper lantern, 0.6 m tall. */
export const paperLantern = (color: string): Modeller =>
  modeller().lathe(
    soften([
      [0.13, -0.3],
      [0.3, -0.2],
      [0.36, 0],
      [0.3, 0.2],
      [0.13, 0.3],
    ]),
    {
      finish: 'glow',
      color: (at) =>
        blend(color, '#fff4cf', 0.35 + 0.35 * Math.cos(at[1] * 42) * 0.6 + 0.25 * smooth(0.3, 0, Math.abs(at[1]))),
    },
    24,
  );

/** The big lantern of home on its stone: the light that shows the way back. */
export const HOME_LANTERN = { foot: 0.7, scale: 6.4 };
export function homeLantern(): Modeller {
  const kit = modeller().lathe(
    soften([
      [1.55, 0],
      [1.6, 0.16],
      [1.34, 0.26],
      [1.3, 0.3],
      [1.22, 0.62],
      [1.1, HOME_LANTERN.foot],
      [0, HOME_LANTERN.foot],
    ]),
    {
      color: (at) =>
        blend(STONE, STONE_DARK, 0.5 + 0.5 * Math.sin(Math.atan2(at[0], at[2]) * 9) * Math.cos(at[1] * 13)),
      shade: 0.35,
    },
    40,
  );
  const dice = seeded('home');
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + dice() * 0.2;
    const [x, z] = [Math.sin(a) * 1.72, Math.cos(a) * 1.72];
    kit.ball([0.2, 0.17, 0.2], { at: [x, 0.1, z], color: blend('#6fa56b', '#94c078', dice()), finish: 'cloth' }, 9);
    if (i % 2)
      for (let p = 0; p < 5; p++)
        kit.ball(
          [0.055, 0.03, 0.055],
          {
            at: [x + Math.sin(p * 1.257) * 0.065, 0.28, z + Math.cos(p * 1.257) * 0.065],
            color: ['#ffffff', '#ffd166', '#ff9fb0'][i % 3]!,
          },
          6,
        );
  }
  return addLantern(kit, [0, HOME_LANTERN.foot, 0], HOME_LANTERN.scale);
}

/** Somebody hides under fresh snow: a heap with a dark little cave and two eyes. 1 m tall. */
export function snowHeap(): Modeller {
  const kit = modeller().lathe(
    soften([
      [1.15, 0],
      [1.02, 0.16],
      [0.78, 0.5],
      [0.42, 0.86],
      [0, 1],
    ]),
    {
      color: ([x, y, z]) => blend('#c6d8f2', '#ffffff', smooth(-0.1, 0.7, y + 0.12 * Math.sin(x * 6 + z * 4))),
      finish: 'cloth',
      shade: 0.15,
    },
    36,
  );
  kit.ball([0.36, 0.22, 0.12], { at: [0, 0.4, 0.78], turn: [-32, 0, 0], color: '#5b6b98' }, 12);
  for (const side of [-1, 1]) {
    kit.ball([0.07, 0.09, 0.05], { at: [side * 0.14, 0.4, 0.87], color: '#1c1a2e', finish: 'gloss' }, 10);
    kit.ball(0.024, { at: [side * 0.14 + 0.025, 0.44, 0.915], color: '#ffffff', finish: 'gloss' }, 6);
  }
  kit.ball([0.5, 0.26, 0.42], { at: [0.82, 0.02, 0.35], color: '#e6effb', finish: 'cloth' }, 12);
  return kit.ball([0.36, 0.2, 0.3], { at: [-0.92, 0.02, 0.4], color: '#dbe7f8', finish: 'cloth' }, 12);
}

/** How the glass bends inwards above the edge: [height, metres towards the middle]. */
const BEND: ReadonlyArray<readonly [number, number]> = [
  [-3, 0],
  [2, 0],
  [8, 0.6],
  [17, 2.6],
  [28, 7],
  [40, 15],
];
/** The inside of the glass around the whole globe. Only the piece next to the player is ever seen. */
export function edge(radiusM: number): Modeller {
  const parts = Math.max(72, Math.round((radiusM * 6.2832) / 9));
  return modeller().lathe(
    BEND.map(([y, inwards]) => [radiusM + 2 - inwards, y]),
    { finish: 'glass', color: '#ffffff', shade: 0 },
    parts,
  );
}

/** Wooden foot of the snow globe; the glass has the radius 1 and its middle at y = 0. */
export function globeFoot(accent: string): Modeller {
  const kit = modeller()
    .lathe(
      soften([
        [0, -0.62],
        [1.12, -0.62],
        [1.2, -0.58],
        [1.2, -0.5],
        [1.1, -0.44],
        [1.07, -0.3],
        [1.02, -0.17],
      ]),
      {
        color: ([x, y, z]) =>
          blend('#8a4f33', '#b97745', 0.5 + 0.5 * Math.sin(Math.atan2(x, z) * 3 + y * 60 + Math.sin(y * 23) * 2)),
        finish: 'gloss',
        shade: 0.3,
      },
      96,
    )
    .lathe(
      soften([
        [1.02, -0.17],
        [1.07, -0.12],
        [1.06, -0.06],
        [1.0, -0.03],
        [0.9, -0.05],
      ]),
      { color: '#e7b55c', finish: 'metal', shade: 0 },
      96,
    );
  const ring = Array.from(
    { length: 97 },
    (_, i): V3 => [Math.sin((i / 96) * Math.PI * 2) * 1.115, -0.42, Math.cos((i / 96) * Math.PI * 2) * 1.115],
  );
  kit.tube(ring, 0.02, { color: '#e7b55c', finish: 'metal', shade: 0 }, 8);
  // a brass plate with a heart, and studs all the way round
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    if (i % 24 < 2 || i > 22) continue;
    kit.ball(
      [0.022, 0.022, 0.014],
      {
        at: [Math.sin(a) * 1.052, -0.24, Math.cos(a) * 1.052],
        turn: [-10, (a * 180) / Math.PI, 0],
        color: '#f0c66f',
        finish: 'metal',
      },
      8,
    );
  }
  kit.box(
    [0.42, 0.15, 0.04],
    0.018,
    { at: [0, -0.325, 1.055], turn: [-7, 0, 0], color: '#f0c66f', finish: 'metal' },
    3,
  );
  // two long drops that lean on each other are a heart
  for (const side of [-1, 1])
    kit.ball(
      [0.028, 0.056, 0.016],
      { at: [side * 0.0227, -0.25, 1.068], turn: [-7, 0, side * -35], color: accent, finish: 'gloss' },
      12,
    );
  return kit;
}

/** Round table under the globe, its top at y = -0.62 of the globe, with a mat that Nana has crocheted. */
export function globeTable(color: string, mat: string): Modeller {
  const wood = (x: number, z: number): V3 => {
    const grain = 0.5 + 0.5 * Math.sin(x * 9 + Math.sin(z * 3.1) * 1.6 + Math.sin(x * 31) * 0.3);
    return blend(color, '#3b2438', 0.25 + 0.2 * grain);
  };
  const kit = modeller().lathe(
    soften([
      [2.9, -0.78],
      [2.94, -0.7],
      [2.86, -0.625],
      [2.2, -0.62],
      // nobody ever sees what lies under the mat, and a phone would paint it all the same
      [1.4, -0.62],
    ]),
    { finish: 'clay', shade: 0, color: ([x, , z]) => wood(x, z) },
    72,
  );
  // darker where the foot of the globe stands
  const wool = (x: number, z: number, thin = 0): V3 => {
    const dim = mix(0.5, 1, clamp((Math.hypot(x, z) - 1.12) / 0.3, 0, 1));
    const [r, g, b] = mix3(blend(mat, '#fff1dc', 0.72), wood(x, z), thin);
    return [r * dim, g * dim, b * dim];
  };
  const [rim, bows] = [1.47, 30];
  kit.lathe(
    [
      [rim + 0.02, -0.6195],
      [rim, -0.609],
      [1.36, -0.607],
      [1.05, -0.607],
    ],
    { finish: 'cloth', shade: 0, color: ([x, , z]) => wool(x, z) },
    90,
  );
  /** A ring of small round pieces, one beside the other. */
  const ring = (away: number, half: number, wide: number, thin: number, corners: number): void => {
    for (let i = 0; i < bows; i++) {
      const a = ((i + half) / bows) * Math.PI * 2;
      const [x, z] = [Math.sin(a) * away, Math.cos(a) * away];
      const outline: Array<[number, number]> = thin
        ? [
            [wide, -0.6052],
            [0, -0.605],
          ]
        : [
            [wide, -0.6195],
            [wide * 0.9, -0.609],
            [0, -0.6085],
          ];
      kit.lathe(outline, { at: [x, 0, z], finish: 'cloth', shade: 0, color: wool(x, z, thin) }, corners);
    }
  };
  ring(rim, 0, 0.158, 0, 18);
  // one looks through its stitches at the wood
  ring(rim + 0.07, 0, 0.032, 0.62, 10);
  ring(rim - 0.01, 0.5, 0.025, 0.62, 9);
  ring(rim - 0.01, 0, 0.025, 0.62, 9);
  ring(rim - 0.1, 0.5, 0.029, 0.62, 9);
  ring(rim - 0.17, 0, 0.021, 0.62, 8);
  return kit;
}
