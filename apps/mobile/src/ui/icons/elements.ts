/** The twelve elements. Every picture is something a child knows from home. */
import type { ElementId } from '@game/core';
import type { Drawing, Point } from './draw.ts';
import {
  arc,
  box,
  cord,
  curve,
  drop,
  fill,
  inside,
  joined,
  leaf,
  line,
  oval,
  poly,
  shine,
  solid,
  star,
  stroke,
  T,
  tone,
  twin,
} from './draw.ts';

/** Overlapping round petals. */
export const petals = (cx: number, cy: number, reach: number, r: number, count: number, turn = -90): string[] =>
  Array.from({ length: count }, (_, i) => {
    const a = ((turn + (i * 360) / count) * Math.PI) / 180;
    return oval(cx + Math.cos(a) * reach, cy + Math.sin(a) * reach, r);
  });

const sock = poly(
  [
    [13, 4],
    [29, 4],
    [29, 22],
    [38, 26],
    [44, 34],
    [39, 43],
    [18, 44],
    [11, 36],
  ],
  6,
);
const cozyTone = tone('#e0703f', { rim: '#7d3216' });

const flakeArms = Array.from({ length: 6 }, (_, i): string => {
  const a = (i * Math.PI) / 3 - Math.PI / 2;
  const at = (r: number, side = 0): Point => [
    24 + Math.cos(a) * r - Math.sin(a) * side,
    24 + Math.sin(a) * r + Math.cos(a) * side,
  ];
  return line([24, 24], at(18.6)) + line(at(16.4, 5), at(11.4), at(16.4, -5));
}).join('');

const topBody = 'M5 19Q24 10 43 19Q43 29 30 36Q26 39 24 45Q22 39 18 36Q5 29 5 19Z';
const moon =
  'M31.5 5.5C20.5 3.2 8 11.2 8 24.6C8 36.6 17.6 44.6 28 43.6C33.8 43 38.6 40 41 35.4C30.4 37 22 30.4 22 20.8C22 14 25.8 8.6 31.5 5.5Z';

