/** Small pictures for the parts of a keeper. They show what is chosen now: the own skin, the own hair, the own colour. */
import type { AvatarLook } from '@game/core';
import { HAIR_COLORS, SKIN_TONES } from '@game/core';
import type { Drawing, Tone } from './draw.ts';
import { blob, box, inside, joined, oval, poly, solid, stroke, T, tone, twin } from './draw.ts';
import { householdIcons } from './household.ts';

const PALM =
  'M14 28V13.6A2.9 2.9 0 0 1 19.8 13.6V22V8.4A2.9 2.9 0 0 1 25.6 8.4V22V10A2.9 2.9 0 0 1 31.4 10V23V14.6A2.9 2.9 0 0 1 37.2 14.6V31C37.2 39 32.4 44 25.6 44C19.4 44 16.4 41 13.6 36.4L8 27.4C6 24 10 21.4 12.4 24.4Z';
const SHIRT =
  'M16 6.4L4 13.4Q2.4 14.6 3 16.6L6.4 25.4Q7.4 27 9.2 26.4L13 25V40Q13 43.4 16.4 43.4H31.6Q35 43.4 35 40V25L38.8 26.4Q40.6 27 41.6 25.4L45 16.6Q45.6 14.6 44 13.4L32 6.4Q30 12.4 24 12.4T16 6.4Z';
const LOCK = blob([
  [22, 11],
  [33, 13],
  [38, 23],
  [30, 30],
  [34, 38],
  [27, 45],
  [28, 38],
  [18, 34],
  [15, 24],
]);

/** A small round person: the head and a coat that stands by itself. */
const doll = (x: number, height: number, coat: Tone, skin: Tone): Drawing => {
  const head = height * 0.25;
  const neck = 44 - height + head * 1.7;
  return [
    ...solid(
      twin(x, [
        [x, neck],
        [x + height * 0.15, neck + height * 0.12],
        [x + height * 0.23, 41],
        [x, 44],
      ]),
      coat,
      { rim: 1.8, depth: 1.6 },
    ),
    ...solid(oval(x, 44 - height + head, head), skin, { rim: 1.8, depth: 1.6 }),
  ];
};

const comb = (c: Tone): Drawing =>
  joined(
    [
      box(5, 9, 38, 13, 6),
      ...Array.from({ length: 7 }, (_, i) =>
        poly(
          [
            [6.6 + i * 5.2, 18],
            [10.2 + i * 5.2, 18],
            [9.8 + i * 5.2, 39],
            [7 + i * 5.2, 39],
          ],
          1.4,
        ),
      ),
    ],
    c,
    { depth: 2 },
  );

export function lookDrawing(part: keyof AvatarLook, look: AvatarLook): Drawing {
  const skin = tone(SKIN_TONES[look.skin]);
  const own = tone(look.color);
  switch (part) {
    case 'body':
      return [...doll(13.6, 25, own, skin), ...doll(33.4, 40, own, skin)];
    case 'skin':
      return solid(PALM, skin, { depth: 3 });
    case 'hair':
      return comb(own);
    case 'hairColor': {
      const hair = tone(HAIR_COLORS[look.hairColor]);
      return [
        ...solid(LOCK, hair, { depth: 2.4 }),
        ...inside(LOCK, stroke('M24 14C31 18 31 24 25 28S26 36 30 41', hair.light, 2.2, 0.75)),
        ...stroke(LOCK, hair.rim, 2.1),
        ...solid('M22 11C16 4 11 5 12 10C12.6 13 17 14 22 11Z', own, { rim: 1.8, depth: 1.2 }),
        ...solid('M23 11C27 3 33 3 33 8C33 11.6 28 13 23 11Z', own, { rim: 1.8, depth: 1.2 }),
        ...solid(oval(22.6, 11, 3), T.honey, { rim: 1.7, depth: 0.9 }),
      ];
    }
    case 'aid':
      return householdIcons.glasses;
    default:
      return solid(SHIRT, own, { depth: 3 });
  }
}
