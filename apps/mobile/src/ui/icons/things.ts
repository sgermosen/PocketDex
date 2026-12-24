/** Buttons and doors of the game: quests, bag, stall, campfire, stories, creatures. */

import { paw, shoe } from './clothes.ts';
import type { Drawing, Tone } from './draw.ts';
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
  shine,
  solid,
  star,
  stroke,
  T,
  tone,
  twin,
} from './draw.ts';
import { emoteIcons } from './emotes.ts';
import { festivalIcons } from './festivals.ts';
import { currencyIcons, flame, mistCloud, spark } from './places.ts';

const INK = '#2b2540';
const scroll = 'M11 8H37V38H11Z';
const bag = 'M15 16C8 21 4.4 28 4.4 34.4C4.4 41 10 44.4 24 44.4S43.6 41 43.6 34.4C43.6 28 40 21 33 16Z';
const gear = (cx: number, cy: number, r: number, teeth: number, depth: number): string =>
  poly(
    Array.from({ length: teeth * 4 }, (_, i): [number, number] => {
      const a = ((i + 0.5) / (teeth * 4)) * Math.PI * 2 - Math.PI / 2;
      const out = i % 4 === 0 || i % 4 === 3 ? r : r - depth;
      return [cx + Math.cos(a) * out, cy + Math.sin(a) * out];
    }),
    2,
  );
const cloth =
  'M4.4 14.4L8.4 4.4H39.6L43.6 14.4V19Q41 22.6 38.4 19Q35.6 22.6 32.8 19Q30 22.6 27 19Q24 22.6 21 19Q18 22.6 15.2 19Q12.4 22.6 9.6 19Q7 22.6 4.4 19Z';
const room = box(12, 3.4, 24, 41, 5);
const creature = twin(24, [
  [24, 9.4],
  [32.4, 11.4],
  [39.6, 21],
  [40.4, 33],
  [35, 42],
  [24, 43.6],
]);
const shell = 'M24 4C33 4 39 13.6 39 25.4C39 37 33 44.4 24 44.4S9 37 9 25.4C9 13.6 15 4 24 4Z';

const ears = (c: Tone): Drawing => [
  ...solid(oval(12.8, 11.6, 5.6, 7.4, -22), c, { rim: 1.9, depth: 1.8 }),
  ...solid(oval(35.2, 11.6, 5.6, 7.4, 22), c, { rim: 1.9, depth: 1.8 }),
  ...fill(oval(12.8, 12, 2.6, 4, -22), c.light, 0.8),
  ...fill(oval(35.2, 12, 2.6, 4, 22), c.light, 0.8),
];

/** A friendly blob with ears: any Brumigo. */
export const brumigo = (base: Tone = T.teal): Drawing => [
  ...ears(base),
  ...solid(creature, base, { depth: 3.6 }),
  ...inside(creature, fill(oval(24, 38, 10, 9.4), base.light, 0.75)),
  ...fill(oval(17, 25, 2.6, 3.3), INK),
  ...fill(oval(31, 25, 2.6, 3.3), INK),
  ...fill(oval(16.2, 23.6, 0.9), '#ffffff'),
  ...fill(oval(30.2, 23.6, 0.9), '#ffffff'),
  ...stroke('M20.6 30.4Q24 33.8 27.4 30.4', INK, 2.1),
  ...fill(oval(12.8, 30, 2.6, 1.7), '#ff9db0', 0.85),
  ...fill(oval(35.2, 30, 2.6, 1.7), '#ff9db0', 0.85),
];
const misty = tone('#c3d2e8', { shade: '#a3b8d8', light: '#f4f8ff', rim: '#5b75a3' });

