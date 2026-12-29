/** Tabs, currencies, stage kinds and the places of the game. */
import type { StageKind } from '@game/core';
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

const INK = '#2b2540';
export const flame = (cx: number, top: number, r: number, bottom: number): Drawing => [
  ...solid(drop(cx, top, r, bottom), T.orange, { rim: 1.7, depth: 1.4 }),
  ...fill(drop(cx, top + (bottom - top) * 0.4, r * 0.56, bottom - r * 0.22), '#fff0a8'),
];
/** The lantern of the family with somebody or something in its glass. */
export const lantern = (glass: Tone, within: Drawing): Drawing => [
  ...stroke(arc(24, 9.4, 5.6, 180, 360), T.brass.rim, 4.6),
  ...stroke(arc(24, 9.4, 5.6, 180, 360), T.brass.base, 1.9),
  ...solid('M13 14.4Q13.4 9.6 24 9.6T35 14.4V16.4H13Z', T.brass, { depth: 1.8 }),
  ...solid('M12.6 16H35.4Q41 27 35.4 38H12.6Q7 27 12.6 16Z', glass, { depth: 2.4 }),
  ...within,
  ...stroke('M14.4 20.4Q12.4 27 14.4 33.6', '#ffffff', 2.4),
  ...solid('M12 37H36L38 42.2Q38.6 45 36 45H12Q9.4 45 10 42.2Z', T.brass, { depth: 1.8 }),
];
export const spark = (cx: number, cy: number, r: number, colour = '#fff6cf', rim = '#d9810f'): Drawing =>
  solid(
    star(cx, cy, r, r * 0.42, 4, r * 0.18),
    { base: colour, shade: colour, light: colour, rim },
    { rim: 1.4, flat: true, depth: 0 },
  );

/** Wooden peg doll: head, body, a bit of hair. */
export const peg = (x: number, foot: number, h: number, body: Tone, skin: Tone, hair: Tone): Drawing => {
  const w = h * 0.4;
  const r = h * 0.215;
  const headY = foot - h + r;
  const torso = `M${x - w * 0.42} ${headY + r * 0.5}Q${x} ${headY + r * 0.1} ${x + w * 0.42} ${headY + r * 0.5}L${x + w * 0.62} ${foot - h * 0.06}Q${x + w * 0.62} ${foot} ${x + w * 0.44} ${foot}H${x - w * 0.44}Q${x - w * 0.62} ${foot} ${x - w * 0.62} ${foot - h * 0.06}Z`;
  const head = oval(x, headY, r);
  return [
    ...solid(torso, body, { depth: 2.4 }),
    ...solid(head, skin, { depth: 1.8 }),
    ...inside(
      head,
      fill(
        `M${x - r * 1.2} ${headY - r * 1.3}H${x + r * 1.2}V${headY - r * 0.1}Q${x + r * 0.5} ${headY - r * 0.62} ${x - r * 0.1} ${headY - r * 0.42}Q${x - r * 0.8} ${headY - r * 0.36} ${x - r * 1.2} ${headY + r * 0.1}Z`,
        hair.base,
      ),
    ),
    ...stroke(head, skin.rim, 2),
    ...fill(oval(x - r * 0.36, headY + r * 0.2, r * 0.13, r * 0.18), INK),
    ...fill(oval(x + r * 0.36, headY + r * 0.2, r * 0.13, r * 0.18), INK),
    ...stroke(
      `M${x - r * 0.26} ${headY + r * 0.52}Q${x} ${headY + r * 0.76} ${x + r * 0.26} ${headY + r * 0.52}`,
      INK,
      Math.max(1.1, r * 0.14),
    ),
  ];
};

const dome = 'M8.4 33.4C5.2 30 3.8 26 3.8 21.8C3.8 11.4 12.8 3.4 24 3.4S44.2 11.4 44.2 21.8C44.2 26 42.8 30 39.6 33.4Z';
const potBody = 'M10.6 28H37.4L34.4 42.4Q34 44.6 31.6 44.6H16.4Q14 44.6 13.6 42.4Z';
const bookCover = box(7, 5, 34, 38.6, 5);
const boot =
  'M12 6.4Q12 4.4 14 4.4H25.6Q27.6 4.4 27.6 6.4V19.6C29.6 25 35.4 24.6 39.8 26.4C43.6 28 44.4 31.4 44.2 36.4H9.6C9 30 12.4 25 12 17Z';
