/** Ground of the small stages: a round island with soft bumps, a clearing in the middle, stepping stones, tufts and pebbles. */
import type { RealmTheme } from '@game/core';
import type { V3 } from '../math.ts';
import { mix, seeded, smooth } from '../math.ts';
import type { Modeller } from './kit.ts';
import { blend, modeller, soften, toLinear } from './kit.ts';

export interface Island {
  radius: number;
  /** Metres around the middle that stay flat, for those who stand there. */
  flat: number;
  /** Stepping stones that lead from the clearing to the viewer. */
  stones?: number;
  /** Height of the wooden rim, 0 = the ground simply goes on into the fog. */
  rim?: number;
}

const wave = (x: number, z: number): number =>
  Math.sin(x * 0.9 + 0.6) * Math.cos(z * 0.8 - 0.4) + 0.5 * Math.sin(x * 2.1 - z * 1.3);
export const bumps =
  ({ radius, flat }: Island) =>
  (x: number, z: number): number => {
    const d = Math.hypot(x, z);
    return smooth(flat, flat + 2.2, d) * (0.09 * wave(x, z) + 0.05) - smooth(radius * 0.86, radius, d) * 0.22;
  };

const mixLinear = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** A flat stone with a round edge. */
function stone(kit: Modeller, at: V3, width: number, turn: number, color: V3): void {
  kit.lathe(
    soften([
      [width * 0.98, -0.05],
      [width, 0.02],
      [width * 0.9, 0.05],
      [0, 0.055],
    ]),
    { at, turn: [0, turn, 0], scale: [1, 1, 0.82], color, shade: 0.45 },
    22,
  );
}

export function island(theme: RealmTheme, shape: Island, key: string): Modeller {
  const { radius, flat, stones = 0, rim = 0 } = shape;
  const height = bumps(shape);
  const [ground, other, road] = [toLinear(theme.ground), toLinear(theme.groundAlt), toLinear(theme.path)];
  const dice = seeded(key);
  const kit = modeller().land(
    radius,
    height,
    {
      finish: 'cloth',
      color: ([x, , z]) => {
        const d = Math.hypot(x, z);
        const patches = smooth(0.1, 0.9, 0.5 + 0.5 * Math.sin(x * 1.3 + Math.sin(z * 1.1) * 1.4) * Math.cos(z * 1.2));
        let color = mixLinear(ground, other, patches * 0.7);
        // the clearing where the light falls
        color = mixLinear(mixLinear(road, ground, 0.25), color, smooth(flat * 0.45, flat * 1.25, d));
        // a hint of shade where the island falls off
        return mixLinear(color, [color[0] * 0.6, color[1] * 0.6, color[2] * 0.7], smooth(radius * 0.84, radius, d));
      },
    },
    40,
    96,
  );
  const places: Array<[x: number, z: number]> = [];
  for (let i = 0; i < stones; i++) {
    const z = flat * 0.95 + i * 0.62;
    const x = 0.3 * Math.sin(z * 1.1 + 0.8) + (i % 2 ? 0.17 : -0.17);
    places.push([x, z]);
    stone(kit, [x, height(x, z), z], 0.2 + dice() * 0.07, dice() * 180, mixLinear(road, [1, 1, 1], dice() * 0.15));
  }
  for (let i = 0; i < Math.round(radius * 8); i++) {
    const [angle, d] = [dice() * Math.PI * 2, mix(flat * 1.05, radius * 0.9, Math.sqrt(dice()))];
    const [x, z] = [Math.sin(angle) * d, Math.cos(angle) * d];
    if (places.some(([a, b]) => Math.hypot(a - x, b - z) < 0.36)) continue;
    const y = height(x, z);
    if (dice() < 0.74) {
      const color = blend(theme.groundAlt, dice() < 0.25 ? theme.accent : theme.ground, 0.25 + dice() * 0.4);
      const tall = 0.06 + dice() * 0.08;
      for (let blade = 0; blade < 4; blade++) {
        const lean = (blade - 1.5) * 0.034 + (dice() - 0.5) * 0.02;
        const depth = (dice() - 0.5) * 0.05;
        kit.tube(
          [
            [x + lean * 0.3, y - 0.01, z + depth * 0.4],
            [x + lean * 0.7, y + tall * 0.6, z + depth * 0.7],
            [x + lean * 1.7, y + tall, z + depth],
          ],
          (t) => 0.013 * (1 - t * 0.85),
          { color, finish: 'cloth' },
          4,
        );
      }
    } else {
      const s = 0.03 + dice() * 0.05;
      kit.ball(
        [s * 1.3, s * 0.8, s],
        { at: [x, y + s * 0.3, z], turn: [0, dice() * 180, 0], color: blend(theme.path, '#ffffff', dice() * 0.3) },
        7,
      );
    }
  }
  if (rim > 0) {
    kit.lathe(
      soften([
        [radius * 0.965, -rim],
        [radius * 1.02, -rim * 0.7],
        [radius * 1.035, -0.16],
        [radius * 1.0, -0.13],
      ]),
      { color: '#9a5f3c', finish: 'gloss' },
      72,
    );
    kit.lathe(
      soften([
        [0, -rim],
        [radius * 0.97, -rim],
      ]),
      { color: '#6b3f2c' },
      48,
    );
  }
  return kit;
}
