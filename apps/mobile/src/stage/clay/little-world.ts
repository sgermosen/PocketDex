/** The little world under the glass, as far as it is made of clay: the land with its path and pond, and the house of the family. */
import type { RealmTheme } from '@game/core';
import type { Miniature } from '../globe/miniature.ts';
import { LAND } from '../globe/miniature.ts';
import type { V3 } from '../math.ts';
import { mix, seeded, smooth } from '../math.ts';
import type { Modeller, Placed } from './kit.ts';
import { blend, modeller, soften, toLinear } from './kit.ts';

const CREAM = '#fff1dc';
const WOOD = '#8d5a3c';
const STONE = '#cfc7d6';
const LIGHT = '#ffc56b';

const times = (c: V3, f: number): V3 => [c[0] * f, c[1] * f, c[2] * f];
const between = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

type Colours = Pick<RealmTheme, 'ground' | 'groundAlt' | 'path' | 'water' | 'accent'>;

/** Rings of the land: closer together where it bends down to the brass. */
const RINGS = [
  ...Array.from({ length: 22 }, (_, i) => (i / 22) * (LAND - 0.03)),
  LAND - 0.03,
  LAND - 0.01,
  LAND,
  LAND + 0.006,
];

/** Land, hills, paths, pond, and everything small that grows and lies on it. */
export function littleLand(world: Miniature, theme: Colours, key: string): Modeller {
  const { home, pieces, pond, hills, paths, ground } = world;
  const kit = modeller();
  const feet = [
    { ...home, room: home.room * 1.05 },
    ...pieces.filter(({ role }) => role !== 'boat' && role !== 'roof'),
  ];
  /** A soft shadow under everything that stands here, and along the paths. */
  const shaded = (c: V3, x: number, z: number): V3 => {
    let light = 1;
    for (const { at, room } of feet)
      light *= 1 - 0.42 * (1 - smooth(room * 0.35, room * 1.15, Math.hypot(x - at[0], z - at[2])));
    for (const { wide, line } of paths) {
      const away = Math.min(...line.map(([a, , b]) => Math.hypot(a - x, b - z)));
      light *= 1 - 0.18 * (1 - smooth(wide * 0.5, wide, away));
    }
    return times(c, light);
  };
  const [low, high] = [toLinear(theme.groundAlt), toLinear(theme.ground)];
  const patch = (x: number, z: number): number =>
    0.5 + 0.28 * Math.sin(x * 7.3 + 2.1 * Math.sin(z * 4.7)) + 0.22 * Math.sin(z * 8.9 - x * 3.1);
  kit.land(
    LAND,
    (x, z) => (Math.hypot(x, z) > LAND - 0.005 ? -0.12 : Math.min(ground(x, z), 0.012)),
    {
      finish: 'cloth',
      color: ([x, , z], [, up]) => {
        let c = shaded(between(low, high, 0.35 + 0.5 * smooth(0.2, 0.8, patch(x, z))), x, z);
        for (const hill of hills)
          c = times(
            c,
            1 - 0.3 * (1 - smooth(hill.radius * 0.96, hill.radius * 1.16, Math.hypot(x - hill.x, z - hill.z))),
          );
        return times(c, 0.72 + 0.28 * smooth(0.55, 0.98, up));
      },
    },
    RINGS,
    84,
  );

  hills.forEach(({ x: a, z: b, radius, high: top }, i) => {
    const tone = i % 2 ? blend(theme.groundAlt, theme.accent, 0.1) : blend(theme.ground, '#ffffff', 0.2);
    const edge = [0, 0.012, 0.03, 0.05, 0.07].map((d) => radius - d);
    kit.lathe(
      [
        [radius, -0.08],
        ...[...edge, ...[0.7, 0.45, 0.2, 0].map((t) => (radius - 0.07) * t)].map((r): [number, number] => {
          const inside = Math.min(1, (radius - r) / 0.07);
          return [r, top * Math.sqrt(1 - (1 - inside) ** 2)];
        }),
      ],
      {
        at: [a, 0, b],
        finish: 'cloth',
        shade: 0,
        color: ([x, y, z]) => times(shaded(tone, x, z), 0.8 + 0.2 * smooth(0, top * 0.8, y)),
      },
      Math.round(24 + radius * 60),
    );
  });

  const dice = seeded(key);
  for (const { wide, line } of paths) pathOf(kit, line, wide, world, theme, dice);
  stairs(kit, paths[1]!.line.at(-1)!, hills[0]!, theme);

  // the shore, and water with a bright rim
  const { x: px, z: pz, radius } = pond;
  kit.lathe(
    soften([
      [radius * 1.24, -0.02],
      [radius * 1.2, 0.02],
      [radius * 1.02, 0.018],
      [radius * 0.94, -0.045],
    ]),
    { at: [px, 0, pz], color: blend(theme.path, theme.ground, 0.3), shade: 0 },
    44,
  );
  kit.lathe(
    [
      [radius * 1.04, -0.026],
      [radius * 0.7, -0.024],
      [0, -0.023],
    ],
    {
      at: [px, 0, pz],
      finish: 'gloss',
      shade: 0,
      color: ([x, , z]) => {
        const r = Math.hypot(x - px, z - pz) / radius;
        return blend(theme.water, theme.path, 0.1 + 0.34 * smooth(0.5, 1, r) + 0.07 * Math.sin(r * 26));
      },
    },
    40,
  );

  tufts(kit, world, theme, dice);
  return kit;
}