export const elementIcons = {
  cozy: [
    ...solid(sock, cozyTone),
    ...inside(sock, [
      ...fill(box(8, 13.6, 26, 4.2), '#ffe7c7'),
      ...fill(box(8, 20.6, 22, 3), '#ffc79a'),
      ...fill(oval(12.5, 40, 8.6, 7.4), '#ffe7c7'),
      ...fill(oval(44, 38, 9, 11), '#ffe7c7'),
    ]),
    ...stroke(sock, cozyTone.rim, 2.1),
    ...solid(box(10.6, 3.4, 20.8, 7.8, 3.6), T.cream),
    ...stroke(line([16, 5.6], [16, 9.2]) + line([21, 5.6], [21, 9.2]) + line([26, 5.6], [26, 9.2]), T.cream.shade, 1.5),
  ],
  splash: [
    ...solid(drop(22, 3.4, 15.4, 44.6), T.aqua, { depth: 3.6 }),
    ...inside(drop(22, 3.4, 15.4, 44.6), [
      ...fill('M4 33Q10 29 16 32.6T28 32.6T42 31V50H4Z', T.aqua.shade),
      ...stroke('M4 33Q10 29 16 32.6T28 32.6T42 31', '#c5f6f7', 1.8),
    ]),
    ...stroke(drop(22, 3.4, 15.4, 44.6), T.aqua.rim, 2.1),
    ...shine(15.6, 22.4, 2.6, 4.4, 24),
    ...solid(drop(41, 13.6, 3.7, 24.4), T.aqua, { rim: 1.8, depth: 1.2 }),
    ...solid(drop(37, 3.6, 2.4, 10.6), T.aqua, { rim: 1.6, depth: 1 }),
  ],
  bloom: [
    ...cord(
      curve([
        [24, 28],
        [25.4, 36],
        [23.4, 45],
      ]),
      T.leaf,
      3.4,
    ),
    ...solid(leaf(24.6, 41, 41, 31.4, 6), T.leaf, { rim: 1.8 }),
    ...solid(leaf(23.6, 43, 8.4, 34, 5.6), T.leaf, { rim: 1.8 }),
    ...joined(petals(24, 18.6, 9.4, 6.4, 6), T.pink, { depth: 2.2 }),
    ...solid(oval(24, 18.6, 5.7), T.lemon, { rim: 1.9 }),
    ...shine(22, 16.8, 1.6, 1.1),
  ],
  breeze: cord(
    'M4.4 18.4H28.6A6.4 6.4 0 1 0 22.4 10.6M4.4 27H37A5.9 5.9 0 1 1 31.4 34.8M9.4 35.6H20A4.7 4.7 0 1 1 15.8 42.2',
    tone('#ffffff', { shade: '#cfe6f8', rim: '#2f7fbd' }),
    4.4,
  ),
  pebble: [
    ...solid(oval(24, 36.6, 19.6, 7.8), T.stone, { depth: 3.2 }),
    ...solid(oval(22.4, 23.8, 14, 6.9), T.sand, { depth: 2.8 }),
    ...solid(oval(25.4, 12.8, 9, 5.7), T.stone),
    ...solid(
      'M16.2 12.4C16.6 7.6 20.6 5.6 25.2 5.6C30.2 5.6 34.2 8 34.6 12.2C32.8 14.4 31 11.6 28.8 12.6C26.6 13.8 25.6 15.6 23.4 13.8C21 11.8 18.6 15.4 16.2 12.4Z',
      T.lime,
      { rim: 1.8 },
    ),
    ...shine(12.4, 33.6, 3, 1.3, -14, 0.7),
    ...shine(13.8, 21.2, 2.4, 1.1, -14, 0.7),
  ],
  frost: [
    { d: flakeArms, stroke: '#2f7fae', width: 8 },
    { d: flakeArms, stroke: '#bfeafb', width: 4.4 },
    { d: flakeArms, stroke: '#ffffff', width: 1.5, move: [-0.6, -0.7] },
    ...fill(oval(24, 24, 3.4), '#ffffff'),
  ],
  zap: [
    ...solid(
      poly(
        [
          [28.4, 2.6],
          [8.6, 26.4],
          [20.8, 27.4],
          [15.6, 45.6],
          [40.4, 19.4],
          [27.2, 18.6],
          [36, 2.6],
        ],
        3,
      ),
      T.honey,
      { depth: 3.2 },
    ),
    ...shine(24.6, 11.4, 1.5, 4.4, 38),
  ],
  tune: [
    ...joined(
      [
        oval(12.8, 37.6, 7.6, 6, -18),
        oval(34.6, 33.4, 7.6, 6, -18),
        poly(
          [
            [15.6, 9],
            [42.2, 3.4],
            [42.2, 12],
            [15.6, 17.6],
          ],
          2.4,
        ),
        box(15.6, 12, 4.8, 26, 1.6),
        box(37.4, 8, 4.8, 26, 1.6),
      ],
      T.violet,
    ),
    ...shine(10.4, 35.4, 2.6, 1.3, -22),
    ...shine(32.2, 31.2, 2.6, 1.3, -22),
    ...stroke(line([19, 11.4], [38, 7.4]), T.violet.light, 1.4),
  ],
  sweet: [
    ...solid(
      poly(
        [
          [9.4, 27],
          [38.6, 27],
          [34.4, 44.4],
          [13.6, 44.4],
        ],
        3,
      ),
      T.tan,
    ),
    ...inside(
      poly(
        [
          [9.4, 27],
          [38.6, 27],
          [34.4, 44.4],
          [13.6, 44.4],
        ],
        3,
      ),
      stroke(line([16, 27], [18, 46]) + line([24, 27], [24, 46]) + line([32, 27], [30, 46]), T.tan.rim, 1.7, 0.6),
    ),
    ...solid(
      twin(24, [
        [24, 7.6],
        [31, 10],
        [32.4, 15.4],
        [38.4, 18],
        [38.6, 23],
        [42.6, 26.4],
        [40, 31],
        [33, 31.6],
        [24, 32],
      ]),
      T.pink,
      { depth: 3 },
    ),
    ...stroke('M15.6 17.4Q24 21.4 32.4 16.4M10.4 25.8Q24 30.6 37.8 24.6', T.pink.shade, 1.8),
    ...stroke(line([15.4, 22.8], [17.4, 21.6]), '#fff3d9', 1.9),
    ...stroke(line([27, 23.4], [29, 24.4]), '#ffe066', 1.9),
    ...stroke(line([22, 13.4], [23.8, 12.4]), '#8fe0d6', 1.9),
    ...stroke(line([34.6, 27.6], [36, 26]), '#8fe0d6', 1.9),
    ...solid(oval(25, 6.4, 4.2), T.red, { rim: 1.8 }),
    ...shine(23.6, 5, 1.2, 0.8),
  ],
  dream: [
    ...solid(moon, T.lilac, { depth: 3.2 }),
    ...stroke(arc(16.4, 23.4, 2.6, 20, 160), T.lilac.rim, 1.8),
    ...fill(oval(14, 30.4, 2.4, 1.5), '#f7a6c4', 0.8),
    ...shine(14.4, 13.8, 1.7, 3.4, 36),
    ...solid(star(36, 15.6, 7.4, 3.7, 5, 1.6), T.lemon, { rim: 1.8, depth: 1.6 }),
    ...solid(star(33.4, 28, 3.8, 1.9, 5, 1), T.lemon, { rim: 1.5, depth: 0.8 }),
  ],
  shine: [
    ...solid(star(24, 24, 21.8, 14.4, 10, 3.4), T.honey, { depth: 2 }),
    ...solid(oval(24, 24, 12.4), T.lemon, { depth: 2.6 }),
    ...fill(oval(19.8, 23, 1.35, 1.8), '#6b3a0c'),
    ...fill(oval(28.2, 23, 1.35, 1.8), '#6b3a0c'),
    ...stroke('M21.2 27.2Q24 30 26.8 27.2', '#6b3a0c', 1.7),
    ...shine(18.4, 16.8, 2.4, 1.3),
  ],
  play: [
    ...cord(line([24, 4.4], [24, 14]), T.brass, 4),
    ...solid(topBody, T.red, { depth: 3.2 }),
    ...inside(topBody, [
      ...fill('M0 23.6Q24 34.6 48 23.6V48H0Z', T.teal.base),
      ...stroke('M0 23.6Q24 34.6 48 23.6', '#fff3d9', 3.6),
      ...fill('M30 48V34Q40 30 46 20V48Z', T.teal.shade),
    ]),
    ...stroke(topBody, '#5d1f3a', 2.1),
    ...solid(oval(24, 14.6, 7.6, 2.9), T.lemon, { rim: 1.8, depth: 1.4 }),
    ...shine(11.8, 20.4, 3, 1.2, -16),
  ],
} satisfies Record<ElementId, Drawing>;