export const mistCloud = blob([
  [6.4, 28],
  [9.4, 19],
  [18, 17.4],
  [24.6, 10.4],
  [34.6, 13.4],
  [37.6, 20.4],
  [44, 25.4],
  [42.4, 34.4],
  [33, 38.4],
  [24, 36.4],
  [14, 38.6],
  [7, 35.4],
]);
const hill = 'M3.6 43.6C3.6 30 12.6 20.6 24 20.6S44.4 30 44.4 43.6Q24 46 3.6 43.6Z';
const mega = 'M8.6 20.4L31.8 9.4Q35 8 35.6 11.4L39.8 32.4Q40.4 35.8 37 35.8L12.6 32.8Z';

export const tabIcons = {
  'tab-garden': [
    ...cord(
      curve([
        [24, 29],
        [23.4, 22],
        [24.4, 16],
      ]),
      T.leaf,
      3.2,
    ),
    ...solid(leaf(24, 24, 8.4, 15.4, 6.4), T.leaf, { rim: 1.9 }),
    ...solid(leaf(24.4, 22, 40.6, 14.4, 6), T.leaf, { rim: 1.9 }),
    ...joined(
      [oval(24, 6.3, 3.7), oval(29.4, 10.2, 3.7), oval(27.4, 16, 3.7), oval(20.6, 16, 3.7), oval(18.6, 10.2, 3.7)],
      T.pink,
      { depth: 1.4, rim: 1.8 },
    ),
    ...solid(oval(24, 11.6, 3.4), T.lemon, { rim: 1.5, depth: 1 }),
    ...solid(potBody, T.coral, { depth: 3.4 }),
    ...solid(box(7.6, 25, 32.8, 7.4, 3), T.coral, { depth: 2.2 }),
    ...fill(oval(19.4, 37, 1.5, 1.8), INK),
    ...fill(oval(28.6, 37, 1.5, 1.8), INK),
    ...stroke('M22 39.6Q24 41.4 26 39.6', INK, 1.7),
  ],
  'tab-album': [
    ...solid(box(9.4, 7.4, 33.4, 38, 4), T.cream, { depth: 3 }),
    ...stroke(line([12, 42.4], [40, 42.4]), T.cream.rim, 1.1, 0.5),
    ...solid(bookCover, T.teal, { depth: 3 }),
    ...inside(bookCover, fill('M0 0H13.4V48H0Z', T.teal.shade)),
    ...stroke(bookCover, T.teal.rim, 2.1),
    ...stroke(line([13.4, 6.4], [13.4, 42.4]), T.teal.rim, 1.5),
    ...solid(heart(27.4, 22, 17, 15.6), T.coral, { rim: 1.9, depth: 2.2 }),
    ...shine(22.4, 18.6, 1.9, 1.2),
    ...stroke(line([20.6, 36.4], [34.2, 36.4]), '#c9f3ea', 2.6),
  ],
  'tab-globe': [
    ...fill(dome, '#bfe6fb'),
    ...inside(dome, [
      ...fill(oval(35, 12.6, 3.8), '#fff3b8'),
      ...fill(oval(12, 14, 4.4, 1.9), '#ffffff', 0.9),
      ...fill(oval(16, 12.6, 3.6, 2.2), '#ffffff', 0.9),
      ...fill('M-2 27Q8 17.4 21 23.4T50 22V40H-2Z', '#7cc35c'),
      ...solid(
        poly(
          [
            [13.6, 27],
            [13.6, 19.4],
            [20.8, 13.4],
            [28, 19.4],
            [28, 27],
          ],
          1.4,
        ),
        T.cream,
        { rim: 1.6, depth: 1.4 },
      ),
      ...solid(
        poly(
          [
            [10.4, 20.4],
            [20.8, 10.4],
            [31.2, 20.4],
          ],
          1.6,
        ),
        T.coral,
        { rim: 1.6, depth: 1.2 },
      ),
      ...fill(box(18.6, 21, 4.6, 7, 1.8), '#8a5236'),
      ...cord(line([35.6, 28], [35.6, 22]), T.wood, 1.7),
      ...solid(oval(35.6, 19.6, 4.4, 4.8), T.leaf, { rim: 1.5, depth: 1.4 }),
      ...fill('M-2 31Q12 24.6 25 28.6T50 27V44H-2Z', '#58a548'),
    ]),
    ...stroke(dome, '#3476a8', 2.3),
    ...stroke(arc(24, 21.8, 16.8, 186, 232), '#ffffff', 2.8, 0.9),
    ...solid('M10 32H38L41.6 41.2Q42.4 44.6 39 44.6H9Q5.6 44.6 6.4 41.2Z', T.wood, { depth: 2.8 }),
    ...solid(box(17.4, 35.6, 13.2, 5.4, 2), T.brass, { rim: 1.4, depth: 1 }),
  ],
  'tab-saga': [
    ...solid(hill, T.leaf, { depth: 3 }),
    ...inside(hill, [
      ...stroke('M16 48C16 40.6 34.6 40.4 33.6 34.4C32.8 30 19.4 31 20.4 26C21 23 24 22.4 24.4 19', '#a7793f', 8),
      ...stroke('M16 48C16 40.6 34.6 40.4 33.6 34.4C32.8 30 19.4 31 20.4 26C21 23 24 22.4 24.4 19', '#ffeec6', 5.4),
    ]),
    ...stroke(hill, T.leaf.rim, 2.1),
    ...cord(line([24.4, 22.6], [24.4, 4.6]), T.wood, 2.4),
    ...solid('M25.4 4.4Q31 2.4 35 5T43.4 5.4V15.6Q39 17.4 35 15T25.4 14.8Z', T.coral, { rim: 1.9, depth: 2 }),
  ],
  'tab-family': [
    ...peg(17, 44.4, 39.6, T.teal, T.skin, T.brown),
    ...peg(34, 44.4, 28.4, T.coral, tone('#a5694a', { rim: '#54301c' }), T.ink),
    ...solid(heart(37, 9.4, 11, 10.2), T.red, { rim: 1.8, depth: 1.6 }),
  ],
} satisfies Record<string, Drawing>;