/** A flat roll of clay with a stone at every step along its edges. */
const FLAT = 0.2;
function pathOf(
  kit: Modeller,
  line: V3[],
  wide: number,
  { ground, pond }: Miniature,
  theme: Colours,
  dice: () => number,
): void {
  kit.tube(
    line.map(([x, y, z]): V3 => [x, (y + 0.002) / FLAT, z]),
    (t) => (wide / 2) * mix(0.86, 1.1, t),
    {
      scale: [1, FLAT, 1],
      color: ([x, , z]) => blend(theme.path, '#ffffff', 0.12 + 0.12 * Math.sin(x * 31 + z * 23)),
      shade: 0,
    },
    10,
  );
  let walked = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
    const long = Math.hypot(dx, dz) || 1;
    walked += long;
    if (walked < 0.052) continue;
    walked = 0;
    for (const side of [-1, 1]) {
      const away = wide * mix(0.56, 0.66, dice());
      const [x, z] = [b[0] - (dz / long) * side * away, b[2] + (dx / long) * side * away];
      if (Math.hypot(x, z) > LAND - 0.03 || Math.hypot(x - pond.x, z - pond.z) < pond.radius * 1.2) continue;
      const size = mix(0.013, 0.021, dice());
      kit.ball(
        [size, size * 0.62, size * 0.85],
        {
          at: [x, ground(x, z) + size * 0.18, z],
          turn: [0, dice() * 180, 0],
          color: blend(theme.path, theme.groundAlt, 0.18 + 0.5 * dice()),
        },
        5,
      );
    }
  }
}

/** Three steps up to the landmark, from the end of its lane. */
function stairs(kit: Modeller, [x, , z]: V3, hill: Miniature['hills'][number], theme: Colours): void {
  const [dx, dz] = [hill.x - x, hill.z - z];
  const long = Math.hypot(dx, dz);
  const turn: V3 = [0, (Math.atan2(dx, dz) * 180) / Math.PI, 0];
  const color = blend(theme.path, '#ffffff', 0.25);
  for (let i = 0; i < 3; i++) {
    const away = long - hill.radius + i * 0.024;
    kit.box(
      [0.092 - i * 0.008, hill.high * 0.36 * (i + 1) + 0.03, 0.034],
      0.008,
      { at: [x + (dx / long) * away, -0.024, z + (dz / long) * away], turn, color, shade: 0.25 },
      1,
    );
  }
}

