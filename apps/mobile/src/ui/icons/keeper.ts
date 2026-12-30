/** Drawn head of a keeper for medallions, member lists and lobbies: skin, hair, aid and favourite colour as chosen. */
import type { AvatarLook } from '@game/core';
import { drawable, HAIR_COLORS, SKIN_TONES } from '@game/core';
import { mix } from '../theme/colour-math.ts';
import type { Drawing, Tone } from './draw.ts';
import { blob, box, fill, oval, scallop, solid, stroke, T, tone, twin } from './draw.ts';

const INK = '#2b2540';
const part = { rim: 1.8, depth: 2 };
const head = twin(24, [
  [24, 11],
  [33, 12.6],
  [37.4, 21],
  [35, 31.4],
  [24, 36.6],
]);

interface Hair {
  behind?: Drawing;
  front: Drawing;
}
const cap = 'M11.4 24C9 11 14.4 6.4 24 6.4S39 11 36.6 24C34 17.4 30 15.4 24 15.4S14 17.4 11.4 24Z';

const hairOf = (style: AvatarLook['hair'], c: Tone, own: Tone): Hair => {
  switch (style) {
    case 'bob':
      return {
        behind: solid(
          twin(24, [
            [24, 6],
            [36, 8.4],
            [41, 19],
            [40.6, 32],
            [34, 35],
            [24, 33],
          ]),
          c,
          part,
        ),
        front: solid('M12 22C11 12 16 8.4 24 8.4S37 12 36 22C33 18.6 30 17 27 16.6C22 20 16 21 12 22Z', c, part),
      };
    case 'long':
      return {
        behind: solid(
          twin(24, [
            [24, 5.6],
            [37, 8.6],
            [42, 21],
            [42, 38],
            [36, 45],
            [24, 40],
          ]),
          c,
          part,
        ),
        front: solid('M12 24C11 13 16 8.4 24 8.4S37 13 36 24C34 18.6 29 16.4 25 13.4C22 17.6 16 19.4 12 24Z', c, part),
      };
    case 'curly':
      return {
        behind: solid(scallop(24, 19, 18.4, 10, 2.6), c, part),
        front: solid(
          blob([
            [11, 23],
            [10.6, 15],
            [16, 11.4],
            [20, 13.6],
            [24, 10.4],
            [28, 13.6],
            [32, 11.4],
            [37.4, 15],
            [37, 23],
            [32, 18.4],
            [28, 19.6],
            [24, 17.4],
            [20, 19.6],
            [16, 18.4],
          ]),
          c,
          part,
        ),
      };
    case 'afro':
      return {
        behind: solid(scallop(24, 17, 20.4, 16, 1.1), c, part),
        front: solid('M12.4 21C12 13.4 17 10.4 24 10.4S36 13.4 35.6 21C31 16.6 17 16.6 12.4 21Z', c, {
          ...part,
          rim: 0,
        }),
      };
    case 'ponytail':
      return {
        behind: [
          ...solid(
            blob([
              [33, 10],
              [42, 9],
              [45.4, 19],
              [42, 31],
              [38.4, 24],
              [36, 17],
            ]),
            c,
            part,
          ),
          ...solid(oval(36, 11.6, 2.8), own, { rim: 1.4, depth: 0.8 }),
        ],
        front: solid(cap, c, part),
      };
    case 'braids':
      return {
        behind: [9.4, 38.6].flatMap((x) => [
          ...solid(oval(x, 24, 3.8, 4.4), c, part),
          ...solid(oval(x, 30.6, 3.6, 4.2), c, part),
          ...solid(oval(x, 36.8, 3.2, 3.8), c, part),
          ...solid(oval(x, 41, 2.2, 2), own, { rim: 1.3, depth: 0.6 }),
        ]),
        front: [...solid(cap, c, part), ...stroke('M24 7V15', c.rim, 1.4, 0.6)],
      };
    case 'bun':
      return { behind: solid(oval(24, 6, 6.4, 5.6), c, part), front: solid(cap, c, part) };
    case 'puffs':
      return {
        behind: [
          ...solid(scallop(10.4, 11.6, 8, 10, 0.8), c, part),
          ...solid(scallop(37.6, 11.6, 8, 10, 0.8), c, part),
          ...solid(oval(15, 16, 2.2), own, { rim: 1.3, depth: 0.6 }),
          ...solid(oval(33, 16, 2.2), own, { rim: 1.3, depth: 0.6 }),
        ],
        front: [...solid(cap, c, part), ...stroke('M24 7V15', c.rim, 1.4, 0.6)],
      };
    case 'buzz':
      return {
        front: solid(
          'M12.2 21C11.4 12.6 16 8.8 24 8.8S36.6 12.6 35.8 21C34 16.4 30.4 14.6 24 14.6S14 16.4 12.2 21Z',
          c,
          { rim: 1.6, depth: 1.4 },
        ),
      };
    case 'waves':
      return {
        behind: solid(
          blob(
            [
              [24, 6],
              [35, 8],
              [40.6, 17],
              [38.6, 24],
              [42.4, 30],
              [38, 38],
              [31, 35],
              [24, 37],
              [17, 35],
              [10, 38],
              [5.6, 30],
              [9.4, 24],
              [7.4, 17],
              [13, 8],
            ],
            0.9,
          ),
          c,
          part,
        ),
        front: solid(
          'M11.6 23C10.6 12 16 8 24 8S37.4 12 36.4 23C34.4 20 33.4 17 29.6 15.6C27 19 23 19.6 19.4 17.4C17 20.4 14 21 11.6 23Z',
          c,
          part,
        ),
      };
    case 'headscarf':
      return {
        behind: [
          ...solid(
            twin(24, [
              [24, 5.4],
              [36, 8],
              [41, 20],
              [40, 33],
              [33, 41],
              [24, 43],
            ]),
            own,
            part,
          ),
        ],
        front: [
          ...solid(
            'M9.6 24C8.4 10.6 15 5.4 24 5.4S39.6 10.6 38.4 24C38 31 33 38.4 24 40.4C15 38.4 10 31 9.6 24ZM13.4 23C13.4 30 17.4 35 24 36.8C30.6 35 34.6 30 34.6 23C34.6 17 30.6 14 24 14S13.4 17 13.4 23Z',
            own,
            { rim: 0, depth: 0 },
          ).map((mark) => ({ ...mark, holes: true })),
          ...stroke(
            'M9.6 24C8.4 10.6 15 5.4 24 5.4S39.6 10.6 38.4 24C38 31 33 38.4 24 40.4C15 38.4 10 31 9.6 24Z',
            own.rim,
            1.8,
          ),
          ...stroke(
            'M13.4 23C13.4 30 17.4 35 24 36.8C30.6 35 34.6 30 34.6 23C34.6 17 30.6 14 24 14S13.4 17 13.4 23Z',
            own.rim,
            1.5,
          ),
          ...stroke('M14.6 12Q19 8.4 24 8.4', own.light, 2, 0.8),
        ],
      };
    case 'bald':
      return { front: [] };
    default:
      return { front: solid(cap, c, part) };
  }
};

