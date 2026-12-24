/** The pictures of the message wheel: what keepers can say to each other without words. */
import type { EmoteId } from '@game/core';
import { flower, shoe } from './clothes.ts';
import type { Drawing, Tone } from './draw.ts';
import {
  blob,
  box,
  cord,
  drop,
  fill,
  heart,
  leaf,
  line,
  oval,
  place,
  poly,
  shine,
  solid,
  stroke,
  T,
  tone,
  twin,
} from './draw.ts';
import { spark } from './places.ts';

const INK = '#2b2540';

const waving = blob(
  [
    [15, 44.4],
    [11.6, 36],
    [6.6, 30.4],
    [3.4, 26],
    [6, 23.2],
    [10.4, 25],
    [13.4, 27.6],
    [10.4, 17.6],
    [9.4, 10.6],
    [12.8, 9.4],
    [15.8, 14.6],
    [18.4, 20.8],
    [17.8, 11.6],
    [18.6, 4.8],
    [22.4, 4.8],
    [23.8, 11.8],
    [24.6, 20],
    [27, 12.4],
    [29.6, 7],
    [33, 8.4],
    [32, 15.8],
    [30.4, 23],
    [33.6, 19.4],
    [37, 17],
    [39.4, 19.6],
    [37, 25],
    [34, 32],
    [32, 39.4],
    [30.4, 44.6],
  ],
  0.9,
);
const round = (c: Tone): Drawing => solid(oval(24, 24.6, 19.6), c, { depth: 3.8 });
const bouquet = 'M15 24H33L27.4 45.4H20.6Z';
const cookie =
  'M27.4 5.4C15.4 3.4 4.8 12.6 4.8 24.4C4.8 35.6 13.6 43.6 24.4 43.6C34.6 43.6 43 36 43.4 25.8C40.6 27.4 37.4 26.6 36 24C32.6 24.8 29.6 22.6 29.8 19C26.6 18 25.4 14.6 27 11.8C26.2 9.6 26.4 7.2 27.4 5.4Z';