/** Little bushes, buttons and flowers where nothing else stands: they make the big things big. */
function tufts(kit: Modeller, world: Miniature, theme: Colours, dice: () => number): void {
  const { home, friend, pieces, pond, hills, paths, ground } = world;
  const taken: Array<[x: number, z: number, room: number]> = [
    [home.at[0], home.at[2], home.room],
    [friend.at[0], friend.at[2], friend.room],
    [pond.x, pond.z, pond.radius * 1.25],
    ...pieces
      .filter(({ role }) => role !== 'boat')
      .map((one): [number, number, number] => [one.at[0], one.at[2], one.room * 0.8]),
    ...paths.flatMap(({ wide, line }) => line.map(([x, , z]): [number, number, number] => [x, z, wide * 0.72])),
  ];
  const bush = [blend(theme.ground, '#ffffff', 0.5), blend(theme.accent, '#ffffff', 0.45)];
  const petals = [theme.accent, '#ffffff', '#ffd166', theme.water];
  const flower = (x: number, z: number, i: number): void => {
    const color = petals[i % petals.length]!;
    kit.ball([0.0115, 0.009, 0.0115], { at: [x, ground(x, z) + 0.007, z], color, finish: 'gloss', shade: 0 }, 4);
  };
  for (let tries = 0, made = 0; tries < 500 && made < 32; tries++) {
    const [angle, away] = [dice() * Math.PI * 2, Math.sqrt(dice()) * (LAND - 0.05)];
    const [x, z] = [Math.sin(angle) * away, Math.cos(angle) * away];
    const wide = mix(0.022, 0.042, dice());
    if (taken.some(([a, b, room]) => Math.hypot(a - x, b - z) < room + wide)) continue;
    // not on the round edge of a hill
    if (hills.some((hill) => Math.abs(Math.hypot(hill.x - x, hill.z - z) - hill.radius + 0.03) < 0.05 + wide)) continue;
    taken.push([x, z, wide * 1.4]);
    const y = ground(x, z);
    if (made++ % 2) {
      const color = bush[made % 4 < 2 ? 0 : 1]!;
      kit.ball([wide, wide * 0.8, wide], { at: [x, y + wide * 0.35, z], color, finish: 'cloth' }, 6);
      kit.ball(
        [wide * 0.62, wide * 0.55, wide * 0.62],
        { at: [x + wide * 0.8, y + wide * 0.2, z + wide * 0.35], color, finish: 'cloth' },
        5,
      );
    } else
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1 + dice();
        flower(x + Math.sin(a) * wide * 0.7, z + Math.cos(a) * wide * 0.7, made + i);
      }
  }
  // on the slopes, too: from behind a hill would be nothing but a cushion
  for (const { x, z, radius } of hills) {
    const many = Math.round(radius * 40);
    for (let i = 0; i < many; i++) {
      const angle = ((i + 0.7 * dice()) / many) * Math.PI * 2;
      const away = radius - mix(0.022, 0.05, dice());
      const [a, b] = [x + Math.sin(angle) * away, z + Math.cos(angle) * away];
      if (!paths.some(({ wide, line }) => line.some(([c, , d]) => Math.hypot(a - c, b - d) < wide))) flower(a, b, i);
    }
  }
}

/** Half width and depth of the walls, where they end and where the roof ends. The whole house is one unit high. */
const [HALF, DEEP, WALL, RIDGE] = [0.42, 0.33, 0.42, 0.84];
const WINDOWS: ReadonlyArray<readonly [at: V3, turn: number, wide: number, tall: number]> = [
  [[-0.27, 0.14, DEEP], 0, 0.17, 0.18],
  [[0.27, 0.14, DEEP], 0, 0.17, 0.18],
  [[HALF, 0.14, 0], 90, 0.2, 0.18],
  [[-HALF, 0.14, 0], -90, 0.2, 0.18],
  [[-0.19, 0.14, -DEEP], 180, 0.17, 0.18],
  [[0.19, 0.14, -DEEP], 180, 0.17, 0.18],
];
export const CHIMNEY: V3 = [0.24, 1.02, -0.16];

