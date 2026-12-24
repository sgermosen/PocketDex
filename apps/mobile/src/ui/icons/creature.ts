/**
 * A drawn friend for every species whose picture is not on the phone yet. Colours, ears and pattern come from the
 * species itself, so the same Brumigo always looks the same.
 */
import type { MoodId, Species } from '@game/core';
import { mix } from '../theme/colour-math.ts';
import type { Drawing, Tone } from './draw.ts';
import {
  blob,
  cord,
  curve,
  drop,
  fill,
  inside,
  leaf,
  oval,
  scallop,
  shine,
  solid,
  star,
  stroke,
  T,
  tone,
  twin,
} from './draw.ts';

const INK = '#2b2540';

/** Small stable number from a text (FNV-1a). Only for looks, never for rules. */
export function seedOf(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

const BODIES = [
  twin(24, [
    [24, 11],
    [33, 12.6],
    [40.6, 22],
    [41.4, 34],
    [35.6, 42.6],
    [24, 44],
  ]),
  twin(24, [
    [24, 12],
    [31, 13],
    [36.4, 20],
    [41.6, 32],
    [38, 42.4],
    [24, 44.4],
  ]),
  twin(24, [
    [24, 13],
    [36, 14],
    [42.6, 25],
    [40.6, 38],
    [33, 43.6],
    [24, 44],
  ]),
  twin(24, [
    [24, 9.6],
    [32.4, 11],
    [37.4, 20],
    [38.6, 33],
    [34, 42.8],
    [24, 44.4],
  ]),
] as const;

const ears = (kind: number, c: Tone, soft: string): Drawing => {
  const part = { rim: 1.9, depth: 1.8 };
  switch (kind) {
    case 0:
      return [
        ...solid(oval(12.6, 12, 5.8, 7.6, -22), c, part),
        ...solid(oval(35.4, 12, 5.8, 7.6, 22), c, part),
        ...fill(oval(12.6, 12.4, 2.6, 4, -22), soft),
        ...fill(oval(35.4, 12.4, 2.6, 4, 22), soft),
      ];
    case 1:
      return [
        ...solid(oval(16, 9, 4.4, 9.4, -9), c, part),
        ...solid(oval(32, 9, 4.4, 9.4, 9), c, part),
        ...fill(oval(16, 9.6, 1.9, 5.8, -9), soft),
        ...fill(oval(32, 9.6, 1.9, 5.8, 9), soft),
      ];
    case 2:
      return [...solid(oval(8, 22, 5, 10, 18), c, part), ...solid(oval(40, 22, 5, 10, -18), c, part)];
    case 3:
      return [
        ...cord(
          curve([
            [24, 13],
            [23, 7.4],
            [27, 3.6],
          ]),
          c,
          2.2,
        ),
        ...solid(oval(27.6, 4.6, 3.6), T.lemon, { rim: 1.7, depth: 1 }),
      ];
    case 4:
      return [...solid(leaf(23, 13, 12, 3, 5), T.leaf, part), ...solid(leaf(25, 13, 37, 3.6, 5), T.leaf, part)];
    default:
      return [
        ...solid(
          blob(
            [
              [14, 14],
              [15.4, 6.6],
              [21, 9],
              [24, 2.8],
              [27.6, 9],
              [33, 6.6],
              [34, 14],
            ],
            0.9,
          ),
          c,
          part,
        ),
      ];
  }
};

const pattern = (kind: number, body: string, colour: string): Drawing => {
  switch (kind) {
    case 0:
      return inside(body, fill(oval(24, 38.4, 10.6, 9.6), colour, 0.9));
    case 1:
      return inside(body, [
        ...fill(oval(12, 20, 3.4), colour),
        ...fill(oval(36, 17, 2.8), colour),
        ...fill(oval(38, 34, 3.6), colour),
        ...fill(oval(12.6, 38, 3), colour),
      ]);
    case 2:
      return inside(body, stroke('M4 34Q14 29 24 34T46 33M4 41Q14 36 24 41T46 40', colour, 3.2));
    case 3:
      return inside(body, fill('M0 0H24V60H0Z', colour, 0.55));
    default:
      return inside(body, fill(scallop(24, 39, 9, 8, 1.4), colour, 0.9));
  }
};

/** Eyes and mouth for a feeling; undefined = happy, the way it looks once it remembers. */
const moodFace = (mood: MoodId | undefined): Drawing => {
  const eyes = (r = 2.6, look = 0): Drawing =>
    [17, 31].flatMap((x) => [
      ...fill(oval(x, 25 + look, r, r * 1.28), INK),
      ...fill(oval(x - 0.8, 23.6 + look, r * 0.36), '#ffffff'),
    ]);
  switch (mood) {
    case 'grumpy':
      return [
        ...eyes(2.4),
        ...stroke('M12.6 19.6L20 22.6M35.4 19.6L28 22.6', INK, 2.2),
        ...stroke('M20.6 33.4Q24 30.8 27.4 33.4', INK, 2.1),
      ];
    case 'gloomy':
      return [
        ...eyes(2.4, 0.6),
        ...stroke('M12.8 21.6L19 19.4M35.2 21.6L29 19.4', INK, 1.9),
        ...stroke('M20.8 34Q24 31 27.2 34', INK, 2.1),
        ...fill(drop(33.4, 27.6, 1.8, 33.6), '#5cc6ee'),
      ];
    case 'shy':
      return [
        ...eyes(2.3),
        ...fill(oval(12.8, 30.4, 3.4, 2.4), '#ee5f84', 0.8),
        ...fill(oval(35.2, 30.4, 3.4, 2.4), '#ee5f84', 0.8),
        ...stroke('M22 32Q24 33.6 26 32', INK, 2),
      ];
    case 'scared':
      return [
        ...[17, 31].flatMap((x) => [
          ...fill(oval(x, 24.6, 4.4, 5), '#ffffff'),
          ...stroke(oval(x, 24.6, 4.4, 5), INK, 1.3),
          ...fill(oval(x, 24.8, 1.6, 2), INK),
        ]),
        ...stroke('M19 34q1.7-2.4 3.3 0t3.3 0t3.3 0', INK, 1.9),
      ];
    case 'silly':
      return [
        ...fill(oval(17, 25, 2.8, 3.6), INK),
        ...fill(oval(16.2, 23.4, 1), '#ffffff'),
        ...stroke('M27.6 25.4Q31 21.8 34.4 25.4', INK, 2.2),
        ...fill('M18 31H30Q29 38.4 24 38.4T18 31Z', '#7a2540'),
        ...fill('M22 34H27.6V38Q27.6 41 24.8 41T22 38Z', '#fb8fb4'),
      ];
    case 'jumpy':
      return [
        ...eyes(3),
        ...fill('M18.6 31H29.4Q28.6 37 24 37T18.6 31Z', '#7a2540'),
        ...stroke('M18.6 31H29.4Q28.6 37 24 37T18.6 31Z', INK, 1.4),
      ];
    case 'curious':
      return [
        ...eyes(3, -0.8),
        ...stroke('M12.8 18.6Q16.6 14.6 20 17.6', INK, 1.9),
        ...fill(oval(24.6, 33.4, 1.9, 2.3), '#7a2540'),
      ];
    case 'sleepy':
      return [
        ...stroke('M13.4 25Q17 28.4 20.6 25M27.4 25Q31 28.4 34.6 25', INK, 2.3),
        ...fill(oval(24, 33.2, 2, 2.3), '#7a2540'),
      ];
    default:
      return [...eyes(2.8), ...stroke('M20 31Q24 35.4 28 31', INK, 2.2)];
  }
};

const MIST = tone('#c3d2e8', { shade: '#a3b8d8', light: '#f4f8ff', rim: '#6c86b3' });

export type CreatureLook = 'friend' | 'misted' | 'shape';

/** friend = itself; misted = silver-blue with its feeling; shape = only the outline, for album pages that are still empty. */
export function creatureDrawing(
  species: Pick<Species, 'id' | 'line' | 'tint' | 'mood' | 'stage'>,
  look: CreatureLook = 'friend',
): Drawing {
  const seed = seedOf(species.line);
  const body = BODIES[seed % BODIES.length]!;
  const [main, accent] = species.tint;
  const base =
    look === 'friend' ? tone(main) : look === 'misted' ? tone(mix(main, MIST.base, 0.72), { rim: MIST.rim }) : MIST;
  const second = look === 'friend' ? accent : mix(base.base, '#ffffff', 0.45);
  const kind = (seed >>> 3) % 6;
  const cheeks: Drawing = [
    ...fill(oval(12.8, 30.4, 2.6, 1.7), '#ff9db0', 0.85),
    ...fill(oval(35.2, 30.4, 2.6, 1.7), '#ff9db0', 0.85),
  ];
  return [
    ...ears(kind, base, second),
    ...solid(body, base, { depth: 3.6 }),
    ...(look === 'shape' ? [] : pattern((seed >>> 6) % 5, body, second)),
    ...(look === 'shape' ? [] : stroke(body, base.rim, 2.1)),
    ...(look === 'friend'
      ? [...cheeks, ...moodFace(undefined), ...shine(13.6, 18, 2.2, 1.3)]
      : look === 'misted'
        ? moodFace(species.mood)
        : stroke(
            'M19.4 23.6C19.6 20 21.6 18.6 24 18.6S28.6 20.4 28.6 23.6C28.6 27.2 24 27.2 24 31M24 35.6V36',
            '#ffffff',
            3.8,
          )),
    ...(species.stage > 1 && look === 'friend'
      ? solid(star(24, 42, species.stage > 2 ? 5.4 : 4, species.stage > 2 ? 2.6 : 2, 5, 0.8), T.honey, {
          rim: 1.4,
          depth: 0.8,
        })
      : []),
  ];
}