export const currencyIcons = {
  light: lantern(tone('#ffe9a6', { shade: '#ffcf62', light: '#ffffff', rim: '#83500f' }), flame(24, 16.6, 7, 36.6)),
  buttons: [
    ...solid(oval(24, 24.6, 20), T.teal, { depth: 3.6 }),
    ...solid(oval(24, 24, 13.4), tone('#1f9c91', { light: '#167b74', shade: '#4cc9bb', rim: '#0f6f6c' }), {
      rim: 1.5,
      depth: 2,
    }),
    ...[
      [18.6, 18.6],
      [29.4, 18.6],
      [18.6, 29.4],
      [29.4, 29.4],
    ].flatMap(([x, y]) => fill(oval(x!, y!, 2.7), '#0d4e53')),
    ...stroke(line([18.6, 18.6], [29.4, 29.4]) + line([29.4, 18.6], [18.6, 29.4]), '#ffe9c0', 2.4),
    ...stroke(arc(24, 24.6, 16.8, 196, 244), '#ffffff', 2.4, 0.75),
  ],
  thread: [
    ...cord('M36 31C43 32 44.6 36.6 41 39.4S33 42.6 34.4 45.4', T.berry, 1.5, 1.2),
    ...solid(box(12.4, 12, 23.2, 25, 3), T.berry, { depth: 3 }),
    ...inside(
      box(12.4, 12, 23.2, 25, 3),
      stroke('M10 18.4L38 15.4M10 23L38 20M10 27.6L38 24.6M10 32.2L38 29.2M10 36.8L38 33.8', '#8f2358', 1.5, 0.7),
    ),
    ...stroke(box(12.4, 12, 23.2, 25, 3), T.berry.rim, 2.1),
    ...solid(box(8, 4, 32, 9, 4), T.sand, { depth: 2 }),
    ...solid(box(8, 35.4, 32, 9, 4), T.sand, { depth: 2 }),
    ...shine(15.4, 7.6, 3.4, 1, 0, 0.7),
  ],
} satisfies Record<string, Drawing>;