/** Yellow turns into olive under the moon, so a roof of a yellow globe is of coral. */
const roofOf = (accent: string): V3 => {
  const [r, g, b] = toLinear(accent);
  return g > r * 0.3 && b < r * 0.25 ? blend(accent, '#e2504a', 0.85) : [r, g, b];
};

/** The house of the family, the same in every globe. Its windows are of light: finish glow. One unit high, its door looks at us. */
export function littleHouse(theme: Colours): Modeller {
  const kit = modeller();
  const wall: Placed = { color: ([, y]) => blend('#f3d9bd', CREAM, smooth(0, 0.35, y)), shade: 0.12 };
  kit.box([HALF * 2 + 0.05, 0.07, DEEP * 2 + 0.05], 0.03, { color: STONE }, 1);
  kit.box([HALF * 2, WALL, DEEP * 2], 0.05, wall, 2);
  // the wall under the roof is the upper half of a box that stands on its corner
  const side = HALF * Math.SQRT2;
  kit.box(
    [side, side, DEEP * 2 - 0.004],
    0.03,
    { ...wall, at: [side / Math.SQRT2 / 2, WALL - side / Math.SQRT2 / 2, 0], turn: [0, 0, 45] },
    1,
  );

  // a roof of thick soft rolls
  const rolls = 6;
  const over = DEEP + 0.075;
  const tile = roofOf(theme.accent);
  const light = between(tile, [1, 1, 1], 0.2);
  for (const s of [-1, 1])
    for (let i = 0; i < rolls; i++) {
      const t = (i + 0.35) / rolls;
      const [x, y] = [s * (0.02 + 0.53 * t), RIDGE + 0.045 - 0.53 * t];
      roll(kit, [x, y, over], [x, y, -over], 0.074, i % 2 ? light : tile);
    }
  roll(kit, [0, RIDGE + 0.05, over + 0.015], [0, RIDGE + 0.05, -over - 0.015], 0.07, light);

  // chimney
  const [cx, , cz] = CHIMNEY;
  kit.box([0.15, 0.4, 0.15], 0.03, { at: [cx, 0.56, cz], color: blend(STONE, '#b77a5c', 0.45) }, 1);
  kit.box([0.2, 0.05, 0.2], 0.024, { at: [cx, 0.95, cz], color: STONE }, 1);

  door(kit, theme);
  for (const [at, turn, wide, tall] of WINDOWS) windowAt(kit, at, turn, wide, tall, theme);
  for (const s of [-1, 1]) {
    // a round eye under the roof
    kit.ball([0.095, 0.095, 0.03], { at: [0, 0.6, s * DEEP], color: WOOD, shade: 0 }, 8);
    kit.ball([0.07, 0.07, 0.03], { at: [0, 0.6, s * (DEEP + 0.012)], color: LIGHT, finish: 'glow' }, 8);
  }
  return kit;
}

function roll(kit: Modeller, from: V3, to: V3, radius: number, color: V3): void {
  const at = (t: number): V3 => [mix(from[0], to[0], t), mix(from[1], to[1], t), mix(from[2], to[2], t)];
  const stops = [0, 0.012, 0.04, 0.5, 0.96, 0.988, 1];
  kit.tube(
    stops.map(at),
    (t) => radius * [0, 0.62, 1, 1, 1, 0.62, 0][Math.round(t * 6)]!,
    { color, finish: 'cloth', shade: 0.2 },
    10,
  );
}

