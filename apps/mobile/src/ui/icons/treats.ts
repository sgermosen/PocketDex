/** The sixteen favourite treats. */
import type { Drawing } from './draw.ts';
import {
  blob,
  box,
  cord,
  curve,
  fill,
  inside,
  joined,
  leaf,
  oval,
  poly,
  scallop,
  shine,
  solid,
  star,
  stroke,
  T,
  tone,
  twin,
} from './draw.ts';

const steam = (x: number, y: number): Drawing =>
  stroke(`M${x} ${y}Q${x - 3} ${y - 2.6} ${x} ${y - 5.2}T${x} ${y - 10.4}`, '#b7a7c4', 2.2);

const toast =
  'M10.4 20.6C4.4 18.4 5 9.4 12.4 8.4C18 6.4 30 6.4 35.6 8.4C43 9.4 43.6 18.4 37.6 20.6V37.4Q37.6 42 33 42H15Q10.4 42 10.4 37.4Z';
const berry = oval(24, 26.6, 16.6, 16);
const cup = 'M9 17H35.4L33.6 38.6Q33 43.4 28.4 43.4H16Q11.4 43.4 10.8 38.6Z';
const lemon =
  'M4.6 27.4C7 25.6 7.4 23.4 9.6 19.6C14.4 11.4 25.8 9.6 33.4 13.8C37.4 16 39.8 15.4 43 14.4C43.6 17.8 41.6 20 41.4 24.4C41 34.2 31.4 40.4 21.6 38.4C14.6 37 11 34.6 6.4 33.6Z';
const slice = 'M5 19.6C7.6 34.4 16.6 42.6 25.8 42.4C35 42.2 41.6 34 43 19.6C31.4 25.4 16.6 25.4 5 19.6Z';
const mint = 'M41.6 5.6C44.6 22.4 38.6 37.4 24.4 39.6C16.4 40.8 9 35.6 9.2 27C9.6 14 24.2 6 41.6 5.6Z';
const bread =
  'M8.4 16.4C4.6 13 7.4 7.4 12.6 7.8C18.4 5.6 29.6 5.6 35.4 7.8C40.6 7.4 43.4 13 39.6 16.4V33.4Q39.6 36.6 36.4 36.6H11.6Q8.4 36.6 8.4 33.4Z';
const rice = poly(
  [
    [24, 4.6],
    [44.6, 40.6],
    [3.4, 40.6],
  ],
  13,
);
const strawberry = twin(24, [
  [24, 13.4],
  [33.6, 12.2],
  [40.8, 19],
  [38.4, 30],
  [30.6, 40],
  [24, 44.6],
]);
const cheese =
  'M27.4 4.4C14.8 3.4 4.6 12.4 4.8 24.6C5 36.4 14 44 25.2 43.6C34.4 43.2 41.4 37.2 43.2 29.4C39 31.4 36.4 30.6 34.8 28C32 29 29 27.4 28.4 24.4C25.2 23.4 23.8 20.6 25 17.4C22.4 14.4 23.2 8.4 27.4 4.4Z';
const kernelTone = tone('#ffd34f', { shade: '#f2ab2c', rim: '#9c5f0e' });

const popcornPuff = (x: number, y: number, r: number): string => scallop(x, y, r, 5, r * 0.18, 20);

