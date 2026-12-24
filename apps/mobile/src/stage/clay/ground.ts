/** Ground of the small stages: a round island with soft bumps, a path, tufts and little stones. */
import type { RealmTheme } from '@game/core';
import type { V3 } from '../math.ts';
import { mix, seeded, smooth } from '../math.ts';
import type { Modeller } from './kit.ts';
import { blend, modeller, soften, toLinear } from './kit.ts';

export interface Island {
  radius: number;
  /** Metres around the middle that stay flat, for those who stand there. */
  flat: number;
  /** Width of a path that comes from the front, 0 = none. */
  path?: number;
  /** Height of the wooden rim, 0 = the ground simply goes on into the fog. */
  rim?: number;
}

const wave = (x: number, z: number): number => Math.sin(x * 0.9 + 0.6) * Math.cos(z * 0.8 - 0.4) + 0.5 * Math.sin(x * 2.1 - z * 1.3);
export const bumps =
  ({ radius, flat }: Island) =>
  (x: number, z: number): number => {
    const d = Math.hypot(x, z);
    return smooth(flat, flat + 2.2, d) * (0.09 * wave(x, z) + 0.05) - smooth(radius * 0.86, radius, d) * 0.22;
  };

const mixLinear = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

export function island(theme: RealmTheme, shape: Island, key: string): Modeller {
  const { radius, flat, path = 0, rim = 0 } = shape;
  const height = bumps(shape);
  const [ground, other, road] = [toLinear(theme.ground), toLinear(theme.groundAlt), toLinear(theme.path)];
  const dice = seeded(key);
  const kit = modeller().land(
    radius,
    height,
    {
      finish: 'cloth',
      color: ([x, , z]) => {
        const patches = smooth(0.1, 0.9, 0.5 + 0.5 * Math.sin(x * 1.3 + Math.sin(z * 1.1) * 1.4) * Math.cos(z * 1.2));
        let color = mixLinear(ground, other, patches * 0.7);
        if (path > 0) {
          // comes from the front, opens into a round place
          const middle = 0.35 * Math.sin(z * 0.9);
          const beside = z > 0 ? Math.abs(x - middle) - path / 2 : 99;
          const away = Math.min(beside, Math.hypot(x, z) - flat * 0.9);
          color = mixLinear(road, color, smooth(-0.04, 0.12, away));
        }
        // a hint of shade where the island falls off
        return mixLinear(color, [color[0] * 0.6, color[1] * 0.6, color[2] * 0.7], smooth(radius * 0.84, radius, Math.hypot(x, z)));
      },
    },
    26,
    72,
  );
  for (let i = 0; i < Math.round(radius * 7); i++) {
    const [angle, d] = [dice() * Math.PI * 2, mix(flat + 0.15, radius * 0.9, Math.sqrt(dice()))];
    const [x, z] = [Math.sin(angle) * d, Math.cos(angle) * d];
    if (path > 0 && z > 0 && Math.abs(x) < path * 0.9) continue;
    const y = height(x, z);
    if (dice() < 0.72) {
      const color = blend(theme.groundAlt, dice() < 0.25 ? theme.accent : theme.ground, 0.25 + dice() * 0.4);
      const tall = 0.05 + dice() * 0.07;
      for (let blade = 0; blade < 3; blade++) {
        const lean = (blade - 1) * 0.035 + (dice() - 0.5) * 0.02;
        kit.tube([[x + lean * 0.3, y - 0.01, z], [x + lean * 0.7, y + tall * 0.6, z], [x + lean * 1.5, y + tall, z + lean * 0.4]], (t) => 0.011 * (1 - t * 0.85), { color, finish: 'cloth' }, 4);
      }
    } else {
      const s = 0.03 + dice() * 0.05;
      kit.ball([s * 1.3, s * 0.8, s], { at: [x, y + s * 0.3, z], turn: [0, dice() * 180, 0], color: blend(theme.path, '#ffffff', dice() * 0.3) }, 7);
    }
  }
  if (rim > 0) {
    kit.lathe(soften([[radius * 0.965, -rim], [radius * 1.02, -rim * 0.7], [radius * 1.035, -0.16], [radius * 1.0, -0.13]]), { color: '#9a5f3c', finish: 'gloss' }, 72);
    kit.lathe(soften([[0, -rim], [radius * 0.97, -rim]]), { color: '#6b3f2c' }, 48);
  }
  return kit;
}
