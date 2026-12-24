/** One picture for every kind of festival. A new festival picks one of these names. */
import type { Drawing } from './draw.ts';
import {
  blob,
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
  shine,
  solid,
  star,
  stroke,
  T,
  tone,
  twin,
} from './draw.ts';
import { flame, peg, spark } from './places.ts';

const INK = '#2b2540';

const palm = blob(
  [
    [13, 41],
    [10.4, 33],
    [6.4, 27.4],
    [3.6, 23.4],
    [6.6, 20.8],
    [11, 23.6],
    [13.6, 26],
    [12.4, 17],
    [12, 10],
    [15.6, 8.8],
    [17.6, 13.6],
    [19.4, 20.4],
    [20, 12],
    [21.4, 4.6],
    [25.2, 4.8],
    [25.8, 12],
    [25.6, 20.4],
    [28.4, 13],
    [31.6, 7],
    [34.8, 8.6],
    [33.4, 15.6],
    [31.4, 23],
    [35.4, 19],
    [39.4, 16.2],
    [41.8, 19],
    [39, 24],
    [35.6, 31],
    [33.4, 38.6],
    [30.6, 43.4],
    [22, 44.4],
  ],
  0.92,
);
const palmTone = tone('#fb8fb4', { rim: '#8f2b62' });
const rocketBody =
  'M24 2.6C31.4 8.4 35 16.4 35 25.4C35 30 34 34 32.4 37H15.6C14 34 13 30 13 25.4C13 16.4 16.6 8.4 24 2.6Z';
const satchel = box(6.4, 13, 35.2, 29, [6, 7]);
const icePop = 'M12 18C12 9.4 16.8 4.4 24 4.4S36 9.4 36 18V31Q36 35 32 35H16Q12 35 12 31Z';
const mask = twin(
  24,
  [
    [24, 13.4],
    [32, 10.4],
    [43.4, 11.4],
    [44, 22],
    [38, 31.6],
    [29.6, 31.4],
    [24, 26.6],
  ],
  0.9,
);
const umbrella =
  'M3.4 26.4C3.4 13.4 12.6 5.4 24 5.4S44.6 13.4 44.6 26.4Q41 22.4 37.4 26.2Q34 22.4 30.8 26.2Q27.4 22.4 24 26.2Q20.6 22.4 17.2 26.2Q14 22.4 10.6 26.2Q7 22.4 3.4 26.4Z';

