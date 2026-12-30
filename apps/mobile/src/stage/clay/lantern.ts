/** Nana's lantern and Wick, the small flame that lives in it. Metres; the lantern is half a metre tall with its handle. */
import type { V3 } from '../math.ts';
import { mix, seeded, smooth } from '../math.ts';
import type { Modeller, Tint } from './kit.ts';
import { blend, curve, modeller, soften } from './kit.ts';

const BRASS = '#dba24a';
const BRASS_DARK = '#a8692f';
const brass: Tint = (at, normal) =>
  blend(BRASS_DARK, BRASS, 0.35 + 0.65 * smooth(-0.6, 0.7, normal[1] + 0.4 * Math.sin(at[1] * 90)));

/** Adds a lantern to a scene. Parts: metal and wood, glass. */
export function addLantern(kit: Modeller, at: V3 = [0, 0, 0], scale = 1): Modeller {
  const put = (y: number): V3 => [at[0], at[1] + y * scale, at[2]];
  const look = { color: brass, finish: 'metal' as const, scale };
  kit
    .lathe(
      soften([
        [0, 0],
        [0.125, 0],
        [0.135, 0.018],
        [0.12, 0.034],
        [0.085, 0.045],
        [0.09, 0.062],
        [0.1, 0.07],
        [0.1, 0.082],
        [0, 0.082],
      ]),
      { ...look, at: put(0) },
      32,
    )
    .lathe(
      soften([
        [0, 0.3],
        [0.105, 0.3],
        [0.13, 0.312],
        [0.118, 0.332],
        [0.075, 0.366],
        [0.05, 0.39],
        [0.052, 0.4],
        [0.04, 0.418],
        [0, 0.424],
      ]),
      { ...look, at: put(0) },
      32,
    )
    .lathe(
      [
        [0.03, 0.082],
        [0.03, 0.1],
        [0.024, 0.104],
        [0, 0.104],
      ],
      { at: put(0), scale, color: '#fff1d2' },
      16,
    );
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI / 4 + (i * Math.PI) / 2;
    const [x, z] = [Math.sin(angle) * 0.104 * scale, Math.cos(angle) * 0.104 * scale];
    kit.tube(
      [0.075, 0.13, 0.19, 0.25, 0.305].map((y) => [at[0] + x, at[1] + y * scale, at[2] + z]),
      0.0065 * scale,
      { color: brass, finish: 'metal' },
      6,
    );
  }
  const handle = Array.from({ length: 13 }, (_, i): V3 => {
    const angle = (i / 12) * Math.PI;
    return [at[0] + Math.cos(angle) * 0.1 * scale, at[1] + (0.36 + Math.sin(angle) * 0.15) * scale, at[2]];
  });
  kit.tube(handle, 0.0075 * scale, { color: brass, finish: 'metal' }, 7);
  kit.tube(handle.slice(5, 8), 0.015 * scale, { color: '#8a4f35' }, 8);
  return kit.lathe(
    soften([
      [0.088, 0.082],
      [0.108, 0.13],
      [0.114, 0.19],
      [0.106, 0.25],
      [0.092, 0.3],
    ]),
    { at: put(0), scale, finish: 'glass', color: '#fff4dc', shade: 0 },
    32,
  );
}
export const lantern = (): Modeller => addLantern(modeller());

