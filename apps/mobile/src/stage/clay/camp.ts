/** Things for the evening: a fire with stones and logs, seats, a tent, a string of lights. Metres. */
import type { V3 } from '../math.ts';
import { seeded, smooth } from '../math.ts';
import type { Modeller } from './kit.ts';
import { blend, curve, modeller, soften } from './kit.ts';

const BARK = '#7a5138';
const CORE = '#e8bd86';

function log(kit: Modeller, from: V3, to: V3, thick: number): void {
  const middle: V3 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + thick * 0.12, (from[2] + to[2]) / 2];
  kit.tube(
    curve([from, middle, to], 4),
    thick,
    { color: ([x, y, z]) => blend(BARK, '#5d3b2c', 0.5 + 0.5 * Math.sin(x * 90 + y * 130 + z * 70)), shade: 0.35 },
    12,
  );
  const along: V3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const yaw = (Math.atan2(along[0], along[2]) * 180) / Math.PI;
  const pitch = (-Math.atan2(along[1], Math.hypot(along[0], along[2])) * 180) / Math.PI;
  for (const end of [from, to]) {
    kit.ball([thick * 0.96, thick * 0.96, thick * 0.12], { at: end, turn: [pitch, yaw, 0], color: CORE, shade: 0 }, 10);
    kit.ball(
      [thick * 0.5, thick * 0.5, thick * 0.15],
      { at: end, turn: [pitch, yaw, 0], color: '#cf9a5f', shade: 0 },
      8,
    );
  }
}

/** Ring of stones with a small stack of logs. The flames are files of their own, because they move. */
export function firePlace(): Modeller {
  const kit = modeller();
  const dice = seeded('fire');
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    const s = 0.085 + dice() * 0.03;
    kit.ball(
      [s * 1.15, s * 0.8, s],
      {
        at: [Math.sin(a) * 0.42, s * 0.45, Math.cos(a) * 0.42],
        turn: [0, dice() * 180, 0],
        color: blend('#8d8fae', '#6f6b8c', dice()),
      },
      10,
    );
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    log(kit, [Math.sin(a) * 0.3, 0.05, Math.cos(a) * 0.3], [Math.sin(a) * 0.045, 0.31, Math.cos(a) * 0.045], 0.05);
  }
  return kit.ball([0.26, 0.035, 0.26], { at: [0, 0.03, 0], color: '#3a2a38' }, 12);
}

/** One tongue of the fire, one unit high. */
export function tongue(): Modeller {
  return modeller().lathe(
    soften([
      [0, 0],
      [0.2, 0.02],
      [0.31, 0.2],
      [0.26, 0.46],
      [0.12, 0.76],
      [0, 1],
    ]),
    {
      finish: 'glow',
      color: (at) =>
        at[1] < 0.45
          ? blend('#ff5a1a', '#ff9d2a', smooth(0, 0.45, at[1]))
          : blend('#ff9d2a', '#ffe28a', smooth(0.45, 1, at[1])),
    },
    20,
  );
}

/** Seat for the keeper and for whoever wants to lean on somebody. */
export function seat(): Modeller {
  const kit = modeller();
  log(kit, [-0.55, 0.13, 0], [0.55, 0.13, 0.03], 0.135);
  return kit;
}