const emotes = {
  hi: [
    ...solid(waving, T.skin, { depth: 3 }),
    ...stroke('M13 27.4Q18.4 31 17.6 37', T.skin.rim, 1.6, 0.55),
    ...stroke('M37.4 6.4Q42.4 9.4 43.4 15M33 1.6Q35 2 36 2.6M2.6 33Q3 38.4 7.4 42', '#d9810f', 2.6),
  ],
  heart: [...solid(heart(24, 25.4, 42, 38), T.red, { depth: 4 }), ...shine(13.4, 15.4, 4.4, 2.2)],
  laugh: [
    ...round(T.lemon),
    ...stroke('M10.4 20Q14.4 15 18.4 20M29.6 20Q33.6 15 37.6 20', INK, 2.8),
    ...fill('M12.6 25.4H35.4Q35 39 24 39T12.6 25.4Z', '#6b2138'),
    ...fill('M14 25.4H34V28.6H14Z', '#ffffff'),
    ...fill(oval(24, 36.4, 6, 3.2), '#fb8fb4'),
    ...stroke('M12.6 25.4H35.4Q35 39 24 39T12.6 25.4Z', INK, 2),
    ...solid(drop(6.8, 20, 3, 29.4), T.aqua, { rim: 1.4, depth: 0.8 }),
    ...solid(drop(41.2, 20, 3, 29.4), T.aqua, { rim: 1.4, depth: 0.8 }),
  ],
  wow: [
    ...round(T.aqua),
    ...fill(oval(16.4, 21.4, 5, 6), '#ffffff'),
    ...stroke(oval(16.4, 21.4, 5, 6), INK, 1.6),
    ...fill(oval(31.6, 21.4, 5, 6), '#ffffff'),
    ...stroke(oval(31.6, 21.4, 5, 6), INK, 1.6),
    ...fill(oval(16.8, 22, 2.6, 3.2), INK),
    ...fill(oval(31.2, 22, 2.6, 3.2), INK),
    ...fill(oval(16, 20.6, 0.9), '#ffffff'),
    ...fill(oval(30.4, 20.6, 0.9), '#ffffff'),
    ...stroke('M11.6 12.4Q15.4 9.6 19 11.4M36.4 12.4Q32.6 9.6 29 11.4', INK, 2.2),
    ...fill(oval(24, 35.4, 4, 5), '#6b2138'),
    ...stroke(oval(24, 35.4, 4, 5), INK, 2),
  ],
  'lets-go': [...stroke('M2.6 22H8.6M1.6 30H7M4 38H9', '#d9810f', 2.6), ...place(shoe(), 23, 24, 42, -12)],
  wait: [
    ...solid(
      'M5 40.4C4.6 36.4 8 34.4 13 34.4H33.6C35 28 35.4 22 36.4 18.4Q37.4 15.4 40 16.4T43.4 21C44.6 27.4 44.4 36 41 39Q39.4 41 36 41H6.6Q5 41 5 40.4Z',
      T.lime,
      { depth: 2.2 },
    ),
    ...cord('M38 17.4L35.4 10.4M41.4 17.6L43.6 10.6', T.lime, 1.8, 1.3),
    ...solid(oval(19, 25, 14.4), T.coral, { depth: 3.4 }),
    ...stroke('M19 25C22.6 25 22.6 20 18.4 20S12.4 27.6 18.4 30.4S30 27 28 20.4', T.coral.rim, 2.4),
    ...fill(oval(37.8, 23.6, 1.3, 1.7), INK),
    ...fill(oval(41.8, 23.6, 1.3, 1.7), INK),
    ...stroke('M38.2 28Q39.8 29.6 41.4 28', INK, 1.6),
  ],
  thanks: [
    ...cord(line([24, 34], [16, 16]), T.leaf, 1.8, 1.2),
    ...cord(line([24, 34], [32, 16]), T.leaf, 1.8, 1.2),
    ...flower(14.4, 15, 10.4, T.pink),
    ...flower(33.6, 15, 10.4, T.sky),
    ...flower(24, 10.4, 11.4, T.coral),
    ...solid(bouquet, T.cream, { depth: 2.4 }),
    ...solid('M15 24H33L30.6 29.4Q24 32.6 17.4 29.4Z', T.cream, { rim: 1.7, depth: 1 }),
    ...solid(box(18.4, 33, 11.2, 4.4, 2), T.berry, { rim: 1.6, depth: 1 }),
  ],
  hug: [
    ...solid(
      twin(24, [
        [24, 13],
        [33, 14.4],
        [40, 23],
        [40.4, 36],
        [35, 43],
        [24, 44],
      ]),
      T.honey,
      { depth: 3.4 },
    ),
    ...solid(oval(16, 12.6, 6, 6.6, -14), T.honey, { rim: 1.9, depth: 1.6 }),
    ...solid(oval(32, 12.6, 6, 6.6, 14), T.honey, { rim: 1.9, depth: 1.6 }),
    ...stroke('M13.6 23Q16.4 19.6 19.4 23M28.6 23Q31.4 19.6 34.4 23', INK, 2.5),
    ...stroke('M21.4 26.4Q24 29 26.6 26.4', INK, 2.1),
    ...solid(heart(24, 35.6, 15, 14), T.red, { rim: 1.8, depth: 1.8 }),
    ...solid(oval(14.6, 35.4, 6.4, 4.4, 22), T.honey, { rim: 1.9, depth: 1.4 }),
    ...solid(oval(33.4, 35.4, 6.4, 4.4, -22), T.honey, { rim: 1.9, depth: 1.4 }),
  ],
  dance: [
    ...cord('M20 36V9.4L40 5.4V31.4', T.violet, 3.4),
    ...stroke(line([20, 15.4], [40, 11.4]), T.violet.rim, 7.4),
    ...stroke(line([20, 14], [40, 10]), T.violet.base, 5.4),
    ...solid(oval(14.4, 37, 7, 5.6, -18), T.violet, { depth: 2 }),
    ...solid(oval(34.4, 32.4, 7, 5.6, -18), T.violet, { depth: 2 }),
    ...spark(8.6, 14.4, 5, '#ffe58a'),
    ...spark(42.4, 43, 4, '#ffe58a'),
  ],
  snack: [
    ...solid(cookie, T.tan, { depth: 3.6 }),
    ...[
      [14, 18],
      [17.4, 31],
      [27.4, 34],
      [35, 32],
      [22.4, 23.6],
      [11.4, 27],
    ].flatMap(([x, y]) => solid(oval(x!, y!, 2.6, 2.3), T.cocoa, { rim: 1, depth: 0.7 })),
    ...fill(oval(38, 12, 1.8), T.tan.base),
    ...stroke(oval(38, 12, 1.8), T.tan.rim, 1.3),
    ...fill(oval(42.4, 17.6, 1.3), T.tan.rim),
  ],
  home: [
    ...solid(box(32, 6, 6.6, 12, 1.4), T.wood, { rim: 1.9, depth: 1.4 }),
    ...solid(box(8.4, 20, 31.2, 24, 3), T.cream, { depth: 3 }),
    ...solid(
      poly(
        [
          [2.6, 24.4],
          [24, 4.4],
          [45.4, 24.4],
          [41.4, 27.6],
          [6.6, 27.6],
        ],
        2.4,
      ),
      T.coral,
      { depth: 2.8 },
    ),
    ...solid('M19.4 44V34.6Q19.4 30.4 24 30.4T28.6 34.6V44Z', T.teal, { rim: 1.8, depth: 1.6 }),
    ...fill(oval(26.4, 38, 0.9), '#ffe066'),
    ...solid(box(11.4, 31, 5.6, 5.6, 1), tone('#ffe58a', { rim: '#a17a48' }), { rim: 1.5, depth: 0 }),
    ...solid(box(31, 31, 5.6, 5.6, 1), tone('#ffe58a', { rim: '#a17a48' }), { rim: 1.5, depth: 0 }),
  ],
  cheer: [
    ...cord(line([24, 28], [24, 43]), T.wood, 3.4),
    ...Array.from({ length: 11 }, (_, i) => {
      const a = (i * Math.PI * 2) / 11;
      return solid(leaf(24, 19, 24 + Math.cos(a) * 19.6, 19 + Math.sin(a) * 17, 5), i % 2 ? T.berry : T.honey, {
        rim: 1.6,
        depth: 1.2,
      });
    }).flat(),
    ...solid(oval(24, 19, 5.4), T.coral, { rim: 1.7, depth: 1.2 }),
  ],
} satisfies Record<EmoteId, Drawing>;
export const emoteIcons = Object.fromEntries(Object.entries(emotes).map(([k, d]) => [`emote-${k}`, d])) as Record<
  `emote-${EmoteId}`,
  Drawing
>;
