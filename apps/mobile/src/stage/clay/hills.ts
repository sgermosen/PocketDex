/** Soft hills behind a small stage: three rows, each a little paler, like cut out of felt. */
import type { RealmTheme } from '@game/core';
import type { V3 } from '../math.ts';
import { mix, seeded, smooth } from '../math.ts';
import type { Modeller } from './kit.ts';
import { blend, modeller } from './kit.ts';

/** `open` = degrees to each side of the viewer that stay free: on a small phone, or above a high panel, the camera stands farther away than the hills. */
export function hills(theme: RealmTheme, key: string, near = 9, open = 80): Modeller {
  const dice = seeded(`${key}:hills`);
  const kit = modeller();
  for (let row = 0; row < 3; row++) {
    const away = near + row * 3.4;
    const tall = [1.1, 1.8, 2.9][row]!;
    const count = 9;
    const phase = dice() * 6;
    for (let i = 0; i < count; i++) {
      const angle = ((i + 0.5 * (row % 2)) / count) * Math.PI * 2 + phase;
      const wide = away * (0.3 + dice() * 0.16);
      const top = tall * (0.62 + dice() * 0.5) + 0.45;
      if (Math.cos(angle) > Math.cos((open * Math.PI) / 180)) continue;
      const at: V3 = [Math.sin(angle) * away, -0.45, Math.cos(angle) * away];
      const base = [theme.ground, theme.groundAlt, theme.sky[0]][row] ?? theme.ground;
      kit.ball(
        [wide, top, wide * 0.72],
        {
          at,
          turn: [0, (angle * 180) / Math.PI, 0],
          finish: 'cloth',
          shade: 0,
          color: (p) => blend(base, theme.fog, mix(0.12, 0.5, row / 2) + 0.3 * smooth(top * 0.5, -0.3, p[1])),
        },
        14,
      );
    }
  }
  return kit;
}