export const festivalIcons = {
  /** Light in the longest nights. */
  candle: [
    ...fill(oval(24, 14, 13), '#ffe58a', 0.55),
    ...flame(24, 3, 5.6, 20),
    ...stroke(line([24, 19], [24, 23]), INK, 1.8),
    ...solid('M14.4 25.4Q14.4 22 18 22H30Q33.6 22 33.6 25.4V40H14.4Z', T.cream, { depth: 2.8 }),
    ...solid(
      'M14.4 25.4Q14.4 22 18 22H30Q33.6 22 33.6 25.4V31.4Q32.4 34 31.2 31.4V29Q30 27 28.6 29V34Q27 37 25.4 34V29.6Q23.6 27.6 22 29.6V31Q20.4 33.6 18.8 31V28.4Q16.4 26.6 14.4 28.4Z',
      T.white,
      { rim: 1.5, depth: 1 },
    ),
    ...cord('M39 38.4A4.4 4.4 0 1 0 39.4 33.6', T.brass, 2.6),
    ...solid('M5.4 37.4H42.6Q41.4 45 34 45H14Q6.6 45 5.4 37.4Z', T.brass, { depth: 2 }),
  ],
  /** Paper lanterns at dusk. */
  lantern: [
    ...cord(
      curve([
        [4.4, 5.4],
        [15, 8],
        [26, 7.4],
      ]),
      T.wood,
      2.6,
    ),
    ...stroke(line([24, 7.4], [24, 12]), T.wood.rim, 1.6),
    ...solid(oval(24, 25.6, 15.4, 13.4), T.orange, { depth: 3.4 }),
    ...fill(oval(24, 26.6, 7.6, 8.6), '#fff0a8', 0.85),
    ...stroke('M17 14C11.4 20 11.4 31.4 17 37.4M31 14C36.6 20 36.6 31.4 31 37.4M24 12.2V39', T.orange.rim, 1.4, 0.5),
    ...solid(box(17, 10.4, 14, 4.4, 1.8), T.brass, { rim: 1.7, depth: 1 }),
    ...solid(box(17, 36.6, 14, 4.4, 1.8), T.brass, { rim: 1.7, depth: 1 }),
    ...cord('M20.4 41.6V44.6M24 41.6V46M27.6 41.6V44.6', T.red, 1.4, 1),
    ...shine(13.6, 22, 1.2, 3, 12),
  ],
  /** Colours for everybody. */
  paint: [
    ...solid(palm, palmTone, { depth: 3 }),
    ...inside(palm, [
      ...fill('M-4 -4H16.4L19 22L8 32H-4Z', '#ffd34f'),
      ...fill('M18.4 0H28L26 22H19.4Z', '#4fcbd9'),
      ...fill('M27 0H40L33 24H27Z', '#8fce58'),
      ...fill(oval(23.4, 32, 7.6, 7), '#ff9a3d'),
      ...fill(oval(14.4, 41, 5, 4), '#9168d0'),
    ]),
    ...stroke(palm, palmTone.rim, 2.1),
    ...fill(drop(41.6, 28.6, 2.6, 37.6), '#4fcbd9'),
    ...stroke(drop(41.6, 28.6, 2.6, 37.6), '#136b83', 1.5),
    ...fill(oval(7.4, 10.4, 2.2), '#ff5d8f'),
    ...fill(oval(41.4, 8.6, 2.6), '#ffb02e'),
  ],
  /** Spring. */
  sprout: [
    ...solid('M5.4 38.6C10 29.4 38 29.4 42.6 38.6Q42 45 24 45T5.4 38.6Z', T.cocoa, { depth: 2.4 }),
    ...cord(
      curve([
        [24, 34],
        [23, 26],
        [24.6, 17],
      ]),
      T.leaf,
      3.4,
    ),
    ...solid('M24.4 19C26 9.6 34 5 44 6.4C43.6 16.4 35.4 23 24.4 19Z', T.leaf, { depth: 2.6 }),
    ...solid('M23.6 22C21.6 13.4 14 9.6 4.6 11.4C5.6 20.6 13.6 26 23.6 22Z', T.lime, { depth: 2.4 }),
    ...stroke('M26.6 17.4Q33 14.4 38.6 10M21.6 20.4Q15.6 18 10 14.8', T.leaf.rim, 1.5, 0.55),
    ...fill(oval(14.4, 38, 1.4), '#c99a72'),
    ...fill(oval(32.4, 40, 1.6), '#c99a72'),
  ],
  /** People who belong together. */
  photo: [
    ...stroke('M12 13L24 4.4L36 13', T.wood.rim, 1.9),
    ...fill(oval(24, 4.6, 2.2), T.wood.rim),
    ...solid(box(4.4, 11.4, 39.2, 33, 4), T.wood, { depth: 2.8 }),
    ...solid(box(9.4, 16.4, 29.2, 23, 2), tone('#bfe6fb', { rim: '#653519' }), { rim: 1.8, depth: 0 }),
    ...inside(box(9.4, 16.4, 29.2, 23, 2), [
      ...fill('M0 33Q24 28 48 33V46H0Z', '#8fce58'),
      ...peg(18, 41, 21, T.teal, T.skin, T.brown),
      ...peg(30, 41, 18, T.coral, tone('#a5694a', { rim: '#54301c' }), T.ink),
      ...fill(oval(34.4, 20.4, 2.6), '#ffe066'),
    ]),
    ...stroke(box(9.4, 16.4, 29.2, 23, 2), '#653519', 1.8),
  ],
  /** The longest day. */
  sun: [
    ...solid(star(24, 24, 22, 14.4, 12, 3), T.orange, { depth: 2.6 }),
    ...solid(oval(24, 24, 13.2), T.lemon, { rim: 1.9, depth: 2.6 }),
    ...fill(oval(19.2, 22.6, 1.6, 2.1), INK),
    ...fill(oval(28.8, 22.6, 1.6, 2.1), INK),
    ...stroke('M19.6 27.4Q24 31.6 28.4 27.4', INK, 2.1),
    ...fill(oval(15.6, 26.8, 2.2, 1.5), '#ff9f6b'),
    ...fill(oval(32.4, 26.8, 2.2, 1.5), '#ff9f6b'),
    ...shine(18.4, 15.6, 2.4, 1.2, -24),
  ],
  rocket: [
    ...flame(24, 34.4, 5, 47),
    ...solid('M14 24.4L5.6 33.4V41.4L15.6 36Z', T.coral, { rim: 1.9, depth: 1.6 }),
    ...solid('M34 24.4L42.4 33.4V41.4L32.4 36Z', T.coral, { rim: 1.9, depth: 1.6 }),
    ...solid(rocketBody, T.white, { depth: 3.4 }),
    ...inside(rocketBody, fill('M10 0H38V13H10Z', T.coral.base)),
    ...stroke(rocketBody, T.slate.rim, 2.1),
    ...solid(oval(24, 21.4, 5.6), T.sky, { rim: 2, depth: 1.6 }),
    ...shine(22, 19.4, 1.4, 0.9),
    ...stroke('M17.4 32.4H30.6', T.coral.base, 2.6),
  ],
  'ice-pop': [
    ...solid(box(20.6, 33, 6.8, 13, 3), T.sand, { rim: 1.9, depth: 1.4 }),
    ...solid(icePop, T.pink, { depth: 3 }),
    ...inside(icePop, [
      ...fill('M8 24Q14 21 20 24T32 24T44 24V40H8Z', '#ffd34f'),
      ...fill('M8 30.6Q14 27.6 20 30.6T32 30.6T44 30.6V40H8Z', '#8fce58'),
    ]),
    ...stroke(icePop, T.pink.rim, 2.1),
    ...stroke('M19.4 11.4V20M28.6 11.4V20', '#ffffff', 2.6, 0.8),
  ],
  satchel: [
    ...cord('M16 14C16 4.6 32 4.6 32 14', T.wood, 2.8),
    ...solid(satchel, T.teal, { depth: 3 }),
    ...solid('M6.4 19Q6.4 13 12.4 13H35.6Q41.6 13 41.6 19V26Q24 33.6 6.4 26Z', T.coral, { depth: 2.6 }),
    ...solid(box(12.4, 23, 5.6, 9, 1.8), T.brass, { rim: 1.6, depth: 1 }),
    ...solid(box(30, 23, 5.6, 9, 1.8), T.brass, { rim: 1.6, depth: 1 }),
    ...solid(star(24, 21, 4.4, 2.1, 5, 0.8), T.lemon, { rim: 1.3, depth: 0 }),
    ...stroke('M12 37.4H36', '#c9f3ea', 1.8, 0.8),
  ],
  'full-moon': [
    ...solid(oval(24, 21, 17.4), T.lemon, { depth: 3.4 }),
    ...fill(oval(17, 15.4, 3), '#f3c352', 0.8),
    ...fill(oval(31, 26.4, 3.6), '#f3c352', 0.8),
    ...fill(oval(29.6, 12.4, 1.9), '#f3c352', 0.8),
    ...cord(
      curve([
        [8, 46],
        [12, 36],
        [17.4, 27.4],
      ]),
      T.tan,
      1.9,
      1.1,
    ),
    ...cord(
      curve([
        [40, 46],
        [36, 36],
        [30.6, 27.4],
      ]),
      T.tan,
      1.9,
      1.1,
    ),
    ...[
      [17.4, 27, 40],
      [13.4, 30.4, 30],
      [18.4, 32, 60],
      [10.6, 36, 26],
      [15.8, 37.6, 58],
    ].flatMap(([x, y, a]) => solid(oval(x!, y!, 2, 3.4, a!), T.honey, { rim: 1.4, depth: 0.9 })),
    ...[
      [30.6, 27, -40],
      [34.6, 30.4, -30],
      [29.6, 32, -60],
      [37.4, 36, -26],
      [32.2, 37.6, -58],
    ].flatMap(([x, y, a]) => solid(oval(x!, y!, 2, 3.4, a!), T.honey, { rim: 1.4, depth: 0.9 })),
  ],
  mask: [
    ...cord(
      curve([
        [42.6, 20],
        [45, 27],
        [42.4, 34],
        [44.4, 41],
      ]),
      T.berry,
      1.8,
      1.1,
    ),
    ...cord(
      curve([
        [5.4, 20],
        [3, 27],
        [5.6, 34],
        [3.6, 41],
      ]),
      T.berry,
      1.8,
      1.1,
    ),
    ...solid(leaf(24, 14, 19, 1.6, 4), T.teal, { rim: 1.7, depth: 1.2 }),
    ...solid(leaf(25, 14, 30.6, 2, 4), T.honey, { rim: 1.7, depth: 1.2 }),
    ...solid(mask, T.violet, { depth: 3 }),
    ...solid(oval(15.2, 20.6, 5, 3.8, 14), tone('#fff6e2', { shade: '#e8d6f5', rim: '#46297f' }), {
      rim: 1.8,
      depth: 1.2,
    }),
    ...solid(oval(32.8, 20.6, 5, 3.8, -14), tone('#fff6e2', { shade: '#e8d6f5', rim: '#46297f' }), {
      rim: 1.8,
      depth: 1.2,
    }),
    ...fill(oval(24, 17.4, 1.7), '#ffe066'),
    ...fill(oval(9.4, 15.4, 1.3), '#ffe066'),
    ...fill(oval(38.6, 15.4, 1.3), '#ffe066'),
  ],
  umbrella: [
    ...cord('M24 24V38.6Q24 43.6 28.4 43.6T32.8 39.6', T.wood, 2.6),
    ...stroke(line([24, 5.4], [24, 2.6]), T.wood.rim, 3.4),
    ...solid(umbrella, T.coral, { depth: 2.8 }),
    ...inside(umbrella, [
      ...fill('M24 4C15 10 13 18 14 28H34C35 18 33 10 24 4Z', '#ffe066'),
      ...stroke('M24 5.4C15.6 11.4 13.8 18.6 13.8 27M24 5.4C32.4 11.4 34.2 18.6 34.2 27', T.coral.rim, 1.5, 0.6),
    ]),
    ...stroke(umbrella, T.coral.rim, 2.1),
    ...fill(drop(8, 32.6, 2.2, 40.4), '#6fbdf2'),
    ...fill(drop(40.6, 31.4, 2.2, 39.2), '#6fbdf2'),
    ...fill(drop(14.4, 37, 1.7, 43.2), '#6fbdf2'),
  ],
  pumpkin: [
    ...cord(
      curve([
        [24, 14],
        [23.4, 8.4],
        [28, 5],
      ]),
      T.pine,
      3,
    ),
    ...joined(
      [
        oval(11.6, 28.4, 8, 12.6),
        oval(36.4, 28.4, 8, 12.6),
        oval(17.6, 28.4, 8.6, 14),
        oval(30.4, 28.4, 8.6, 14),
        oval(24, 28.4, 7.6, 14.8),
      ],
      T.orange,
      { depth: 2 },
    ),
    ...fill(oval(17, 26.6, 1.9, 2.5), INK),
    ...fill(oval(31, 26.6, 1.9, 2.5), INK),
    ...stroke('M18.4 33Q24 38.4 29.6 33', INK, 2.3),
  ],
  snowman: [
    ...solid(oval(24, 34, 13.4, 11.6), T.white, { depth: 3 }),
    ...solid(oval(24, 18.4, 9.4, 9), T.white, { depth: 2.4 }),
    ...solid(box(13.8, 8.6, 20.4, 3.8, 1.8), T.ink, { rim: 1.4, depth: 0.8 }),
    ...solid(box(17.4, 1.6, 13.2, 9, 2), T.ink, { rim: 1.4, depth: 1.4 }),
    ...fill('M17.4 7.4H30.6V9.4H17.4Z', '#f4745c'),
    ...solid(box(14.4, 24, 19.2, 4.4, 2.2), T.coral, { rim: 1.6, depth: 1 }),
    ...solid(box(27.6, 26, 4.6, 9.4, 1.8), T.coral, { rim: 1.6, depth: 1 }),
    ...fill(oval(20.4, 16.6, 1.3, 1.6), INK),
    ...fill(oval(27.6, 16.6, 1.3, 1.6), INK),
    ...solid('M23.6 18.6L31.4 20.4L23.6 21.6Z', T.orange, { rim: 1.1, depth: 0 }),
    ...fill(oval(22, 33, 1.2), INK),
    ...fill(oval(22, 38, 1.2), INK),
  ],
  fireworks: [
    ...stroke(
      'M24 23V12M24 23L33 14.6M24 23L36.4 22M24 23L33.4 31M24 23V34M24 23L14.6 31M24 23L11.6 22M24 23L15 14.6',
      '#d9447f',
      3.4,
    ),
    ...stroke(
      'M24 23V12M24 23L33 14.6M24 23L36.4 22M24 23L33.4 31M24 23V34M24 23L14.6 31M24 23L11.6 22M24 23L15 14.6',
      '#ffc23d',
      1.6,
    ),
    ...[
      [24, 7],
      [36.6, 11],
      [42.4, 22],
      [37.6, 35],
      [24, 40],
      [10.4, 35],
      [5.6, 22],
      [11.4, 11],
    ].flatMap(([x, y], i) =>
      solid(oval(x!, y!, 2.6), [T.teal, T.honey, T.coral, T.sky][i % 4]!, { rim: 1.4, depth: 0.8 }),
    ),
    ...spark(24, 23, 6.6, '#fff6cf'),
  ],
  mug: [
    ...stroke('M17 13.4Q14 10.8 17 8.2T17 3M27 12Q24 9.4 27 6.8T27 1.6', '#b7a7c4', 2.2),
    ...cord('M34 21.4H37.4A6 6 0 0 1 37.4 33.8H33', T.red, 3.8),
    ...solid('M9 16H35.4L33.6 38.6Q33 43.4 28.4 43.4H16Q11.4 43.4 10.8 38.6Z', T.red, { depth: 3.4 }),
    ...solid(oval(22.2, 16.4, 13.4, 3.8), T.cocoa, { rim: 1.9, depth: 1 }),
    ...solid(box(15.6, 13.4, 5.4, 4.4, 1.4), T.white, { rim: 1.3, depth: 0.8 }),
    ...solid(box(23.4, 14.2, 5.4, 4.4, 1.4), T.white, { rim: 1.3, depth: 0.8 }),
    ...solid(star(22.2, 30, 7, 3.4, 5, 1.2), T.white, { rim: 0, depth: 1 }),
  ],
  balloon: [
    ...stroke(
      curve([
        [24, 34],
        [21.6, 38],
        [26, 42],
        [23.4, 46],
      ]),
      T.berry.rim,
      1.9,
    ),
    ...solid(oval(24, 18.6, 14.4, 16), T.berry, { depth: 3.8 }),
    ...solid('M20.6 37.4L24 33L27.4 37.4Z', T.berry, { rim: 1.7, depth: 0.8 }),
    ...shine(17.4, 11.6, 2.4, 4.4, 34),
  ],
  parcel: [
    ...solid(box(7, 20, 34, 24, 3), T.teal, { depth: 3 }),
    ...fill('M20 20H28V44H20Z', '#ffc23d'),
    ...stroke('M20 21V43M28 21V43', '#a3590f', 1.5),
    ...solid(box(4.4, 14, 39.2, 9, 3), T.teal, { depth: 2 }),
    ...solid('M20 14H28V23H20Z', T.honey, { rim: 1.5, depth: 1 }),
    ...solid('M24 13C19 3.4 9.6 2.6 10.4 9C11 13.4 18 14 24 13Z', T.honey, { rim: 1.8, depth: 1.6 }),
    ...solid('M24 13C29 3.4 38.4 2.6 37.6 9C37 13.4 30 14 24 13Z', T.honey, { rim: 1.8, depth: 1.6 }),
    ...solid(oval(24, 12.4, 3), T.honey, { rim: 1.6, depth: 0.8 }),
  ],
} satisfies Record<string, Drawing>;