const kinds = {
  walk: [
    ...solid(boot, T.coral, { depth: 3.2 }),
    ...inside(boot, fill('M10 30Q22 26.4 46 31V40H8Z', T.coral.shade)),
    ...stroke(boot, T.coral.rim, 2.1),
    ...solid(box(6.6, 34.6, 38.6, 8.4, 3.6), T.cream, { depth: 2 }),
    ...solid(box(10, 3.6, 19.4, 7, 3.2), T.cream, { depth: 1.6 }),
    ...stroke(
      line([22.4, 16.6], [28.4, 15.6]) + line([23.4, 21], [29.6, 19.6]) + line([26, 25], [31.4, 22.8]),
      '#fff3d9',
      2.3,
    ),
    ...shine(15.6, 16.4, 1.2, 3, 4, 0.6),
  ],
  purify: [
    ...solid(mistCloud, tone('#cbd9ee', { shade: '#a9bedd', light: '#ffffff', rim: '#5b75a3' }), { depth: 3.4 }),
    ...stroke('M12.4 30.6Q15 27 18.6 29.6M29 31.6Q33 28.6 36 31', '#7f97bd', 2, 0.8),
    ...spark(31, 21.4, 11.4, '#ffe58a'),
    ...spark(15.6, 11, 5.4, '#ffe58a'),
    ...spark(40.6, 9, 4.4, '#ffe58a'),
  ],
  well: [
    ...cord(line([11.4, 31], [11.4, 16]), T.wood, 3),
    ...cord(line([36.6, 31], [36.6, 16]), T.wood, 3),
    ...stroke(line([24, 14], [24, 22]), T.wood.rim, 1.6),
    ...solid(
      poly(
        [
          [18.6, 20.4],
          [29.4, 20.4],
          [27.8, 28.4],
          [20.2, 28.4],
        ],
        1.4,
      ),
      T.brass,
      { rim: 1.7, depth: 1.2 },
    ),
    ...solid(
      poly(
        [
          [2.8, 18.6],
          [24, 3],
          [45.2, 18.6],
        ],
        3,
      ),
      T.coral,
      { depth: 2.6 },
    ),
    ...stroke('M12.4 12.8L15.4 17.6M24 5.6V17.6M35.6 12.8L32.6 17.6', T.coral.rim, 1.4, 0.55),
    ...solid('M7 29.6H41L39 42Q38.6 44.6 36 44.6H12Q9.4 44.6 9 42Z', T.stone, { depth: 3 }),
    ...inside(
      'M7 29.6H41L39 42Q38.6 44.6 36 44.6H12Q9.4 44.6 9 42Z',
      stroke('M4 37.2H44M17 30V37M29 30V37M12 37.4V46M23 37.4V46M34 37.4V46', T.stone.rim, 1.4, 0.6),
    ),
    ...solid(box(5.4, 26.6, 37.2, 6.4, 2.8), T.stone, { depth: 1.6 }),
  ],
  care: [
    ...solid(heart(28, 14.4, 21, 19.6), T.red, { depth: 2.8 }),
    ...shine(21.4, 10, 2.2, 1.3),
    ...cord(line([10.6, 6.4], [15.4, 24]), T.wood, 3),
    ...solid('M4.4 24.4H43.6C43.6 36 36.4 42.6 28.6 43.2V44.6H19.4V43.2C11.6 42.6 4.4 36 4.4 24.4Z', T.sky, {
      depth: 3.4,
    }),
    ...stroke('M9.4 31.4Q24 36 38.6 31.4', '#ffffff', 2.4, 0.9),
    ...solid(box(3, 21.4, 42, 6, 2.8), T.sky, { depth: 1.4 }),
  ],
  album: [
    ...solid('M24 13C18 8.4 10.4 7.6 3.6 9.6V39.4C10.4 37.6 18 38.4 24 42.6Z', T.cream, { depth: 2.6 }),
    ...solid('M24 13C30 8.4 37.6 7.6 44.4 9.6V39.4C37.6 37.6 30 38.4 24 42.6Z', T.cream, { depth: 2.6 }),
    ...solid(heart(13.6, 22.4, 12.4, 11.4), T.coral, { rim: 1.7, depth: 1.6 }),
    ...solid(oval(34.4, 22.4, 6, 5.8), T.leaf, { rim: 1.7, depth: 1.6 }),
    ...fill(oval(32.6, 22, 0.8, 1), INK),
    ...fill(oval(36.2, 22, 0.8, 1), INK),
    ...stroke('M9 32.4H18.4M30 32.4H39.4', T.sand.shade, 2.4),
    ...solid('M34.4 5.4H40.6V15.4L37.5 12.8L34.4 15.4Z', T.berry, { rim: 1.6, depth: 1.2 }),
  ],
  together: [
    ...solid(
      blob(
        [
          [6.4, 44],
          [5.8, 30],
          [8, 17.6],
          [11.4, 18],
          [12.4, 9.4],
          [16, 8.6],
          [17.4, 5.8],
          [20.8, 6.4],
          [23, 9.4],
          [25.4, 11.6],
          [26, 26],
          [22.6, 34],
          [23.4, 44],
        ],
        0.8,
      ),
      T.skin,
      { depth: 2.8 },
    ),
    ...stroke('M12.6 18.6V25M17.4 17V24.4M22 18V24.6', T.skin.rim, 1.6, 0.6),
    ...solid(
      blob(
        [
          [42, 45],
          [43, 34],
          [41, 24.6],
          [38.6, 24.4],
          [37.6, 18.8],
          [35, 18.4],
          [33.6, 16.6],
          [31.2, 17.6],
          [29.6, 20.4],
          [27.4, 22.6],
          [28, 32.4],
          [31, 37.6],
          [30.8, 45],
        ],
        0.8,
      ),
      tone('#a5694a', { rim: '#54301c' }),
      { depth: 2.2 },
    ),
    ...stroke('M37.4 26V30M33.6 25.6V30', '#54301c', 1.4, 0.6),
    ...spark(27.6, 7, 6.2, '#ffe58a'),
    ...spark(38.6, 10, 4, '#ffe58a'),
  ],
  match: [
    ...cord('M14 33L17 41.4Q18 44 20.6 43.4L23 42.8Q25 42.2 24.2 39.8L22.4 34.4', T.slate, 3),
    ...solid(mega, T.berry, { depth: 3.2 }),
    ...solid(oval(37.2, 22.4, 4.8, 13.2, -11), T.pink, { depth: 1.8 }),
    ...solid('M9.4 20L14.6 17.6L17 33.4L12.6 32.8Q7.4 32 6.6 27.4T9.4 20Z', T.lemon, { rim: 1.9, depth: 1.8 }),
    ...stroke('M42.6 10.6L45.6 7.4M44.8 18L48 17M36.6 5.8L37 2.4', '#d9810f', 2.6),
  ],
  guardian: [
    ...solid(
      twin(24, [
        [24, 13.4],
        [35, 15.6],
        [43.4, 26],
        [43.8, 38],
        [38, 44],
        [24, 44.8],
      ]),
      tone('#8fa3cf', { rim: '#3f4d85' }),
      { depth: 3.8 },
    ),
    ...stroke('M12.6 28.6Q16.4 32.4 20.2 28.6M27.8 28.6Q31.6 32.4 35.4 28.6', INK, 2.6),
    ...stroke('M21 36Q24 38.6 27 36', INK, 2.2),
    ...fill(oval(11.4, 34, 3, 1.9), '#f7a6c4', 0.85),
    ...fill(oval(36.6, 34, 3, 1.9), '#f7a6c4', 0.85),
    ...solid('M12.6 17.4L10.4 5.4L18 10.6L24 2.6L30 10.6L37.6 5.4L35.4 17.4Q24 21 12.6 17.4Z', T.honey, { depth: 2.2 }),
    ...fill(oval(24, 13.4, 1.9), '#ea4b45'),
    ...fill(oval(17.2, 14, 1.4), '#27aca0'),
    ...fill(oval(30.8, 14, 1.4), '#27aca0'),
  ],
} satisfies Record<StageKind, Drawing>;

export const stageIcons = Object.fromEntries(Object.entries(kinds).map(([k, d]) => [`stage-${k}`, d])) as Record<
  `stage-${StageKind}`,
  Drawing
>;
