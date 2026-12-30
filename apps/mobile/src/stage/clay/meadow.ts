/** The ground of the garden: a round lawn that is a little green in every globe, a path, flowers, and a low fence behind it all. Metres. */
import type { RealmTheme } from '@game/core';
import { mixHex } from '../look/moods.ts';
import type { V3 } from '../math.ts';
import { mix, seeded, smooth } from '../math.ts';
import { bumps } from './ground.ts';
import type { Modeller } from './kit.ts';
import { blend, modeller, soften, toLinear } from './kit.ts';

const GROUND = { radius: 13, flat: 6 };
/** An egg that points to the viewer: behind us the lawn simply goes on. */
const LAWN = { x: 0, z: -0.6, wide: 3.3, back: 3.4, front: 10 };
/** Close together only where the green ends: the colour of everything between two rings is soft. */
const RINGS = [
  ...[0, 0.5, 1, 1.5, 2, 2.5],
  ...Array.from({ length: 18 }, (_, i) => 2.9 + i * 0.125),
  ...[5.3, 5.6, 5.9, 6.2, 6.6, 7, 7.5, 8, 8.7, 9.5, 10.5, 11.5, 12.3],
  GROUND.radius,
];

type Height = (x: number, z: number) => number;
type Dice = () => number;
const mixLinear = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
/** 0 in the middle of the lawn, 1 at its edge. Towards us it grows wider. */
export const fromMiddle = (x: number, z: number): number =>
  Math.hypot((x - LAWN.x) / (LAWN.wide + Math.max(0, z) * 0.7), (z - LAWN.z) / (z < LAWN.z ? LAWN.back : LAWN.front));

export function meadow(theme: RealmTheme, grass: string): Modeller {
  const height = bumps(GROUND);
  const dice = seeded('garden');
  const kit = modeller();
  lawn(kit, theme, mixHex(grass, theme.ground, 0.18), height);
  path(kit, theme, height, dice);
  hem(kit, theme, height, dice);
  daisies(kit, height, dice);
  fence(kit, height);
  return kit;
}

function lawn(kit: Modeller, theme: RealmTheme, grass: string, height: Height): void {
  const [ground, other] = [toLinear(theme.ground), toLinear(theme.groundAlt)];
  const [light, deep] = [toLinear(mixHex(grass, '#fff2b0', 0.25)), toLinear(mixHex(grass, '#4c9a58', 0.34))];
  kit.land(
    GROUND.radius,
    height,
    {
      finish: 'cloth',
      color: ([x, , z]) => {
        const patches = smooth(0.1, 0.9, 0.5 + 0.5 * Math.sin(x * 1.3 + Math.sin(z * 1.1) * 1.4) * Math.cos(z * 1.2));
        const outside = mixLinear(ground, other, patches * 0.7);
        const inside = mixLinear(light, deep, 0.2 + 0.55 * patches);
        const angle = Math.atan2(x, z);
        const edge = fromMiddle(x, z) + 0.035 * Math.sin(angle * 9) + 0.02 * Math.sin(angle * 17);
        const color = mixLinear(inside, outside, smooth(0.97, 1.06, edge));
        const rim = smooth(GROUND.radius * 0.84, GROUND.radius, Math.hypot(x, z));
        return mixLinear(color, [color[0] * 0.6, color[1] * 0.6, color[2] * 0.7], rim);
      },
    },
    RINGS,
    112,
  );
}