const aidOf = (aid: AvatarLook['aid'], own: Tone): Drawing => {
  switch (aid) {
    case 'glasses':
      return [
        ...stroke(oval(18.6, 25, 4.6) + oval(29.4, 25, 4.6), own.rim, 1.8),
        ...stroke('M23.2 24.4Q24 23.8 24.8 24.4M14 24.4L11.8 23.4M34 24.4L36.2 23.4', own.rim, 1.8),
      ];
    case 'hearing-aid':
      return [
        ...solid('M35.4 20.6C39.6 20.4 40.6 27 37 29.4C35.4 28 35 23 35.4 20.6Z', own, { rim: 1.4, depth: 1 }),
        ...stroke('M36.4 29Q36 31.6 34 31.4', own.rim, 1.3),
      ];
    default:
      return [];
  }
};

export function keeperDrawing(person: AvatarLook): Drawing {
  // friends and family may have a newer app than this phone
  const look = drawable(person);
  const skin = tone(SKIN_TONES[look.skin]);
  const hair = hairOf(look.hair, tone(HAIR_COLORS[look.hairColor]), tone(look.color));
  const own = tone(look.color);
  const blush = mix(SKIN_TONES[look.skin], '#ff5a5a', 0.42);
  return [
    ...(hair.behind ?? []),
    ...solid(
      twin(
        24,
        [
          [24, 33.4],
          [32, 34.6],
          [41, 40],
          [42.6, 48],
          [24, 50],
        ],
        0.75,
      ),
      own,
      { depth: 2.4 },
    ),
    ...solid(oval(11.6, 25, 2.7, 3.4), skin, { rim: 1.6, depth: 1 }),
    ...solid(oval(36.4, 25, 2.7, 3.4), skin, { rim: 1.6, depth: 1 }),
    ...solid(head, skin, { rim: 1.9, depth: 2.6 }),
    ...fill(oval(15.6, 29.4, 2.4, 1.6), blush, 0.7),
    ...fill(oval(32.4, 29.4, 2.4, 1.6), blush, 0.7),
    // white around the eyes and in the smile, so that the face reads on every skin tone
    ...[18.6, 29.4].flatMap((x) => [
      ...fill(oval(x, 24.8, 3, 3.5), '#ffffff'),
      ...fill(oval(x + 0.2, 25.2, 1.9, 2.5), INK),
      ...fill(oval(x - 0.5, 24, 0.7), '#ffffff'),
    ]),
    ...fill('M20 30H28Q27.6 34.4 24 34.4T20 30Z', '#ffffff'),
    ...stroke('M20 30H28Q27.6 34.4 24 34.4T20 30Z', INK, 1.4),
    ...hair.front,
    ...aidOf(look.aid, own),
    ...(look.aid === 'wheelchair'
      ? [
          ...solid(box(2.6, 38, 5.4, 9, 2), T.slate, { rim: 1.5, depth: 1 }),
          ...solid(box(40, 38, 5.4, 9, 2), T.slate, { rim: 1.5, depth: 1 }),
        ]
      : []),
  ];
}
