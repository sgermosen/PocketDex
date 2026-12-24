/** Things in the backpack that are not treats: lights, seeds, helpers, keepsakes, baskets. */
import type { Drawing } from './draw.ts';
import {
  arc,
  blob,
  box,
  cord,
  curve,
  drop,
  fill,
  heart,
  inside,
  leaf,
  line,
  oval,
  place,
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
import { flame, peg, spark } from './places.ts';
import { treatIcons } from './treats.ts';

const INK = '#2b2540';
const GLASS = tone('#d9f1f7', { shade: '#b3dfeb', light: '#ffffff', rim: '#3f7f99' });
const glow = (x: number, y: number, r: number): Drawing => [
  ...fill(oval(x, y, r * 2), '#ffe58a', 0.5),
  ...solid(oval(x, y, r), T.honey, { rim: 1.2, depth: 0.7 }),
];
const eyes = (x: number, y: number, gap = 4, r = 1.3): Drawing => [
  ...fill(oval(x - gap, y, r, r * 1.25), INK),
  ...fill(oval(x + gap, y, r, r * 1.25), INK),
  ...stroke(`M${x - gap * 0.45} ${y + gap * 0.5}Q${x} ${y + gap} ${x + gap * 0.45} ${y + gap * 0.5}`, INK, r * 1.15),
];
const dozing = (x: number, y: number, gap = 4, r = 1.3): Drawing =>
  stroke(
    `M${x - gap - r * 1.2} ${y}q${r * 1.2} ${r * 1.4} ${r * 2.4} 0M${x + gap - r * 1.2} ${y}q${r * 1.2} ${r * 1.4} ${r * 2.4} 0M${x - r} ${y + gap * 0.7}q${r} ${r} ${r * 2} 0`,
    INK,
    r * 1.2,
  );

const jar = box(8, 11.4, 32, 33, [7, 9]);
const bottle =
  'M19 9H29V15.4C29.4 19.6 39 21 39 29.4V39Q39 44.6 33.4 44.6H14.6Q9 44.6 9 39V29.4C9 21 18.6 19.6 19 15.4Z';
const seed = (top: number, r: number, bottom: number): string => drop(24, top, r, bottom);
const cloud = blob([
  [4.6, 33],
  [6.6, 25],
  [14, 23.6],
  [18.4, 17.6],
  [28, 17],
  [33.4, 23],
  [40.6, 23.4],
  [44, 31],
  [40.6, 38.6],
  [24, 40.6],
  [8, 39.4],
]);
const blanket = poly(
  [
    [24, 6.4],
    [45, 21.4],
    [24, 38.4],
    [3, 21.4],
  ],
  3,
);
const crownBand = 'M6.6 17.4L14.4 25.4L24 12.4L33.6 25.4L41.4 17.4L38.6 38.4Q24 43 9.4 38.4Z';
const ticket =
  'M6.4 12H41.6Q44 12 44 14.4V19.4Q39.6 20 39.6 24T44 28.6V33.6Q44 36 41.6 36H6.4Q4 36 4 33.6V28.6Q8.4 28 8.4 24T4 19.4V14.4Q4 12 6.4 12Z';
const mitten =
  'M13.4 29.4V16C13.4 8.4 18 4.4 24.4 4.4S35 8.4 35.4 15.4C36.6 13 39.4 12 41.8 13.6C44.6 15.6 44.2 19 42.6 21.6C40.6 25 37 27 35.4 29.4Z';
const basketBody = 'M5.4 25H42.6L39 41.4Q38.4 44.4 35.4 44.4H12.6Q9.6 44.4 9 41.4Z';

const basket = (things: Drawing): Drawing => [
  ...cord('M9 26C9 2.6 39 2.6 39 26', T.wood, 3),
  ...things,
  ...solid(basketBody, T.tan, { depth: 3 }),
  ...inside(
    basketBody,
    stroke(
      'M4 31.4H44M5 37.6H43M12.4 26V31.4M20 26V31.4M27.8 26V31.4M35.4 26V31.4M16.2 31.4V37.6M24 31.4V37.6M31.8 31.4V37.6M12.4 37.6V45M20 37.6V45M27.8 37.6V45M35.4 37.6V45',
      T.tan.rim,
      1.4,
      0.55,
    ),
  ),
  ...solid(box(3.6, 22, 40.8, 6.4, 3), T.sand, { depth: 1.6 }),
];

const potShape = 'M8 19.4H40L36.8 38.6Q36 44.6 30.4 44.6H17.6Q12 44.6 11.2 38.6Z';
const patchHeart = heart(24, 26, 38, 34);

export const toolIcons = {
  'firefly-jar': [
    ...solid(jar, GLASS, { depth: 3 }),
    ...glow(16.6, 23, 2.6),
    ...glow(30.4, 20, 2.2),
    ...glow(25, 31.4, 3),
    ...glow(14.6, 36.6, 2),
    ...glow(33.6, 35.6, 2.4),
    ...stroke('M12.6 20V33', '#ffffff', 2.6, 0.9),
    ...solid(box(10, 4.4, 28, 8.6, 3), T.brass, { depth: 2 }),
    ...stroke('M15 8.6H33', T.brass.rim, 1.3, 0.5),
  ],
  'sun-bottle': [
    ...solid(bottle, GLASS, { depth: 3 }),
    ...inside(bottle, fill('M0 25.4Q12 22.4 24 25.4T48 25.4V48H0Z', '#ffd98c')),
    ...stroke(bottle, GLASS.rim, 2.1),
    ...solid(star(24, 33, 9.6, 6.6, 9, 1.6), T.orange, { rim: 1.5, depth: 1 }),
    ...solid(oval(24, 33, 5.6), T.lemon, { rim: 1.3, depth: 1 }),
    ...eyes(24, 32.6, 2, 0.75),
    ...stroke('M13 29.4V37.6', '#ffffff', 2.4, 0.9),
    ...solid(box(18, 3, 12, 8, 2.6), T.tan, { depth: 1.6 }),
  ],
  'seed-small': [
    ...solid(seed(9.4, 13.6, 44), tone('#c8d977', { rim: '#5d6f22' }), { depth: 3.2 }),
    ...stroke('M24 14Q18.6 24 18.8 41M24 14Q29.4 24 29.2 41', '#a3b84f', 1.6),
    ...dozing(24, 30, 4.4, 1.5),
    ...solid(leaf(24.4, 11, 38, 3.6, 4.6), T.leaf, { rim: 1.8, depth: 1.4 }),
    ...solid(leaf(23.6, 11, 12.6, 5, 4), T.leaf, { rim: 1.8, depth: 1.4 }),
    ...shine(14.8, 28, 1.3, 3, 14, 0.7),
  ],
  'seed-bright': [
    ...solid(seed(5.6, 15.6, 44.6), tone('#6fd0e8', { rim: '#1a6d92' }), { depth: 3.6 }),
    ...inside(seed(5.6, 15.6, 44.6), [
      ...fill('M4 34.4Q12 30 18 34.4T30 34.4T44 33V50H4Z', '#ff9ec1'),
      ...stroke('M4 34.4Q12 30 18 34.4T30 34.4T44 33', '#fff3d9', 2),
    ]),
    ...stroke(seed(5.6, 15.6, 44.6), '#1a6d92', 2.1),
    ...dozing(24, 25.4, 4.6, 1.5),
    ...spark(35.4, 10.6, 5, '#fff3b0'),
    ...spark(10.4, 13.4, 3.8, '#fff3b0'),
    ...shine(15.4, 23, 1.4, 3, 18, 0.8),
  ],
  'seed-grand': [
    ...solid(seed(3, 17, 45), T.indigo, { depth: 4 }),
    ...inside(seed(3, 17, 45), [
      ...fill('M2 35.4Q24 42.6 46 35.4V50H2Z', '#ffc23d'),
      ...stroke('M2 35.4Q24 42.6 46 35.4', '#a3590f', 1.6),
      ...solid(star(13.6, 29.6, 3, 1.4, 5, 0.6), T.lemon, { rim: 0, depth: 0 }),
      ...solid(star(35, 24.6, 3.2, 1.5, 5, 0.6), T.lemon, { rim: 0, depth: 0 }),
      ...solid(star(24, 13, 3.4, 1.6, 5, 0.6), T.lemon, { rim: 0, depth: 0 }),
    ]),
    ...stroke(seed(3, 17, 45), T.indigo.rim, 2.1),
    ...stroke('M17.4 26.4q2 2.2 4 0M27 26.4q2 2.2 4 0M22.6 30q1.4 1.4 2.8 0', '#fff3d9', 1.8),
    ...solid(star(24, 41, 4.4, 2.2, 5, 0.8), T.white, { rim: 1.3, depth: 0.8 }),
  ],
  'picnic-blanket': [
    ...solid(
      poly(
        [
          [24, 11.4],
          [45, 26.4],
          [24, 43.4],
          [3, 26.4],
        ],
        3,
      ),
      tone('#c23a38', { rim: '#75191f' }),
      { depth: 0 },
    ),
    ...solid(blanket, T.white, { depth: 0 }),
    ...inside(blanket, [
      ...stroke('M-3 26L24 4.6M4 31.4L31 10M11 36.6L38 15M18 42L45 20.4', T.red.base, 3.8, 0.8),
      ...stroke('M51 26L24 4.6M44 31.4L17 10M37 36.6L10 15M30 42L3 20.4', T.red.base, 3.8, 0.8),
    ]),
    ...stroke(blanket, T.red.rim, 2.1),
    ...place(treatIcons.strawberry, 17, 18.6, 17, -16),
    ...place(treatIcons['jam-sandwich'], 31, 20.6, 17, 8),
  ],
  'story-lamp': [
    ...fill('M10 25L2.6 44H45.4L38 25Z', '#fff0b0', 0.75),
    ...cord(line([24, 24], [24, 38]), T.brass, 3.2),
    ...solid('M14.4 38.4Q24 34.4 33.6 38.4L35 42Q35.6 44.6 33 44.6H15Q12.4 44.6 13 42Z', T.brass, { depth: 1.8 }),
    ...solid(
      'M16.4 4.4H31.6Q33.6 4.4 34.4 6.4L41.6 24Q42.6 26.8 39.6 26.8H8.4Q5.4 26.8 6.4 24L13.6 6.4Q14.4 4.4 16.4 4.4Z',
      T.berry,
      { depth: 3 },
    ),
    ...solid(star(18.4, 16.6, 4.6, 2.2, 5, 0.9), T.lemon, { rim: 1.3, depth: 0 }),
    ...solid(star(30, 12.4, 3.4, 1.6, 5, 0.7), T.lemon, { rim: 1.2, depth: 0 }),
    ...solid(star(30.6, 21, 2.6, 1.2, 5, 0.5), T.lemon, { rim: 1.1, depth: 0 }),
  ],
  'silver-thimble': [
    ...solid('M14.6 13.4C15.4 6.6 19 4.6 24 4.6S32.6 6.6 33.4 13.4L36.4 35H11.6Z', T.steel, { depth: 3.4 }),
    ...[
      [20, 12],
      [26, 12],
      [18.4, 17.4],
      [24.4, 17.4],
      [30, 17.4],
      [18, 23],
      [24, 23],
      [30, 23],
    ].flatMap(([x, y]) => fill(oval(x!, y!, 1.3), '#7f8db3')),
    ...solid('M9.6 29.6H38.4L39.4 39Q24 46.6 8.6 39Z', T.steel, { depth: 2.4 }),
    ...solid(heart(24, 36.4, 7.6, 7), T.red, { rim: 1.4, depth: 0.8 }),
    ...stroke('M17 9.4L14.8 25', '#ffffff', 2, 0.9),
  ],
  'looking-glass': [
    ...cord(line([31.4, 31.4], [42, 42]), T.wood, 5.4),
    ...solid(oval(20.4, 20.4, 16.4), T.brass, { depth: 2.4 }),
    ...solid(oval(20.4, 20.4, 11.8), GLASS, { rim: 1.8, depth: 2 }),
    ...fill(oval(16.8, 21.4, 1.6, 2), INK),
    ...fill(oval(24.4, 21.4, 1.6, 2), INK),
    ...stroke('M18.6 25.2Q20.6 27.2 22.6 25.2', INK, 1.7),
    ...stroke(arc(20.4, 20.4, 8.8, 196, 246), '#ffffff', 2.4, 0.95),
  ],
  'memory-lantern': [
    ...stroke(arc(24, 8.4, 4.6, 180, 360), T.violet.rim, 2.4),
    ...solid(box(15.6, 8, 16.8, 5, 2.2), T.brass, { rim: 1.7, depth: 1.2 }),
    ...solid('M14 13H34C41.6 17.4 41.6 33.4 34 38H14C6.4 33.4 6.4 17.4 14 13Z', T.lilac, { depth: 3.2 }),
    ...stroke('M17.4 13.4C13.4 19 13.4 32 17.4 37.6M30.6 13.4C34.6 19 34.6 32 30.6 37.6', T.lilac.rim, 1.4, 0.5),
    ...solid(heart(24, 25.6, 13, 12), T.honey, { rim: 1.7, depth: 1.6 }),
    ...solid(box(15.6, 37.4, 16.8, 4.6, 2.2), T.brass, { rim: 1.7, depth: 1.2 }),
    ...cord(line([24, 42.4], [24, 45.6]), T.berry, 2),
    ...shine(12.4, 21, 1.2, 3, 12),
  ],
  'cloud-ride': [
    ...solid('M12 21C11 13.4 16 11.4 24 11.4S37 13.4 36 21Q24 27 12 21Z', T.coral, { depth: 2.2 }),
    ...stroke('M17.4 12.6L16.4 22.4M24 11.6V23.6M30.6 12.6L31.6 22.4', '#ffd9c4', 2),
    ...solid(cloud, tone('#ffffff', { shade: '#cfe3f6', rim: '#4b86b5' }), { depth: 3.6 }),
    ...eyes(24, 29, 5, 1.6),
    ...fill(oval(14, 32.6, 2.8, 1.8), '#f9a8bd'),
    ...fill(oval(34, 32.6, 2.8, 1.8), '#f9a8bd'),
    ...stroke('M4 9.4H11M37 6.4H43.6M40.6 11.4H45.4', '#4b86b5', 2.3),
  ],
  'lantern-key': [
    ...solid('M21.4 22H26.6V43Q26.6 45.6 24 45.6T21.4 43Z', T.brass, { depth: 1.4 }),
    ...solid('M25.6 31.4H34V35.6H31.6V37.4H25.6Z', T.brass, { depth: 1 }),
    ...solid('M25.6 39H32.4V43H25.6Z', T.brass, { depth: 1 }),
    ...solid(
      twin(24, [
        [24, 2.8],
        [31.4, 5],
        [36, 13.6],
        [32, 22.4],
        [24, 25.4],
      ]),
      T.brass,
      { depth: 2.4 },
    ),
    ...solid(oval(24, 14.2, 7.4), tone('#ffe9a6', { shade: '#ffcf62', light: '#ffffff', rim: '#83500f' }), {
      rim: 1.7,
      depth: 1,
    }),
    ...flame(24, 7.6, 3.8, 19.6),
  ],

  // ------------------------------------------------------------ keepsakes, one from every globe
  'moon-button': [
    ...solid(oval(24, 24, 20), T.indigo, { depth: 3.8 }),
    ...stroke(oval(24, 24, 15.2), '#8f96e0', 1.7, 0.8),
    ...solid(
      'M27 11.4C18.4 10.6 12.4 16.4 12.4 24S18.4 37.4 27 36.6C21.8 33.6 19.6 29.4 19.6 24S21.8 14.4 27 11.4Z',
      T.lemon,
      { rim: 1.7, depth: 1.6 },
    ),
    ...fill(oval(30.4, 19.4, 2.5), '#1d1f55'),
    ...fill(oval(30.4, 28.6, 2.5), '#1d1f55'),
    ...stroke(arc(24, 24, 17.8, 200, 242), '#ffffff', 2.2, 0.7),
  ],
  'acorn-crown': [
    ...solid(crownBand, T.leaf, { depth: 3 }),
    ...stroke('M11 32.6Q24 36.4 37 32.6', T.lemon.base, 2.2),
    ...[
      [6.8, 13],
      [24, 8.4],
      [41.2, 13],
    ].flatMap(([x, y]) => [
      ...solid(
        `M${x! - 4.2} ${y}Q${x! - 4} ${y! - 6.4} ${x! - 0.4} ${y! - 8}Q${x! + 4} ${y! - 6.4} ${x! + 4.2} ${y}Z`,
        T.tan,
        { rim: 1.7, depth: 1.4 },
      ),
      ...solid(
        `M${x! - 5.4} ${y! - 1.4}Q${x} ${y! - 3.4} ${x! + 5.4} ${y! - 1.4}Q${x! + 4.6} ${y! + 5} ${x} ${y! + 5.2}Q${x! - 4.6} ${y! + 5} ${x! - 5.4} ${y! - 1.4}Z`,
        T.cocoa,
        { rim: 1.7, depth: 1.2 },
      ),
    ]),
  ],
  'river-pearl': [
    ...solid('M4.4 24.6C6 12 14 6 24 6S42 12 43.6 24.6Q24 32 4.4 24.6Z', T.blush, { depth: 2.6 }),
    ...stroke('M24 7V24M14.6 9.4L18.4 24M33.4 9.4L29.6 24M8.4 15L13.4 25M39.6 15L34.6 25', T.blush.rim, 1.4, 0.45),
    ...solid('M4.4 26.6C5.4 37.4 13.6 43.6 24 43.6S42.6 37.4 43.6 26.6Q24 20 4.4 26.6Z', T.blush, { depth: 3 }),
    ...stroke('M24 42V34M15 40L18.6 33M33 40L29.4 33', T.blush.rim, 1.4, 0.45),
    ...solid(oval(24, 27, 8.6), tone('#eef7ff', { shade: '#b9d8f2', light: '#ffffff', rim: '#4d85b3' }), {
      depth: 2.6,
    }),
    ...shine(20.8, 23.6, 2.4, 1.6),
    ...stroke('M27.6 31.4Q30.4 29.6 30.4 26.6', '#f7a6d0', 1.6, 0.8),
  ],
  'birthday-candle': [
    ...flame(24, 1.8, 4.8, 15.4),
    ...stroke(line([24, 14.6], [24, 18]), INK, 1.8),
    ...solid(box(18, 17, 12, 17, 2.6), T.white, { depth: 2 }),
    ...inside(box(18, 17, 12, 17, 2.6), stroke('M14 25L34 18M14 32L34 25M14 39L34 32', T.sky.base, 3.4)),
    ...stroke(box(18, 17, 12, 17, 2.6), T.sky.rim, 2.1),
    ...solid('M7.6 38C5.4 33.6 9.6 29.6 13.6 31.4C16 27.6 32 27.6 34.4 31.4C38.4 29.6 42.6 33.6 40.4 38Z', T.pink, {
      depth: 2,
    }),
    ...solid(
      'M6 36.6Q9 40.4 12 37.4Q15 41.4 18 37.6Q21 41.8 24 37.6Q27 41.8 30 37.6Q33 41.4 36 37.4Q39 40.4 42 36.6L39.6 44Q24 47 8.4 44Z',
      T.cream,
      { depth: 2 },
    ),
    ...stroke(
      line([13, 34], [14.4, 33]) +
        line([20, 33.4], [21.8, 34]) +
        line([27.4, 34], [29, 33]) +
        line([33.6, 34], [35.2, 34.8]),
      '#fff3d9',
      1.7,
    ),
  ],
  'paper-ticket': [
    ...place(
      [
        ...solid(ticket, T.honey, { depth: 3 }),
        ...stroke(line([32.4, 14.4], [32.4, 33.6]), T.honey.rim, 1.9),
        ...peg(15.4, 31.8, 16.4, T.berry, T.cream, T.cocoa),
        ...peg(24.4, 31.8, 11.4, T.teal, T.cream, T.ink),
        ...solid(star(37.4, 24, 2.7, 1.3, 5, 0.5), T.white, { rim: 1.1, depth: 0 }),
      ],
      24,
      24,
      50,
      -14,
    ),
  ],
  'tuning-fork': [
    ...cord('M16.4 5V19.4C16.4 29.4 31.6 29.4 31.6 19.4V5', T.steel, 5),
    ...cord(line([24, 28], [24, 39.6]), T.steel, 4.4),
    ...solid(oval(24, 41, 4.6, 4.2), T.berry, { rim: 1.9, depth: 1.4 }),
    ...stroke(
      'M9.4 7.4Q6 12 9.4 16.6M4.6 5Q-0.4 12 4.6 19M38.6 7.4Q42 12 38.6 16.6M43.4 5Q48.4 12 43.4 19',
      '#d9810f',
      2.4,
    ),
  ],
  'lone-mitten': [
    ...solid(mitten, T.red, { depth: 3.4 }),
    ...stroke('M24.4 11V22M19 13.8L29.8 19.2M29.8 13.8L19 19.2', '#fff3d9', 2.2),
    ...solid(box(10, 28, 29, 15, 5), T.cream, { depth: 2.6 }),
    ...stroke('M17 32V39M24.4 32V39M32 32V39', T.cream.shade, 2.6),
    ...shine(17.4, 10.6, 1.2, 2.6, 30, 0.6),
  ],
  'star-bookmark': [
    ...cord(
      curve([
        [24, 9],
        [27.6, 5],
        [24, 2.6],
        [20.6, 5],
        [24, 9],
      ]),
      T.berry,
      1.7,
      1.1,
    ),
    ...solid('M13.4 8.4Q13.4 6.4 15.4 6.4H32.6Q34.6 6.4 34.6 8.4V45L24 36.6L13.4 45Z', T.navy, { depth: 2.8 }),
    ...stroke('M17.4 10.4V37M30.6 10.4V37', '#8f9ae0', 1.4, 0.9),
    ...solid(star(24, 21.4, 9.4, 4.8, 5, 2), T.honey, { rim: 1.8, depth: 1.8 }),
    ...shine(20.6, 18.6, 1.3, 0.8),
  ],

  // ------------------------------------------------------------ shop
  'treat-basket': basket([
    ...place(treatIcons.popcorn, 12.6, 18, 19, -12),
    ...place(treatIcons.marshmallow, 35, 19.4, 16, 10),
    ...place(treatIcons['apple-slice'], 24, 17.6, 19),
  ]),
  'bakery-basket': basket([
    ...place(treatIcons['honey-toast'], 13.6, 17.4, 20, -14),
    ...place(treatIcons['corn-cake'], 35, 19, 18, 6),
    ...place(treatIcons['cinnamon-star'], 25, 17.6, 18, 8),
  ]),
  'market-basket': basket([
    ...place(treatIcons['lemon-drop'], 12.6, 18.4, 18, -10),
    ...place(treatIcons.strawberry, 25, 16.4, 20, 4),
    ...place(treatIcons['mint-leaf'], 36, 17, 17, 12),
  ]),
  pot: [
    ...solid(potShape, T.indigo, { depth: 3.6 }),
    ...solid(
      'M25.6 24.6C20.4 24.6 17 28 17 32.2S20.4 39.6 25.6 39.6C22.8 38 21.6 35.4 21.6 32.2S22.8 26.4 25.6 24.6Z',
      T.lemon,
      { rim: 1.4, depth: 1 },
    ),
    ...solid(star(30.4, 28.4, 2.8, 1.3, 5, 0.6), T.lemon, { rim: 1.1, depth: 0 }),
    ...fill(oval(24, 17.4, 16, 3), '#5b3a26'),
    ...solid(box(5.4, 13.6, 37.2, 7.4, 3.4), T.indigo, { depth: 2 }),
    ...cord(
      curve([
        [24, 14],
        [24.6, 9.6],
        [24, 6],
      ]),
      T.leaf,
      2.4,
    ),
    ...solid(leaf(24, 9.4, 33.4, 3.6, 3.6), T.leaf, { rim: 1.7, depth: 1 }),
    ...solid(leaf(24, 9.4, 14.6, 3.6, 3.6), T.leaf, { rim: 1.7, depth: 1 }),
  ],
  'keeper-pass': [
    ...solid('M13.4 3.4H22L26.4 17H18Z', T.coral, { depth: 1.6 }),
    ...solid('M34.6 3.4H26L21.6 17H30Z', T.red, { depth: 1.6 }),
    ...solid(scallop(24, 29.4, 15.6, 12, 1.5), T.honey, { depth: 3 }),
    ...solid(oval(24, 29.4, 10.6), T.cream, { rim: 1.7, depth: 1.8 }),
    ...flame(24, 20.6, 5, 36.6),
  ],
  supporter: [
    ...solid(patchHeart, T.red, { depth: 3.6 }),
    ...inside(patchHeart, [
      ...fill('M24 4H48V26H24Z', '#ff9a3d'),
      ...fill('M0 24H24V48H0Z', '#27aca0'),
      ...fill('M24 26H48V48H24Z', '#d8447f'),
      ...stroke('M24 6V46M2 25.4H46', '#fff3d9', 1.8),
    ]),
    ...stroke(
      'M20.4 14H27.6M20.4 19.6H27.6M20.4 31.4H27.6M20.4 37H27.6M9.6 22.4V28.4M15.4 22.4V28.4M32.6 22.4V28.4M38.4 22.4V28.4',
      '#fff3d9',
      1.6,
    ),
    ...stroke(patchHeart, '#6d1a3c', 2.2),
    ...shine(12.4, 14.4, 3, 1.6),
  ],
} satisfies Record<string, Drawing>;

export type ToolIcon = keyof typeof toolIcons;