export const thingIcons = {
  quests: [
    ...solid(scroll, T.cream, { depth: 2.4 }),
    ...solid(box(7, 3.4, 34, 8.4, 4), T.sand, { depth: 1.8 }),
    ...solid(box(7, 34.4, 34, 8.4, 4), T.sand, { depth: 1.8 }),
    ...solid(oval(17, 18.6, 2.6), T.leaf, { rim: 1.4, depth: 0.8 }),
    ...solid(oval(17, 27.6, 2.6), T.honey, { rim: 1.4, depth: 0.8 }),
    ...stroke('M23 18.6H32M23 27.6H30', T.sand.rim, 2.6),
    ...solid('M31.4 30L30 46L34.6 43L39 46L37.6 30Z', T.coral, { rim: 1.7, depth: 1.4 }),
    ...solid(oval(34.6, 29.4, 5.4), T.coral, { rim: 1.7, depth: 1.4 }),
  ],
  bag: [
    ...solid(bag, T.tan, { depth: 3.6 }),
    ...solid('M14.6 15.4C11 11 11.4 5.6 15.4 5C19 4.4 20 7.4 24 7.4S29 4.4 32.6 5C36.6 5.6 37 11 33.4 15.4Z', T.tan, {
      depth: 2,
    }),
    ...cord('M14 16.4Q24 19.6 34 16.4', T.berry, 2.8),
    ...cord(
      curve([
        [31, 17.4],
        [35, 21],
        [33.6, 25.6],
      ]),
      T.berry,
      1.8,
      1.1,
    ),
    ...solid(heart(22.4, 31.6, 13.4, 12.4), T.coral, { rim: 1.8, depth: 1.8 }),
    ...stroke('M10.4 28Q11.6 24.6 14 22', '#ffffff', 2.4, 0.55),
  ],
  shop: [
    ...solid(box(6.4, 26.4, 35.2, 17.4, 2.4), T.wood, { depth: 2.4 }),
    ...solid(box(9.4, 14, 4, 16, 1), T.wood, { rim: 1.7, depth: 1 }),
    ...solid(box(34.6, 14, 4, 16, 1), T.wood, { rim: 1.7, depth: 1 }),
    ...solid(oval(17, 25, 4.4), T.red, { rim: 1.7, depth: 1.2 }),
    ...solid(oval(25, 25, 4.4), T.lime, { rim: 1.7, depth: 1.2 }),
    ...solid(oval(32, 25.4, 4), T.honey, { rim: 1.7, depth: 1.2 }),
    ...solid(box(4, 26.4, 40, 6, 2.4), T.sand, { rim: 1.9, depth: 1.4 }),
    ...solid(cloth, T.white, { depth: 2 }),
    ...inside(
      cloth,
      fill('M4 0H10L9.6 24H2ZM17.4 0H21L20.8 24H15.2ZM27.4 0H31L33 24H27ZM38 0H46V24H38.6Z', T.coral.base),
    ),
    ...stroke(cloth, T.coral.rim, 2.1),
  ],
  settings: [
    ...solid(gear(24, 24, 21.4, 8, 5.4), T.wood, { depth: 3.2 }),
    ...solid(oval(24, 24, 8), tone('#fff3d9', { light: '#c99a63', shade: '#ffffff', rim: '#653519' }), {
      rim: 1.9,
      depth: 1.6,
    }),
    ...stroke(arc(24, 24, 11.6, 196, 250), '#ffffff', 2, 0.5),
  ],
  campfire: [
    ...fill(oval(24, 25, 20), '#ffe58a', 0.45),
    ...solid(
      'M24 3C28 9.4 37 15 37 25.6C37 33.4 31.4 38 24 38S11 33.4 11 25.6C11 19.4 15 17.4 16 12.4C19 14 20.4 15.6 21 17.6C23 13.4 24.4 8.6 24 3Z',
      T.orange,
      { depth: 3 },
    ),
    ...solid(
      'M24.4 17.4C27 21.4 31 24 31 29.6C31 34 28 36.6 24 36.6S17 34 17 29.6C17 26.4 19.4 25 20 22.4C21.4 23.4 22 24 22.4 25C23.6 22.6 24.4 20.4 24.4 17.4Z',
      T.lemon,
      { rim: 0, depth: 1.4 },
    ),
    ...cord(line([8.4, 36], [39.6, 44]), T.wood, 4.6),
    ...cord(line([39.6, 36], [8.4, 44]), T.wood, 4.6),
  ],
  sunset: [
    ...solid('M7 31.4C7 21.6 14.4 13.6 24 13.6S41 21.6 41 31.4Z', T.orange, { depth: 2.8 }),
    ...fill(oval(18.6, 25, 1.5, 1.9), INK),
    ...fill(oval(29.4, 25, 1.5, 1.9), INK),
    ...stroke('M20.6 28Q24 30.8 27.4 28', INK, 1.9),
    ...stroke('M24 3V8M8.4 8.4L12 12.6M39.6 8.4L36 12.6M2 21L6 22.6M46 21L42 22.6', T.orange.rim, 2.9),
    ...solid(box(2.6, 31, 42.8, 5.6, 2.6), T.coral, { rim: 1.8, depth: 1 }),
    ...solid(box(8.4, 38.6, 31.2, 5.6, 2.6), T.berry, { rim: 1.8, depth: 1 }),
  ],
  moon: [
    ...solid('M29.4 4.4C17 3.4 6.4 12.4 6.4 24S17 44.6 29.4 43.6C21 39 17.4 32 17.4 24S21 9 29.4 4.4Z', T.lemon, {
      depth: 3,
    }),
    ...solid(star(35.4, 15, 6, 2.9, 5, 1.2), T.lemon, { rim: 1.7, depth: 0.8 }),
    ...solid(star(39.4, 32, 4.6, 2.2, 5, 1), T.lemon, { rim: 1.6, depth: 0.6 }),
  ],
  story: [
    ...solid('M24 14C18 9.4 10.4 8.6 3.6 10.6V41.4C10.4 39.6 18 40.4 24 44.6Z', T.cream, { depth: 2.6 }),
    ...solid('M24 14C30 9.4 37.6 8.6 44.4 10.6V41.4C37.6 39.6 30 40.4 24 44.6Z', T.cream, { depth: 2.6 }),
    ...stroke('M8 18.4Q14 17.4 19.4 20M8 25Q14 24 19.4 26.6M8 31.6Q14 30.6 19.4 33.2', T.sand.shade, 2.2),
    ...spark(34, 24.6, 8.4, '#ffe58a'),
    ...spark(38, 8, 4.4, '#ffe58a'),
    ...spark(27, 5.4, 3.4, '#ffe58a'),
  ],
  talk: [
    ...solid(
      'M20 5H38.4Q45 5 45 11.6V19Q45 25.6 38.4 25.6H37.6L37 32L29.6 25.6H20Q13.4 25.6 13.4 19V11.6Q13.4 5 20 5Z',
      T.sky,
      { depth: 2.4 },
    ),
    ...solid(
      'M9.4 17.4H26Q32.6 17.4 32.6 24V30.4Q32.6 37 26 37H18.6L11.4 44L11 37H9.4Q2.8 37 2.8 30.4V24Q2.8 17.4 9.4 17.4Z',
      T.cream,
      { depth: 2.6 },
    ),
    ...solid(heart(17.6, 27.4, 11.4, 10.4), T.coral, { rim: 1.6, depth: 1.4 }),
  ],
  question: [
    ...solid(
      'M11 5H37Q44.6 5 44.6 12.6V29Q44.6 36.6 37 36.6H28L18 45L17.4 36.6H11Q3.4 36.6 3.4 29V12.6Q3.4 5 11 5Z',
      T.honey,
      { depth: 3 },
    ),
    ...stroke('M18.4 15.4C18.6 11.6 21 10 24 10S29.8 12 29.8 15.4C29.8 19.4 24 19.4 24 24.4', '#ffffff', 4.6),
    ...fill(oval(24, 30.6, 2.7), '#ffffff'),
  ],
  hint: [
    ...stroke('M24 2.4V6M6.4 9.4L9.4 12M41.6 9.4L38.6 12M2.6 25H6.4M45.4 25H41.6', '#d9810f', 2.6),
    ...solid(
      'M24 9C15.4 9 10 14.6 10 22C10 28.4 15 30.4 16.6 35.4H31.4C33 30.4 38 28.4 38 22C38 14.6 32.6 9 24 9Z',
      T.lemon,
      { depth: 3 },
    ),
    ...stroke('M20 34V26L24 28.6L28 26V34', T.lemon.rim, 1.9),
    ...solid(box(16.6, 34.4, 14.8, 9.6, [2, 5]), T.steel, { depth: 1.6 }),
    ...stroke('M17 39.2H31', T.steel.rim, 1.4),
    ...shine(16.4, 17.4, 1.8, 3.2, 34),
  ],
  room: [
    ...solid(room, T.ink, { depth: 2.2 }),
    ...solid(box(15, 8.6, 18, 28, 2), tone('#bfe6fb', { rim: '#221c36' }), { rim: 1.3, depth: 0 }),
    ...inside(box(15, 8.6, 18, 28, 2), fill('M12 30Q24 26.4 36 30V40H12Z', '#d9ae76')),
    ...fill(oval(24, 40.6, 1.7), '#8a80a8'),
    ...place(brumigo(T.coral), 25, 24, 27),
    ...spark(40, 9.4, 4.6, '#ffe58a'),
    ...spark(6.6, 16, 3.6, '#ffe58a'),
  ],
  camera: [
    ...solid(box(14.4, 6.4, 17, 9, 3), T.coral, { rim: 1.9, depth: 1.4 }),
    ...solid(box(3.4, 11.4, 41.2, 31, 6), T.coral, { depth: 3 }),
    ...fill('M4.4 20H43.6V31H4.4Z', T.cream.base),
    ...stroke(box(3.4, 11.4, 41.2, 31, 6), T.coral.rim, 2.1),
    ...solid(oval(24, 27, 11), T.steel, { rim: 2, depth: 2 }),
    ...solid(oval(24, 27, 7), T.navy, { rim: 1.6, depth: 1.8 }),
    ...shine(21.4, 24.4, 2, 1.4),
    ...fill(oval(38, 15.8, 1.7), '#ffe066'),
  ],
  dice: [
    ...place(solid(box(6, 6, 36, 36, 8), T.white, { depth: 4 }), 24, 24, 49, -12),
    ...place(
      [
        [15.4, 15.4],
        [32.6, 15.4],
        [24, 24],
        [15.4, 32.6],
        [32.6, 32.6],
      ].flatMap(([x, y], i) => fill(oval(x!, y!, 3.4), i === 2 ? '#ea4b45' : INK)),
      24,
      24,
      49,
      -12,
    ),
  ],
  brumigo: brumigo(),
  unknown: [
    ...ears(misty),
    ...solid(creature, misty, { depth: 3.6 }),
    ...stroke('M18.4 21.4C18.6 17.6 21 16 24 16S29.6 18 29.6 21.4C29.6 25.4 24 25.4 24 30', '#ffffff', 4.4),
    ...fill(oval(24, 36, 2.6), '#ffffff'),
  ],
  team: [
    ...place(brumigo(T.leaf), 12.6, 28.6, 25),
    ...place(brumigo(T.coral), 35.4, 28.6, 25),
    ...place(brumigo(T.honey), 24, 26, 34),
  ],
  buddy: [
    ...place(brumigo(T.sky), 24, 24, 46),
    ...solid('M9.6 35Q24 41.6 38.4 35L37.6 40Q31.4 43.4 27.4 43.6L24 47L20.6 43.6Q16 43.4 10.4 40Z', T.coral, {
      rim: 1.8,
      depth: 1.4,
    }),
    ...solid(heart(24, 41.6, 5, 4.6), T.white, { rim: 0, depth: 0 }),
  ],
  mist: [
    ...solid(mistCloud, misty, { depth: 3.4 }),
    ...stroke('M10 31C15 27.6 19 31.6 23.4 29.4S30 24.4 27.4 22S20.6 22.4 21.4 25.6', '#ffffff', 2.6, 0.95),
    ...stroke('M28.6 32.6Q33.4 29 38.4 31.4', '#ffffff', 2.4, 0.9),
    ...stroke('M12 44H22M27 44H38M4 7.4H12M36 6H43', misty.shade, 2.4),
  ],
  'soft-spot': [
    ...solid(oval(24, 24, 20), T.pink, { depth: 3 }),
    ...solid(oval(24, 24, 14), T.white, { rim: 1.7, depth: 1.8 }),
    ...solid(heart(24, 25, 16, 14.6), T.red, { rim: 1.7, depth: 1.8 }),
    ...spark(40, 8.6, 5.4, '#ffe58a'),
  ],
  'glow-up': [
    ...solid(shell, T.lemon, { depth: 3.4 }),
    ...inside(shell, [
      ...stroke('M4 16Q24 26 44 12M4 27Q24 37 44 23M4 38Q24 48 44 34', T.orange.base, 3),
      ...stroke('M4 11Q24 21 44 7', '#ffffff', 2, 0.8),
    ]),
    ...stroke(shell, T.lemon.rim, 2.1),
    ...spark(40.4, 9.4, 6, '#ffffff'),
    ...spark(7.4, 14, 4.4, '#ffffff'),
    ...spark(41, 38, 4.4, '#ffffff'),
  ],
  crown: [
    ...solid('M7 39L3.4 13L15 22.4L24 6L33 22.4L44.6 13L41 39Q24 44 7 39Z', T.honey, { depth: 3.2 }),
    ...stroke('M8.4 33.4Q24 38 39.6 33.4', T.honey.rim, 1.7, 0.7),
    ...solid(oval(24, 6.4, 3.4), T.red, { rim: 1.7, depth: 1 }),
    ...solid(oval(4.6, 13.4, 2.9), T.teal, { rim: 1.6, depth: 0.9 }),
    ...solid(oval(43.4, 13.4, 2.9), T.teal, { rim: 1.6, depth: 0.9 }),
    ...solid(oval(24, 28, 3.4, 4), T.berry, { rim: 1.5, depth: 1 }),
  ],
  medal: medalDrawing(),
  trophy: [
    ...cord('M12 10H5.4C5 18 8 23 14 24', T.honey, 2.6),
    ...cord('M36 10H42.6C43 18 40 23 34 24', T.honey, 2.6),
    ...solid('M10.6 5H37.4C37.6 18 34.6 28 24 28S10.4 18 10.6 5Z', T.honey, { depth: 3 }),
    ...solid(box(21, 26.4, 6, 9, 1), T.honey, { rim: 1.9, depth: 1 }),
    ...solid(box(12.4, 34.6, 23.2, 9, 2.6), T.wood, { depth: 1.8 }),
    ...solid(star(24, 15.4, 6.4, 3.1, 5, 1.2), T.white, { rim: 1.4, depth: 0.8 }),
  ],
  treats: emoteIcons['emote-snack'],
  gift: festivalIcons.parcel,
  friends: [
    ...solid('M13 45C4.6 45 2.6 41 3.4 36.4C4.4 31 8.4 28.4 14 28.4S24.4 31 25 36.4Q25.6 45 13 45Z', T.teal, {
      depth: 2.4,
    }),
    ...solid('M35 45C26.6 45 24.6 41 25.4 36.4C26.4 31 29.4 28.4 35 28.4S44.4 31 45 36.4Q45.6 45 35 45Z', T.coral, {
      depth: 2.4,
    }),
    ...solid(oval(14, 18.6, 9.4), T.skin, { depth: 2 }),
    ...solid(
      'M4.6 18.6C4 9 9 5.6 15 6C21 6.4 24 10.6 23.4 18C20 17 18.4 15 17.4 12.6C15 16 9.6 18.4 4.6 18.6Z',
      T.brown,
      { rim: 1.8, depth: 1.4 },
    ),
    ...solid(oval(35, 18.6, 9.4), tone('#a5694a', { rim: '#54301c' }), { depth: 2 }),
    ...solid('M25.6 17.4C24.6 10 29 5 35 5S45.4 10 44.4 17.4C41 13.6 29 13.6 25.6 17.4Z', T.ink, {
      rim: 1.8,
      depth: 1.4,
    }),
    ...solid(oval(35, 4.4, 4), T.ink, { rim: 1.7, depth: 1.2 }),
    ...[
      [11, 20.4],
      [17, 20.4],
      [32, 20.4],
      [38, 20.4],
    ].flatMap(([x, y]) => fill(oval(x!, y!, 1.3, 1.7), INK)),
    ...stroke('M11.6 23.6Q14 25.6 16.4 23.6M32.6 23.6Q35 25.6 37.4 23.6', INK, 1.6),
  ],
  trade: [
    ...place(brumigo(T.leaf), 14.4, 15, 25),
    ...place(brumigo(T.violet), 33.6, 33, 25),
    ...stroke('M28.6 8.4H36Q41 8.4 41 13.4V16', T.honey.rim, 6.4),
    ...stroke('M19.4 39.6H12Q7 39.6 7 34.6V32', T.honey.rim, 6.4),
    ...solid('M35 14.6H47L41 22Z', T.honey, { rim: 1.7, depth: 0.8 }),
    ...solid('M13 33.4H1L7 26Z', T.honey, { rim: 1.7, depth: 0.8 }),
    ...stroke('M28.6 8.4H36Q41 8.4 41 13.4V15.6', T.honey.base, 3.2),
    ...stroke('M19.4 39.6H12Q7 39.6 7 34.6V32.4', T.honey.base, 3.2),
  ],
  'wind-chime': [
    ...cord(line([24, 2.6], [24, 8]), T.wood, 1.8),
    ...stroke('M10 14V22M19.4 14V22M28.6 14V22M38 14V22M24 14V36', T.wood.rim, 1.5),
    ...solid(box(4.4, 8, 39.2, 7, 3.4), T.wood, { depth: 1.6 }),
    ...solid(box(7.4, 20, 5.4, 15, 2.6), T.sky, { rim: 1.7, depth: 1.2 }),
    ...solid(box(16.6, 20, 5.4, 19, 2.6), T.pink, { rim: 1.7, depth: 1.2 }),
    ...solid(box(26, 20, 5.4, 19, 2.6), T.lemon, { rim: 1.7, depth: 1.2 }),
    ...solid(box(35.4, 20, 5.4, 15, 2.6), T.leaf, { rim: 1.7, depth: 1.2 }),
    ...solid(leaf(24, 36, 24, 47.4, 4), T.coral, { rim: 1.6, depth: 1 }),
  ],
  steps: [...place(footprint(), 15.4, 31, 27, -10), ...place(footprint(), 32.8, 17, 27, 12)],
  walk: shoe(),
  paw: paw(T.coral),
  jar: [
    ...solid(
      box(8.4, 11.4, 31.2, 33, [7, 9]),
      tone('#d9f1f7', { shade: '#b3dfeb', light: '#ffffff', rim: '#3f7f99' }),
      { depth: 2.6 },
    ),
    ...solid(heart(17, 36.4, 11, 10), T.coral, { rim: 1.5, depth: 1.2 }),
    ...solid(heart(30, 37, 11, 10), T.honey, { rim: 1.5, depth: 1.2 }),
    ...solid(heart(24, 27.4, 11, 10), T.teal, { rim: 1.5, depth: 1.2 }),
    ...solid(heart(33.4, 26.4, 8.4, 7.6), T.pink, { rim: 1.4, depth: 1 }),
    ...solid(heart(14.4, 26, 8.4, 7.6), T.violet, { rim: 1.4, depth: 1 }),
    ...solid(box(10.4, 4.4, 27.2, 8.6, 3), T.berry, { depth: 2 }),
    ...stroke('M12.6 17.4V24', '#ffffff', 2.4, 0.9),
  ],
  lantern: currencyIcons.light,
  flame: flame(24, 3, 14, 45),
  spark: [...spark(21, 26, 19, '#ffe58a'), ...spark(39, 9.4, 7, '#ffe58a')],
  drop: solid(drop(24, 3, 15, 45), T.sky, { depth: 3.4 }),
  cloud: solid(
    blob([
      [4.6, 33],
      [6.6, 24],
      [14, 22.6],
      [18.4, 13.6],
      [29, 13],
      [34.4, 20],
      [41, 21.4],
      [44.4, 30],
      [40.6, 38],
      [24, 39.6],
      [8, 38.8],
    ]),
    T.white,
    { depth: 3.6 },
  ),
} satisfies Record<string, Drawing>;

function medalDrawing(): Drawing {
  return [
    ...solid('M12 3.4H21.4L27 19H18Z', T.sky, { depth: 1.6 }),
    ...solid('M36 3.4H26.6L21 19H30Z', T.blue, { depth: 1.6 }),
    ...solid(oval(24, 30, 14.6), T.honey, { depth: 3 }),
    ...solid(star(24, 30, 9, 4.6, 5, 1.8), T.white, { rim: 1.6, depth: 1.2 }),
  ];
}

function footprint(): Drawing {
  return [
    ...solid(
      twin(24, [
        [24, 3],
        [33.6, 6.4],
        [36, 16],
        [32, 27],
        [24, 28.6],
      ]),
      T.teal,
      { rim: 3.4, depth: 3 },
    ),
    ...solid(oval(24, 38.6, 8.4, 7), T.teal, { rim: 3.4, depth: 2.4 }),
    ...stroke('M17.4 13.4H30.6M18.4 20H29.6', '#0d5a5e', 2.4, 0.5),
  ];
}