/** Stepping stones lead from the pots to the doors. */
function path(kit: Modeller, theme: RealmTheme, height: Height, dice: Dice): void {
  const road = toLinear(theme.path);
  for (let i = 0; i < 8; i++) {
    const z = 1.3 - i * 0.56;
    const x = 0.3 * Math.sin(z * 1.2 + 0.4);
    kit.lathe(
      soften(
        [
          [0.2, -0.03],
          [0.21, 0.012],
          [0.17, 0.028],
          [0, 0.03],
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
      // the first ones lie right in front of our eyes when we look at a friend
      24,
    );
  }
}

/** Tufts and flowers all the way round the lawn, as far as anybody can see it. */
function hem(kit: Modeller, theme: RealmTheme, height: Height, dice: Dice): void {
  const colors = [theme.accent, '#ffffff', '#ffd166', '#ff9fb8', '#b9a3f0'];
  const count = 54;
  for (let i = 0; i < count; i++) {
    const angle = mix(-128, 128, (i + dice() * 0.7) / count) * (Math.PI / 180);
    const away = 1 + (dice() - 0.4) * 0.12;
    const x = LAWN.x + Math.sin(angle) * LAWN.wide * away;
    const z = LAWN.z - Math.cos(angle) * (Math.cos(angle) > 0 ? LAWN.back : LAWN.front * 0.4) * away;
    const at: V3 = [x, height(x, z), z];
    if (i % 3 === 0) flower(kit, at, 0.1 + dice() * 0.05, 0.15 + dice() * 0.12, colors[(i / 3) % 5]!, dice);
    else tuft(kit, at, 0.12 + dice() * 0.1, theme, dice);
  }
}
function tuft(kit: Modeller, [x, y, z]: V3, tall: number, theme: RealmTheme, dice: Dice): void {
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
function flower(kit: Modeller, [x, y, z]: V3, size: number, tall: number, color: string, dice: Dice): void {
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
      3,
    );
  }
  const heart = color === '#ffd166' ? '#ff9f5a' : '#ffd166';
  kit.ball([size * 0.24, size * 0.18, size * 0.24], { at: [head[0], head[1] + size * 0.06, head[2]], color: heart }, 4);
}

/** Little daisies in the grass in front of the pots, where the buttons of the screen float. Flat, so that nobody stumbles. */
function daisies(kit: Modeller, height: Height, dice: Dice): void {
  for (let bunch = 0; bunch < 11; bunch++) {
    const [x, z] = [mix(-2.6, 2.6, (bunch + dice()) / 11), mix(2.6, 5.4, dice())];
    for (let i = 0; i < 3; i++) {
      const [px, pz] = [x + (dice() - 0.5) * 0.5, z + (dice() - 0.5) * 0.5];
      const color = ['#ffffff', '#fff0f4', '#ffe9a8'][(bunch + i) % 3]!;
      const size = 0.05 + dice() * 0.02;
      for (let petal = 0; petal < 5; petal++) {
        const a = (petal / 5) * Math.PI * 2 + bunch;
        disc(kit, [px + Math.sin(a) * size * 0.55, height(px, pz) + 0.02, pz + Math.cos(a) * size * 0.55], {
          radius: size * 0.42,
          color,
        });
      }
      disc(kit, [px, height(px, pz) + 0.024, pz], { radius: size * 0.36, color: '#ffc23d' });
    }
  }
}

/** Round and nearly flat, only seen from above. */
const disc = (kit: Modeller, at: V3, { radius, color }: { radius: number; color: string }): Modeller =>
  kit.lathe(
    [
      [radius, 0],
      [0, radius * 0.25],
    ],
    { at, color, shade: 0 },
    7,
  );

const PICKETS = ['#fff6e6', '#ffd9d9', '#fff6e6', '#d9f0dc', '#fff6e6', '#e3dbfa'];
/** Low pickets in sherbet colours around the back of the lawn. */
function fence(kit: Modeller, height: Height): void {
  const count = 46;
  const at = (t: number): V3 => {
    const angle = mix(-104, 104, t) * (Math.PI / 180);
    const [x, z] = [LAWN.x + Math.sin(angle) * (LAWN.wide + 0.2), LAWN.z - Math.cos(angle) * (LAWN.back + 0.15)];
    return [x, height(x, z), z];
  };
  for (const y of [0.17, 0.37])
    kit.tube(
      Array.from({ length: 41 }, (_, i): V3 => {
        const [x, ground, z] = at(i / 40);
        return [x, ground + y, z];
      }),
      0.02,
      { color: '#e2b98a', shade: 0 },
      5,
    );
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const [x, y, z] = at(t);
    const tall = 0.5 + 0.03 * Math.sin(i * 2.4);
    kit.tube(
      [
        [0, -0.04, 0],
        [0, tall * 0.8, 0],
        [0, tall * 0.93, 0],
        [0, tall, 0],
      ],
      (share) => (share < 0.5 ? 0.075 : share < 0.9 ? 0.055 : 0.004),
      {
        at: [x, y, z],
        turn: [0, -mix(-104, 104, t), 0],
        scale: [1, 1, 0.3],
        color: PICKETS[i % PICKETS.length]!,
        shade: 0.3,
      },
      6,
    );
  }
}