/** Wick, 0.15 m tall. awake = eyes open and a grin. */
export function wick(awake: boolean): Modeller {
  const flame: Tint = (at) => {
    const h = at[1] / 0.15;
    return h < 0.4 ? blend('#ff6f1c', '#ffab2b', smooth(0, 0.4, h)) : blend('#ffab2b', '#ffeaa6', smooth(0.4, 0.95, h));
  };
  const kit = modeller().lathe(
    soften([
      [0, 0],
      [0.034, 0.002],
      [0.056, 0.03],
      [0.054, 0.062],
      [0.034, 0.1],
      [0.015, 0.128],
      [0, 0.152],
    ]),
    { color: flame, finish: 'glow' },
    24,
  );
  // very dark, because the whole flame is lifted when it shines
  const ink = '#1a0a12';
  for (const side of [-1, 1]) {
    if (awake) {
      kit.ball(
        [0.0088, 0.0125, 0.006],
        { at: [side * 0.0195, 0.062, 0.0465], turn: [-8, side * 20, 0], finish: 'glow', color: ink },
        8,
      );
      kit.ball(0.0034, { at: [side * 0.0195 + 0.003, 0.067, 0.0525], finish: 'glow', color: '#ffffff' }, 5);
      kit.ball(
        [0.0095, 0.006, 0.003],
        { at: [side * 0.032, 0.046, 0.0445], turn: [0, side * 36, 0], finish: 'glow', color: '#ff6f4f' },
        6,
      );
    } else {
      kit.tube(
        [
          [-0.01, 0.002, 0],
          [0, -0.002, 0.001],
          [0.01, 0.002, 0],
        ].map(([x, y, z]) => [side * 0.0195 + x!, 0.056 + y!, 0.0515 + z!] as V3),
        0.0021,
        { finish: 'glow', color: ink },
        5,
      );
    }
  }
  const smile = Array.from({ length: 7 }, (_, i): V3 => {
    const t = (i / 6) * 2 - 1;
    return [t * 0.0125, 0.0425 - (1 - t * t) * (awake ? 0.007 : 0.0015), 0.0535 - t * t * 0.003];
  });
  return kit.tube(smile, 0.0021, { finish: 'glow', color: ink }, 5);
}

/** A plank is twenty times as long as it is wide and reaches far beyond the picture. The simulator of the iPhone leaves such triangles out. */
const PIECES = 8;
/** Old table of long planks, top at y = 0. */
export function table(): Modeller {
  const kit = modeller();
  const dice = seeded('table');
  let z = 1.5;
  while (z > -0.85) {
    const depth = 0.15 + dice() * 0.05;
    const color = blend('#6e4130', '#b0713f', dice());
    // every plank has moved a little in a hundred years
    kit.box(
      [3.6, 0.05, depth - 0.006],
      0.011,
      {
        at: [(dice() - 0.5) * 0.1, -0.05 - dice() * 0.003, z - depth / 2],
        turn: [0, (dice() - 0.5) * 0.4, 0],
        color,
        shade: 0.6,
      },
      3,
      PIECES,
    );
    z -= depth;
  }
  return kit;
}

export function books(): Modeller {
  const kit = modeller();
  const pile: Array<[size: V3, turn: number, color: string]> = [
    [[0.3, 0.055, 0.22], 14, '#3f6f7d'],
    [[0.26, 0.045, 0.2], -8, '#c4553f'],
    [[0.24, 0.05, 0.17], 22, '#e0b04c'],
  ];
  let y = 0;
  for (const [size, turn, color] of pile) {
    kit.box(size, 0.008, { at: [0, y, 0], turn: [0, turn, 0], color, finish: 'cloth' }, 2);
    kit.box(
      [size[0] - 0.02, size[1] - 0.016, size[2] - 0.006],
      0.003,
      {
        at: [Math.sin((turn * Math.PI) / 180) * 0.008, y + 0.008, Math.cos((turn * Math.PI) / 180) * 0.008],
        turn: [0, turn, 0],
        color: '#f5ead0',
      },
      1,
    );
    y += size[1];
  }
  return kit;
}