export const treatIcons = {
  marshmallow: [
    ...solid('M7.6 15V34Q7.6 42.6 24 42.6T40.4 34V15Z', T.white, { depth: 3.4 }),
    ...solid(oval(24, 14.6, 16.4, 8.4), T.white, { depth: 1.6 }),
    ...fill(oval(16.6, 28.4, 1.9, 2.3), '#2b2540'),
    ...fill(oval(31.4, 28.4, 1.9, 2.3), '#2b2540'),
    ...stroke('M20.6 31.8Q24 35 27.4 31.8', '#2b2540', 2),
    ...fill(oval(12.8, 32.8, 2.6, 1.7), '#f9a8bd'),
    ...fill(oval(35.2, 32.8, 2.6, 1.7), '#f9a8bd'),
  ],
  'honey-toast': [
    ...solid(toast, T.tan, { depth: 3 }),
    ...inside(
      toast,
      fill(
        'M14 20.6C9 18 9.4 12.4 14.6 12C20 10.4 28 10.4 33.4 12C38.6 12.4 39 18 34 20.6V35.6Q34 38.4 31 38.4H17Q14 38.4 14 35.6Z',
        '#f7dba4',
      ),
    ),
    ...solid(
      'M13.4 14C18.6 11 30 11 34.6 14C37.4 16.4 36 19.6 33.6 20.6V27Q33.4 30.4 30.8 30.4T28 27.4V24.6Q27.6 22.4 25.6 22.6T23.6 25V32.4Q23.4 35.6 20.8 35.6T18.2 32.4V24Q18 21 14.8 20.4C11.4 19 11 16 13.4 14Z',
      T.honey,
      { rim: 1.7, depth: 2 },
    ),
    ...shine(18.6, 15.4, 3.4, 1.2, -10),
    ...stroke(toast, T.tan.rim, 2.1),
  ],
  blueberry: [
    ...solid(leaf(31, 13, 45.4, 8.4, 5.4), T.leaf, { rim: 1.8, depth: 1.8 }),
    ...solid(berry, T.navy, { depth: 4 }),
    ...solid(star(23, 17.4, 8.4, 4.6, 5, 1.6), tone('#2f3a78', { rim: '#171c47' }), { rim: 1.8, depth: 1.4 }),
    ...fill(oval(23, 17.6, 2.4, 1.8), '#171c47'),
    ...shine(12.8, 26, 2, 4.4, 14, 0.75),
  ],
  popcorn: [
    ...joined(
      [
        popcornPuff(15.6, 13.4, 6.6),
        popcornPuff(32.6, 13.4, 6.6),
        popcornPuff(24, 9.8, 7),
        popcornPuff(10.6, 18.6, 4.4),
        popcornPuff(37.6, 18.6, 4.4),
        popcornPuff(24, 18, 7),
      ],
      tone('#fff0c2', { shade: '#f5cf79', light: '#ffffff', rim: '#a8762b' }),
      { depth: 1.8 },
    ),
    ...solid(
      poly(
        [
          [8, 20],
          [40, 20],
          [35.6, 44],
          [12.4, 44],
        ],
        2.4,
      ),
      T.white,
    ),
    ...inside(
      poly(
        [
          [8, 20],
          [40, 20],
          [35.6, 44],
          [12.4, 44],
        ],
        2.4,
      ),
      [
        ...fill('M6 18H13.4L16.8 46H11Z', T.red.base),
        ...fill('M20.4 18H27.6L26.6 46H21.4Z', T.red.base),
        ...fill('M34.6 18H42L37 46H31.2Z', T.red.shade),
      ],
    ),
    ...stroke(
      poly(
        [
          [8, 20],
          [40, 20],
          [35.6, 44],
          [12.4, 44],
        ],
        2.4,
      ),
      '#7d1f3a',
      2.1,
    ),
  ],
  'warm-milk': [
    ...steam(17, 13.4),
    ...steam(26.6, 12),
    ...cord('M34 22.4H37.4A6 6 0 0 1 37.4 34.8H33', T.coral, 3.8),
    ...solid(cup, T.coral, { depth: 3.4 }),
    ...inside(cup, fill('M4 27.4H42V32H4Z', '#ffe7c7')),
    ...stroke(cup, T.coral.rim, 2.1),
    ...solid(oval(22.2, 17.4, 13.4, 3.8), T.white, { rim: 1.9, depth: 1.2 }),
    ...solid(
      `M22.2 40.2${''}C20.4 38.6 17.6 37 17.6 34.6C17.6 32.6 20.6 32 22.2 34C23.8 32 26.8 32.6 26.8 34.6C26.8 37 24 38.6 22.2 40.2Z`,
      T.white,
      { rim: 0, depth: 0.8 },
    ),
  ],
  'lemon-drop': [
    ...solid(lemon, T.lemon, { depth: 3.6 }),
    ...solid(leaf(28, 12.4, 41, 3.6, 4.6), T.leaf, { rim: 1.8, depth: 1.6 }),
    ...shine(17.4, 18.6, 4.6, 1.7, -32),
    ...fill(oval(30.6, 30.6, 0.9), T.lemon.shade),
    ...fill(oval(26.6, 33.6, 0.9), T.lemon.shade),
    ...fill(oval(33.8, 26, 0.9), T.lemon.shade),
    ...fill(oval(21.4, 32, 0.9), T.lemon.shade),
  ],
  'apple-slice': [
    ...solid(slice, tone('#fff2c4', { shade: '#f3d98c', rim: '#a5252f' }), { depth: 2.6 }),
    ...inside(slice, stroke('M5 19.6C7.6 34.4 16.6 42.6 25.8 42.4C35 42.2 41.6 34 43 19.6', T.red.base, 9)),
    ...inside(slice, stroke('M8 30C12 39 19 44 26 44', T.red.light, 2, 0.8)),
    ...stroke(slice, '#8c1f33', 2.1),
    ...solid(leaf(20.6, 26.2, 21.8, 33.2, 3), T.cocoa, { rim: 0, depth: 0.8 }),
    ...solid(leaf(28.4, 26.2, 27.2, 33.2, 3), T.cocoa, { rim: 0, depth: 0.8 }),
    ...cord(
      curve([
        [24, 20],
        [24.4, 14],
        [27, 9.4],
      ]),
      T.wood,
      2.2,
    ),
    ...solid(leaf(26, 13.6, 39.4, 7.4, 4.6), T.leaf, { rim: 1.8, depth: 1.6 }),
  ],
  'cinnamon-star': [
    ...solid(star(24, 25.4, 21.4, 12.4, 6, 5), T.wood, { depth: 3 }),
    ...solid(star(24, 24.6, 15.6, 9, 6, 4), T.white, { rim: 0, depth: 1.6 }),
    ...fill(oval(24, 14.8, 1.3), '#d79c5e'),
    ...fill(oval(31.4, 21, 1.3), '#d79c5e'),
    ...fill(oval(29.2, 30.6, 1.3), '#d79c5e'),
    ...fill(oval(18, 31, 1.3), '#d79c5e'),
    ...fill(oval(16, 21.4, 1.3), '#d79c5e'),
    ...fill(oval(24, 24.6, 1.5), '#d79c5e'),
  ],
  'mint-leaf': [
    ...cord(
      curve([
        [4.6, 43.6],
        [10.6, 36.6],
        [17, 30],
      ]),
      T.pine,
      2.8,
    ),
    ...solid(mint, tone('#54c78f', { rim: '#17644f' }), { depth: 3.6 }),
    ...stroke(
      curve([
        [11, 36.4],
        [20, 26.6],
        [36, 10.6],
      ]),
      '#2c9a70',
      2.2,
    ),
    ...stroke('M20 26.6L18.4 17.4M20 26.6L29.6 28.6M27.4 19.4L26.6 11.8M27.4 19.4L36 21', '#2c9a70', 1.7),
    ...shine(15.4, 20.6, 1.5, 3.2, 38, 0.7),
  ],
  'jam-sandwich': [
    ...solid('M12 20.4H43.4V38Q43.4 41.6 39.8 41.6H15.6Q12 41.6 12 38Z', T.tan, { depth: 2.4 }),
    ...solid(
      blob([
        [9, 32],
        [12, 14],
        [40.6, 14],
        [42.2, 34],
        [36.6, 39.4],
        [31, 37],
        [26, 40.4],
        [20, 37.4],
        [14, 39],
      ]),
      T.berry,
      { rim: 1.9 },
    ),
    ...solid(bread, T.tan, { depth: 2.4 }),
    ...fill(
      'M12 16.6C8.8 14 10.6 11 14 11.2C20 9.4 28 9.4 34 11.2C37.4 11 39.2 14 36 16.6V31.2Q36 33 34.2 33H13.8Q12 33 12 31.2Z',
      '#fbe6bd',
    ),
    ...solid(
      'M24 30C21 27.4 16.8 24.8 16.8 20.8C16.8 17.4 21.6 16.4 24 19.8C26.4 16.4 31.2 17.4 31.2 20.8C31.2 24.8 27 27.4 24 30Z',
      T.berry,
      { rim: 0, depth: 1.4 },
    ),
  ],
  'rice-ball': [
    ...solid(rice, T.white, { depth: 3.4 }),
    ...inside(rice, fill(box(15.4, 27.6, 17.2, 18, 1.6), '#2f3f4f')),
    ...inside(rice, fill(box(27.6, 27.6, 5, 18, 1.6), '#22303d')),
    ...stroke(rice, T.white.rim, 2.1),
    ...fill(oval(19, 19.8, 1.5, 1.9), '#2b2540'),
    ...fill(oval(29, 19.8, 1.5, 1.9), '#2b2540'),
    ...stroke('M22 22.6Q24 24.6 26 22.6', '#2b2540', 1.7),
    ...fill(oval(15.6, 23.4, 2, 1.3), '#f9a8bd'),
    ...fill(oval(32.4, 23.4, 2, 1.3), '#f9a8bd'),
  ],
  'mango-cube': [
    ...solid(
      'M4.6 28C5.4 14 14.4 6.6 26 7C37.4 7.4 44 15 43.6 24.4C43 35 35.4 41.6 24.6 41.4C13.4 41.4 4.4 37 4.6 28Z',
      T.orange,
      { depth: 3.4 },
    ),
    ...inside(
      'M4.6 28C5.4 14 14.4 6.6 26 7C37.4 7.4 44 15 43.6 24.4C43 35 35.4 41.6 24.6 41.4C13.4 41.4 4.4 37 4.6 28Z',
      [
        ...fill(
          'M8.4 27.6C9.2 16 17 10.4 26 10.8C35 11 40.4 17 40 24.4C39.6 33 33.4 38 24.6 37.8C15 37.8 8.2 34.4 8.4 27.6Z',
          '#ffc94a',
        ),
        ...stroke('M18 4L13.6 44M27.8 4L23.6 46M37 6L33.4 44M4 19.6L44 16.6M2 29.6L46 26.4', '#ef8a1f', 2.4),
      ],
    ),
    ...stroke(
      'M4.6 28C5.4 14 14.4 6.6 26 7C37.4 7.4 44 15 43.6 24.4C43 35 35.4 41.6 24.6 41.4C13.4 41.4 4.4 37 4.6 28Z',
      '#a64a12',
      2.1,
    ),
    ...solid(leaf(31, 9, 44.6, 3.6, 4), T.leaf, { rim: 1.7, depth: 1.4 }),
    ...shine(12.8, 17, 1.4, 2.8, 36),
  ],
  strawberry: [
    ...solid(strawberry, T.red, { depth: 3.8 }),
    ...[
      [16, 23],
      [24, 21.6],
      [32, 23],
      [12.6, 28.4],
      [20, 29.6],
      [28, 29.6],
      [35, 28.6],
      [24, 36.4],
      [17.6, 35],
      [30.4, 35],
    ].flatMap(([x, y]) => fill(oval(x!, y!, 0.95, 1.45), '#ffe08a')),
    ...cord(
      curve([
        [24, 12],
        [24.6, 7.6],
        [28, 4.4],
      ]),
      T.leaf,
      2.4,
    ),
    ...solid(star(24, 13.4, 12.6, 5.4, 6, 2.4), T.leaf, { rim: 1.9, depth: 1.8 }),
    ...shine(12.4, 21, 1.4, 2.6, 22),
  ],
  'cheese-moon': [
    ...solid(cheese, T.lemon, { depth: 3.6 }),
    ...solid(oval(13.4, 21.6, 3.4, 3), tone('#f4b93a', { rim: '#c3831b' }), { rim: 1.2, depth: 0 }),
    ...solid(oval(20.4, 33.6, 4, 3.4), tone('#f4b93a', { rim: '#c3831b' }), { rim: 1.2, depth: 0 }),
    ...solid(oval(30.6, 35.6, 2, 1.7), tone('#f4b93a', { rim: '#c3831b' }), { rim: 1.1, depth: 0 }),
    ...solid(oval(18, 12.4, 2, 1.7), tone('#f4b93a', { rim: '#c3831b' }), { rim: 1.1, depth: 0 }),
    ...shine(9.8, 28.4, 1.2, 2.8, 4),
  ],
  'corn-cake': [
    ...solid(oval(24, 32.4, 20.4, 10.4), T.tan, { depth: 3 }),
    ...solid(oval(24, 25.4, 20.4, 10.4), T.honey, { depth: 3 }),
    ...solid(oval(24, 18, 19.4, 9.8), kernelTone, { depth: 2.6 }),
    ...fill(oval(16.4, 16.4, 3, 1.5), '#fff0b0'),
    ...solid('M17.6 13.6L27.4 10.6L32.6 15L23 18.6Z', tone('#fff1a8', { shade: '#ffd96a', rim: '#a8690f' }), {
      rim: 1.6,
      depth: 1.4,
    }),
    ...fill(oval(34.4, 20.4, 1.4, 0.8), '#e89a24'),
    ...fill(oval(13.6, 21.4, 1.4, 0.8), '#e89a24'),
    ...fill(oval(26, 23.6, 1.4, 0.8), '#e89a24'),
  ],
  'cocoa-drop': [
    ...solid(oval(24, 20.6, 14.6, 14.8), T.cocoa, { depth: 3.8 }),
    ...inside(
      oval(24, 20.6, 14.6, 14.8),
      stroke('M9 18.4L16.4 9.4L18.8 19.4L26 7.6L28.6 18.4L35.6 9.8L38.6 20.6', '#ffe9c9', 2.6),
    ),
    ...stroke(oval(24, 20.6, 14.6, 14.8), T.cocoa.rim, 2.1),
    ...solid(
      'M4.6 24.4L9.4 27.6L13.6 24.6L18.8 28L24 24.8L29.2 28L34.4 24.6L38.6 27.6L43.4 24.4L37.4 42.6Q24 46.4 10.6 42.6Z',
      T.honey,
      { depth: 2.8 },
    ),
    ...stroke('M9.4 27.6L13.6 42M18.8 28L20.4 43.6M29.2 28L27.6 43.6M38.6 27.6L34.4 42', T.honey.rim, 1.5, 0.55),
    ...shine(14.6, 14.4, 1.4, 2.8, 38, 0.7),
  ],
} satisfies Record<string, Drawing>;