/** Pointed tent with two flaps, open to +z, one lamp's worth of warm light inside. */
export function tent(main: string, trim: string): Modeller {
  const kit = modeller();
  const [half, tall, deep] = [0.95, 1.45, 1.7];
  const cloth =
    (stripe: boolean) =>
    ([, y]: V3): V3 =>
      blend(main, trim, stripe && Math.sin(y * 13) > 0.72 ? 1 : 0.06);
  for (const side of [-1, 1]) {
    const lean = (Math.atan2(half, tall) * 180) / Math.PI;
    const long = Math.hypot(half, tall);
    kit.box(
      [0.035, long, deep],
      0.017,
      { at: [side * half, 0, 0], turn: [0, 0, side * lean], color: cloth(true), finish: 'cloth', shade: 0.3 },
      2,
    );
    // flaps that are folded back
    kit.lathe(
      soften([
        [0.02, 0],
        [0.13, 0.05],
        [0.09, 0.5],
        [0.05, 1.0],
        [0.015, 1.3],
      ]),
      {
        at: [side * half * 0.86, 0, deep / 2 + 0.02],
        turn: [0, 0, side * lean * 0.92],
        scale: [1, 1, 0.55],
        color: trim,
        finish: 'cloth',
      },
      12,
    );
  }
  kit.tube(
    [
      [0, tall - 0.02, -deep / 2 - 0.12],
      [0, tall, deep / 2 + 0.14],
    ],
    0.03,
    { color: BARK },
    8,
  );
  kit.box([half * 1.5, 0.03, deep * 0.9], 0.014, { at: [0, 0.005, 0], color: '#f0d9b0', finish: 'cloth' }, 1);
  kit.ball([0.34, 0.12, 0.2], { at: [0.2, 0.1, -0.2], color: '#fff3df', finish: 'cloth' }, 12);
  // back wall
  return kit.lathe(
    [
      [half * 1.02, 0],
      [0, tall],
    ],
    {
      at: [0, 0, -deep / 2 + 0.03],
      scale: [1, 1, 0.03],
      turn: [0, 0, 0],
      color: blend(main, '#2a2246', 0.35),
      finish: 'cloth',
    },
    4,
  );
}

/** Paper flags between two posts. */
export function bunting(from: V3, to: V3, colors: readonly string[]): Modeller {
  const kit = modeller();
  const count = 15;
  const at = (t: number): V3 => [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * 0.45,
    from[2] + (to[2] - from[2]) * t,
  ];
  kit.tube(
    Array.from({ length: 31 }, (_, i) => at(i / 30)),
    0.012,
    { color: '#fff3df' },
    5,
  );
  for (const end of [from, to]) {
    kit.tube(
      [
        [end[0], 0, end[2]],
        [end[0], end[1] + 0.08, end[2]],
      ],
      0.036,
      { color: '#c98a55', finish: 'gloss' },
      10,
    );
    kit.ball(0.07, { at: [end[0], end[1] + 0.12, end[2]], color: '#ffd166', finish: 'gloss' }, 10);
  }
  for (let i = 0; i < count; i++) {
    const [x, y, z] = at((i + 0.5) / count);
    // a triangle is a cone with three sides that somebody sat on
    kit.lathe(
      [
        [0.155, 0],
        [0, 0.27],
      ],
      {
        at: [x, y, z],
        turn: [180, 0, 0],
        scale: [1, 1, 0.09],
        color: colors[i % colors.length]!,
        finish: 'cloth',
        shade: 0.1,
      },
      4,
    );
  }
  return kit;
}

/** Little lamps between two posts; `only` the lamps or only the string. */
export function lightString(
  from: V3,
  to: V3,
  colors: readonly string[],
  { cord = '#4a3548', post = '#5d4038', bulb = 1 } = {},
): Modeller {
  const kit = modeller();
  const count = 9;
  const line = Array.from({ length: count * 2 + 1 }, (_, i): V3 => {
    const t = i / (count * 2);
    return [
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * 0.34,
      from[2] + (to[2] - from[2]) * t,
    ];
  });
  kit.tube(line, 0.011, { color: cord }, 5);
  for (const end of [from, to])
    kit.tube(
      [
        [end[0], 0, end[2]],
        [end[0], end[1] + 0.06, end[2]],
      ],
      0.032,
      { color: post },
      8,
    );
  for (let i = 0; i < count; i++) {
    const [x, y, z] = line[i * 2 + 1]!;
    kit.ball(
      [0.042 * bulb, 0.056 * bulb, 0.042 * bulb],
      { at: [x, y - 0.06 * bulb, z], color: colors[i % colors.length]!, finish: 'glow' },
      9,
    );
  }
  return kit;
}