/** Closed snow globe on a wooden foot: the world waits inside. 0.3 m tall. */
export function snowGlobe(accent = '#e4574c'): Modeller {
  const hill = (x: number, z: number): number => 0.02 * Math.cos(x * 22) * Math.cos(z * 19) + 0.018;
  const kit = modeller()
    .lathe(
      soften([
        [0, 0],
        [0.115, 0],
        [0.12, 0.02],
        [0.105, 0.045],
        [0.088, 0.062],
        [0.09, 0.075],
        [0, 0.075],
      ]),
      { color: '#8a5236', finish: 'gloss' },
      32,
    )
    .land(
      0.098,
      hill,
      { at: [0, 0.088, 0], color: (at) => blend('#cfe0f2', '#ffffff', smooth(0.09, 0.13, at[1])) },
      8,
      28,
    )
    .box([0.05, 0.045, 0.045], 0.004, { at: [-0.015, 0.115, 0.01], color: '#f4d6a4' })
    .lathe(
      [
        [0.045, 0],
        [0, 0.04],
      ],
      { at: [-0.015, 0.158, 0.01], turn: [0, 45, 0], color: accent },
      4,
    )
    .ball([0.115, 0.115, 0.115], { at: [0, 0.17, 0], finish: 'glass', color: '#dff1ff', shade: 0 }, 24);
  for (const [x, z, h] of [
    [0.045, -0.02, 0.07],
    [0.055, 0.03, 0.05],
    [-0.055, -0.03, 0.06],
  ] as const) {
    kit.lathe(
      [
        [0.022, 0],
        [0.012, h * 0.5],
        [0.016, h * 0.5],
        [0, h],
      ],
      { at: [x, 0.112, z], color: '#4f8f6a' },
      10,
    );
  }
  return kit;
}

/** Round attic window with a cross, its middle at the origin. */
export function atticWindow(): Modeller {
  const ring = Array.from(
    { length: 33 },
    (_, i): V3 => [Math.cos((i / 32) * Math.PI * 2) * 0.5, Math.sin((i / 32) * Math.PI * 2) * 0.5, 0],
  );
  const kit = modeller().tube(ring, 0.05, { color: '#5d4038' }, 10);
  kit
    .tube(
      [
        [-0.5, 0, 0],
        [0, 0, 0],
        [0.5, 0, 0],
      ],
      0.024,
      { color: '#5d4038' },
      8,
    )
    .tube(
      [
        [0, -0.5, 0],
        [0, 0, 0],
        [0, 0.5, 0],
      ],
      0.024,
      { color: '#5d4038' },
      8,
    );
  return kit.land(
    0.5,
    () => 0,
    {
      turn: [90, 0, 0],
      finish: 'glow',
      color: (at) => blend('#27357c', '#93a9ea', smooth(-0.5, 0.5, at[1] * 0.8 + at[0] * 0.4)),
      shade: 0,
    },
    6,
    40,
  );
}

/** Sloping roof beams and boards behind the table. */
export function atticWalls(): Modeller {
  const boards: Tint = (at) => {
    const row = Math.floor((at[1] + 9) / 0.34);
    const gap = ((at[1] + 9) / 0.34) % 1;
    const [r, g, b] = blend('#2c2748', '#3d3358', 0.5 + 0.5 * Math.sin(row * 7.7));
    const dark = gap < 0.06 ? 0.4 : mix(0.8, 1.1, gap);
    return [r * dark, g * dark, b * dark];
  };
  const kit = modeller();
  for (const side of [-1, 1])
    kit.box([0.1, 5.4, 6], 0.02, { at: [side * 1.95, -1.3, -1.4], turn: [0, 0, side * 20], color: boards }, 1);
  kit.box([6.4, 6, 0.1], 0.02, { at: [0, -1.4, -2.3], color: boards }, 1);
  for (const x of [-1, 1]) {
    kit.tube(
      curve(
        [
          [x * 2.4, -1.4, -2],
          [x * 1.62, 1, -2],
          [x * 0.55, 3.3, -2],
        ],
        4,
      ),
      0.085,
      { color: '#4a3548' },
      6,
    );
  }
  return kit.box([6, 0.1, 7], 0.02, { at: [0, -1, -1.2], color: '#2f2846' }, 1);
}