function door(kit: Modeller, theme: Colours): void {
  const z = DEEP;
  for (const [wide, out, color] of [
    [0.13, 0.012, toLinear(WOOD)],
    [0.1, 0.026, blend(theme.water, '#3b5f8a', 0.35)],
  ] as Array<[number, number, V3]>) {
    kit.box([wide * 2, 0.24, 0.04], 0.012, { at: [0, 0.02, z - 0.02 + out], color, shade: 0.1 }, 1);
    kit.ball([wide, wide, 0.02], { at: [0, 0.26, z + out], color, shade: 0 }, 10);
  }
  kit.ball([0.042, 0.042, 0.016], { at: [0, 0.27, z + 0.042], color: LIGHT, finish: 'glow' }, 7);
  kit.ball(0.016, { at: [0.062, 0.14, z + 0.05], color: '#ffd166', finish: 'gloss' }, 5);
  kit.lathe(
    soften([
      [0.2, 0],
      [0.2, 0.045],
      [0, 0.05],
    ]),
    { at: [0, 0, z + 0.06], color: blend(STONE, CREAM, 0.4) },
    16,
  );
}

function windowAt(kit: Modeller, at: V3, turn: number, wide: number, tall: number, theme: Colours): void {
  const a = (turn * Math.PI) / 180;
  const put = (aside: number, up: number, out: number): V3 => [
    at[0] + Math.cos(a) * aside + Math.sin(a) * out,
    at[1] + up,
    at[2] - Math.sin(a) * aside + Math.cos(a) * out,
  ];
  const level: V3 = [0, turn, 0];
  kit.box(
    [wide + 0.05, tall + 0.05, 0.03],
    0.012,
    { at: put(0, -0.025, 0.004), turn: level, color: CREAM, shade: 0 },
    1,
  );
  kit.box([wide, tall, 0.03], 0.01, { at: put(0, 0, 0.012), turn: level, color: LIGHT, finish: 'glow' }, 1);
  const bar: Placed = { color: WOOD, shade: 0 };
  kit.tube([put(0, 0, 0.03), put(0, tall, 0.03)], 0.011, bar, 4);
  kit.tube([put(-wide / 2, tall * 0.55, 0.03), put(wide / 2, tall * 0.55, 0.03)], 0.011, bar, 4);
  // flowers on the sill
  kit.box([wide + 0.05, 0.045, 0.07], 0.014, { at: put(0, -0.05, 0.04), turn: level, color: WOOD }, 1);
  for (const s of [-1, 0, 1])
    kit.ball(
      0.033,
      { at: put((s * wide) / 2.6, 0.012, 0.045), color: s ? theme.accent : '#ffffff', finish: 'cloth', shade: 0.1 },
      5,
    );
}

/** Stands where a tree of another globe is still on its way: round, and in the colours of this one. One unit high. */
export function clayTree(theme: Colours): Modeller {
  const kit = modeller().tube(
    [
      [0, 0, 0],
      [0.015, 0.25, 0],
      [0, 0.5, 0],
    ],
    (t) => mix(0.075, 0.05, t),
    { color: WOOD },
    8,
  );
  const crown = (at: V3, radius: number, t: number): Modeller =>
    kit.ball(radius, { at, color: blend(theme.groundAlt, theme.water, t), finish: 'cloth', shade: 0.4 }, 10);
  crown([0, 0.64, 0], 0.3, 0.34);
  crown([0.14, 0.52, 0.12], 0.19, 0.46);
  crown([-0.16, 0.5, 0.05], 0.17, 0.4);
  return crown([0.02, 0.84, -0.02], 0.16, 0.24);
}

/** Lies where something else of a globe is still on its way. One unit wide. */
export function clayBush(theme: Colours): Modeller {
  const kit = modeller();
  for (const [at, radius, t] of [
    [[0, 0.24, 0], 0.32, 0.3],
    [[0.24, 0.15, 0.1], 0.22, 0.45],
    [[-0.25, 0.14, 0.06], 0.2, 0.4],
    [[0.04, 0.13, 0.27], 0.18, 0.2],
  ] as Array<[V3, number, number]>)
    kit.ball(radius, { at, color: blend(theme.groundAlt, theme.water, t), finish: 'cloth', shade: 0.4 }, 9);
  return kit;
}
