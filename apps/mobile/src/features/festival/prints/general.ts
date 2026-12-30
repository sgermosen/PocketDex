/** A print for a festival that nobody has drawn a picture for: the operators can add one without a new version of the app. */
import type { RealmTheme } from '@game/core';
import type { Drawing } from '../../../ui/icons/draw.ts';
import { inside, oval, place, poly } from '../../../ui/icons/draw.ts';
import { contrast, fromHsl, mix, toHsl } from '../../../ui/theme/colour-math.ts';
import { field, grain, press, rays, ridges, screen, worn } from './press.ts';
import type { Print } from './print.ts';

const PAPER = '#fff7e6';
const CREAM = '#fff4d8';
const SKY = field(4, 4, 312, 262, 5);
const MIDDLE = [160, 118] as const;

/** The darkest ink of a colour that can still be told from black: it has to carry words on paper. */
export function inkOf(colour: string): string {
  const { h, s } = toHsl(colour);
  let l = 0.34;
  let ink = fromHsl({ h, s: Math.min(0.6, Math.max(s, 0.3)), l });
  while (contrast(ink, PAPER) < 9 && l > 0.05) {
    l -= 0.02;
    ink = fromHsl({ h, s: Math.min(0.6, Math.max(s, 0.3)), l });
  }
  return ink;
}

/** Its picture as large as it goes, in front of a sunburst in its own colours, with bunting above it. */
export function generalPrint(picture: Drawing, { accent, sky }: Pick<RealmTheme, 'accent' | 'sky'>): Print {
  const key = inkOf(sky[0]);
  const { line, piece } = press(key);
  const ground = mix(sky[0], accent, 0.12);
  const colours = [accent, CREAM, mix(accent, sky[1], 0.5)];
  const pennants = Array.from({ length: 9 }, (_, i) => {
    const t = (i + 0.5) / 9;
    const x = 2 + 316 * t;
    const y = 18 + 24 * (1 - (2 * t - 1) ** 2);
    return piece(
      poly(
        [
          [x - 13, y - 1],
          [x + 13, y - 1],
          [x, y + 22],
        ],
        2,
      ),
      colours[i % colours.length]!,
      2.2,
    );
  }).flat();
  const stage = 'M-10 218C70 206 250 206 330 218V280H-10Z';
  return {
    bend: 'dome',
    inks: { key, second: accent, third: sky[1] },
    layers: [
      {
        marks: [
          { d: SKY, fill: ground },
          ...inside(SKY, [
            { d: rays(...MIDDLE, 0, 330, 24, { turn: 4 }), fill: mix(ground, CREAM, 0.18) },
            { d: ridges(...MIDDLE, 112, 250, { rows: 6, per: 32, long: 16, seed: 9 }), fill: CREAM, opacity: 0.55 },
            { d: screen(...MIDDLE, 70, 122, 8.4, 3.2), fill: sky[1] },
            ...piece(stage, mix(accent, key, 0.35), 3),
            { d: grain(4, 220, 312, 46, 60, 4), fill: mix(accent, CREAM, 0.3), clip: stage },
            { d: oval(160, 226, 78, 9), fill: key, opacity: 0.45 },
          ]),
          ...line('M2 18Q160 66 318 18', 2.2),
          ...pennants,
        ],
      },
      { life: 'sway', about: [160, 214], marks: place(picture, 160, 142, 164) },
      { marks: [{ d: worn(4, 4, 312, 262, 90, 17), fill: CREAM, opacity: 0.55 }] },
    ],
  };
}
