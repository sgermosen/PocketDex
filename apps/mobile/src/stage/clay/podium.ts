/** Podiums, tables and other places where one thing is shown. Metres, the top is at y = 0. */
import type { V3 } from '../math.ts';
import type { Modeller } from './kit.ts';
import { blend, modeller, soften } from './kit.ts';

export const PODIUM = { radius: 0.64, height: 0.24 };

/** Round podium: wood with two rings of brass and a felt top in the colour of the globe. */
export function podium(accent: string): Modeller {
  const { radius: r, height: h } = PODIUM;
  const kit = modeller()
    .lathe(
      soften([
        [r * 1.2, -h],
        [r * 1.22, -h * 0.62],
        [r * 1.16, -h * 0.55],
        [r * 1.02, -h * 0.52],
      ]),
      { color: '#a8673f', finish: 'gloss', shade: 0.4 },
      64,
    )
    .lathe(
      soften([
        [r * 1.0, -h * 0.55],
        [r * 1.02, -0.05],
        [r * 0.99, -0.012],
        [r * 0.9, 0],
      ]),
      { color: '#c98a55', finish: 'gloss', shade: 0.35 },
      64,
    )
    .lathe(
      soften([
        [r * 0.91, -0.002],
        [r * 0.905, 0.008],
        [r * 0.86, 0.01],
        [0, 0.01],
      ]),
      {
        color: ([x, , z]) => blend(accent, '#ffffff', 0.1 + 0.05 * Math.sin(Math.hypot(x, z) * 60)),
        finish: 'cloth',
        shade: 0,
      },
      64,
    );
  const ring = (radius: number, y: number, thick: number): void => {
    const path = Array.from(
      { length: 65 },
      (_, i): V3 => [Math.sin((i / 64) * Math.PI * 2) * radius, y, Math.cos((i / 64) * Math.PI * 2) * radius],
    );
    kit.tube(path, thick, { color: '#e7b55c', finish: 'metal', shade: 0 }, 8);
  };
  ring(r * 1.19, -h * 0.56, 0.013);
  ring(r * 1.005, -0.03, 0.012);
  // little brass buttons all the way round
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2;
    kit.ball(
      [0.02, 0.02, 0.012],
      {
        at: [Math.sin(angle) * r * 1.022, -h * 0.3, Math.cos(angle) * r * 1.022],
        turn: [0, (angle * 180) / Math.PI, 0],
        color: '#f0c66f',
        finish: 'metal',
      },
      6,
    );
  }
  return kit;
}

/** Round rug with a fringe: the place of a team in a Cheer-Off. Lies on the ground, its top is at y = 0.05. */
export function rug(color: string, trim: string, radius = 0.72): Modeller {
  const kit = modeller().lathe(
    soften([
      [radius, 0],
      [radius * 1.01, 0.03],
      [radius * 0.96, 0.05],
      [0, 0.05],
    ]),
    {
      finish: 'cloth',
      shade: 0,
      color: ([x, , z]) => {
        const d = Math.hypot(x, z) / radius;
        return blend(color, trim, (d > 0.86 && d < 0.93) || (d > 0.3 && d < 0.36) ? 1 : 0.08 + 0.05 * Math.sin(d * 90));
      },
    },
    56,
  );
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    kit.ball(
      [0.012, 0.01, 0.038],
      {
        at: [Math.sin(a) * radius * 1.04, 0.014, Math.cos(a) * radius * 1.04],
        turn: [0, (a * 180) / Math.PI, 0],
        color: trim,
        finish: 'cloth',
      },
      6,
    );
  }
  return kit;
}

/** Fat cushion for friends who watch or rest, half a metre wide; its top is at y = 0.13. */
export function cushion(color: string, trim: string): Modeller {
  const kit = modeller().ball(
    [0.3, 0.085, 0.3],
    {
      at: [0, 0.08, 0],
      color: ([x, , z]) => blend(color, '#ffffff', 0.06 + 0.06 * Math.cos(Math.atan2(x, z) * 8)),
      finish: 'cloth',
    },
    22,
  );
  kit.tube(
    Array.from(
      { length: 41 },
      (_, i): V3 => [Math.sin((i / 40) * Math.PI * 2) * 0.298, 0.08, Math.cos((i / 40) * Math.PI * 2) * 0.298],
    ),
    0.016,
    { color: trim, finish: 'cloth', shade: 0 },
    6,
  );
  return kit.ball([0.03, 0.014, 0.03], { at: [0, 0.16, 0], color: trim, finish: 'gloss' }, 8);
}
