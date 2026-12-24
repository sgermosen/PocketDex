/** The eight feelings. Each face also has its own outline, so nobody has to tell them apart by colour. */
import type { MoodId } from '@game/core';
import { MOOD_COLOURS } from '../theme/colours.ts';
import type { Drawing } from './draw.ts';
import { blob, cord, curve, drop, fill, inside, line, oval, shine, solid, stroke, T, tone, twin } from './draw.ts';

const INK = '#2b2540';
const mood = (id: MoodId) => tone(MOOD_COLOURS[id]);

/** Shiny eye; look moves the pupil inside the white. */
const eye = (x: number, y: number, r: number, lookX = 0, lookY = 0, pupil = 0.62): Drawing => [
  ...fill(oval(x, y, r, r * 1.12), '#ffffff'),
  ...stroke(oval(x, y, r, r * 1.12), INK, 1.3, 0.5),
  ...fill(oval(x + lookX, y + lookY, r * pupil, r * pupil * 1.08), INK),
  ...fill(oval(x + lookX - r * 0.2, y + lookY - r * 0.26, r * 0.22), '#ffffff'),
];
const dot = (x: number, y: number, r = 2.3): Drawing => [
  ...fill(oval(x, y, r, r * 1.2), INK),
  ...fill(oval(x - r * 0.3, y - r * 0.42, r * 0.34), '#ffffff'),
];
const cheeks = (x1: number, x2: number, y: number, colour: string, r = 3): Drawing => [
  ...fill(oval(x1, y, r, r * 0.72), colour, 0.75),
  ...fill(oval(x2, y, r, r * 0.72), colour, 0.75),
];
const ink = (d: string, width = 2.3): Drawing => stroke(d, INK, width);

const grumpyHead = twin(24, [
  [24, 10],
  [33, 11],
  [41, 19],
  [42.6, 29],
  [37.6, 39.6],
  [24, 43.4],
]);
const gloomyHead = twin(24, [
  [24, 17.4],
  [31.6, 20],
  [38, 29],
  [42.6, 38.6],
  [36.4, 44.4],
  [24, 45],
]);
const shyHead = twin(24, [
  [24, 8],
  [35, 10.6],
  [42, 21],
  [41, 33],
  [34.6, 41.4],
  [24, 43],
]);
const sillyHead = blob([
  [22, 9.4],
  [34, 9],
  [42.4, 18],
  [41, 31],
  [32, 41],
  [19, 42],
  [8.6, 33],
  [7, 20.6],
  [12.6, 12],
]);
const curiousHead = twin(24, [
  [24, 13],
  [34, 15.4],
  [40.6, 25],
  [39.6, 36],
  [33, 43],
  [24, 44.6],
]);
const sleepyHead = twin(24, [
  [24, 13],
  [35, 15.6],
  [42.6, 26],
  [42, 36],
  [35, 43.4],
  [24, 44.6],
]);

export const moodIcons = {
  grumpy: [
    ...cord(
      curve([
        [24, 12],
        [20.6, 7.6],
        [24.8, 5.4],
        [28.4, 8.2],
        [25.6, 10.4],
      ]),
      mood('grumpy'),
      2.8,
    ),
    ...cord(
      curve([
        [5.6, 14.6],
        [3, 11],
        [6.2, 8.2],
        [4.6, 4.6],
      ]),
      T.white,
      2.3,
    ),
    ...cord(
      curve([
        [42.4, 14.6],
        [45, 11],
        [41.8, 8.2],
        [43.4, 4.6],
      ]),
      T.white,
      2.3,
    ),
    ...solid(grumpyHead, mood('grumpy'), { depth: 3.6 }),
    ...cheeks(11.8, 36.2, 32.6, '#bf3a35', 4),
    ...dot(17.2, 27.2, 2.5),
    ...dot(30.8, 27.2, 2.5),
    ...ink('M11.4 21.2Q16.4 20.6 21.2 24.4M36.6 21.2Q31.6 20.6 26.8 24.4', 3.4),
    ...ink('M19.6 36.6Q24 33 28.4 36.6', 2.7),
    ...shine(14.6, 16.6, 3, 1.4),
  ],
  gloomy: [
    ...stroke(
      line([11, 15], [9.4, 19.4]) + line([37.6, 15], [36, 19.4]) + line([40.6, 19], [39.4, 22.6]),
      T.sky.rim,
      2,
    ),
    ...solid(gloomyHead, mood('gloomy'), { depth: 3.4 }),
    ...solid(
      blob([
        [7.6, 9.4],
        [11, 5.4],
        [16.4, 5.6],
        [20.4, 2.6],
        [27.4, 3],
        [31.4, 5.8],
        [37.6, 5.2],
        [41, 9.2],
        [37.4, 12.8],
        [24, 12.4],
        [11.4, 13],
      ]),
      T.steel,
      { rim: 1.9 },
    ),
    ...ink('M12.4 28.6L18.8 25.6M35.6 28.6L29.2 25.6', 2.2),
    ...dot(17, 32),
    ...dot(31, 32),
    ...ink('M19.8 40.4Q24 36.8 28.2 40.4', 2.4),
    ...solid(drop(35.8, 33, 2.7, 41.4), T.aqua, { rim: 1.3, depth: 0.8 }),
    ...shine(20.8, 21.8, 1.8, 1, -40, 0.5),
  ],
  shy: [
    ...cord(
      curve([
        [24, 9],
        [22.6, 5.4],
        [26.4, 3.6],
      ]),
      T.pink,
      2.6,
    ),
    ...solid(shyHead, mood('shy'), { depth: 3.4 }),
    ...cheeks(12.4, 35.6, 27, '#ee5f84', 4.2),
    ...ink('M13.4 20.6Q17 16.8 20.4 19.4M27.6 19.4Q31 16.8 34.6 20.6', 2),
    ...dot(15.2, 23.4, 2.2),
    ...dot(29, 23.4, 2.2),
    ...ink('M20.4 29.6Q22.4 31.6 24.6 29.8', 2),
    ...solid(oval(15.4, 37.6, 6, 4.8, -24), mood('shy'), { rim: 1.9, depth: 1.8 }),
    ...solid(oval(32.6, 37.6, 6, 4.8, 24), mood('shy'), { rim: 1.9, depth: 1.8 }),
    ...shine(15.4, 14, 3, 1.4),
  ],
  scared: [
    ...stroke('M5.6 16Q2.6 21 5 26M42.4 16Q45.4 21 43 26', mood('scared').rim, 2.2),
    ...stroke('M9.4 9.4Q7.6 11 7 12.6M38.6 9.4Q40.4 11 41 12.6', mood('scared').rim, 2.2),
    ...cord(
      curve([
        [24, 9],
        [21, 6],
        [24.6, 3],
        [27.6, 5],
      ]),
      mood('scared'),
      2.6,
    ),
    ...solid(
      twin(24, [
        [24, 7.4],
        [33.4, 9.4],
        [39.4, 18],
        [38.6, 31],
        [33, 41.4],
        [24, 43.6],
      ]),
      mood('scared'),
      { depth: 3.2 },
    ),
    ...ink('M13 14.8Q16 11.6 19.6 12.6M35 14.8Q32 11.6 28.4 12.6', 2),
    ...eye(17.4, 21.8, 5.2, 0.5, 0.7, 0.36),
    ...eye(30.6, 21.8, 5.2, -0.5, 0.7, 0.36),
    ...ink('M17.4 33.4Q19 30.6 20.6 33.2T24 33.2T27.4 33.2T30.6 33', 2.2),
    ...solid(
      blob([
        [8.4, 33],
        [12, 28.6],
        [16.4, 30.4],
        [16.4, 36.4],
        [12.4, 41],
        [8.8, 38.6],
      ]),
      mood('scared'),
      { rim: 1.9, depth: 1.6 },
    ),
    ...solid(
      blob([
        [39.6, 33],
        [36, 28.6],
        [31.6, 30.4],
        [31.6, 36.4],
        [35.6, 41],
        [39.2, 38.6],
      ]),
      mood('scared'),
      { rim: 1.9, depth: 1.6 },
    ),
  ],
  silly: [
    ...cord(
      curve([
        [25, 10],
        [23.4, 5],
        [27.6, 3],
        [29.4, 6.2],
      ]),
      mood('silly'),
      2.8,
    ),
    ...solid(sillyHead, mood('silly'), { depth: 3.6 }),
    ...eye(16.4, 20.6, 5.4, 1.8, 1.2, 0.5),
    ...ink('M27 21.4Q31.4 16.6 35.6 20.4', 2.8),
    ...fill('M13.6 29.4Q24 34.4 35.4 27.4Q34 38 24.8 38.2Q16.4 38 13.6 29.4Z', '#6b2138'),
    ...solid('M22.4 33.8Q28 30.4 32.4 32Q36.6 40.2 32 43.4Q26.6 45.6 24.4 40Z', T.pink, { rim: 1.7, depth: 1.6 }),
    ...stroke('M28 34.4L29.6 39.4', T.pink.rim, 1.4, 0.7),
    ...ink('M13.6 29.4Q24 34.4 35.4 27.4', 2.3),
    ...cheeks(10.8, 38, 28.6, '#5b9e35', 2.4),
    ...shine(13.4, 13.6, 3, 1.4),
  ],
  jumpy: [
    ...solid(oval(24, 44, 9.6, 2.6), T.slate, { rim: 1.6, depth: 1 }),
    ...cord('M30 33.4L17 35.6L31 38L17 40.4L30 42.8', T.steel, 2.1),
    ...cord(
      curve([
        [24, 8],
        [21.6, 5],
        [25.2, 3.4],
        [27.8, 5.6],
      ]),
      mood('jumpy'),
      2.4,
    ),
    ...solid(
      twin(24, [
        [24, 6.4],
        [34.4, 8.6],
        [40.4, 17.4],
        [38.4, 27.2],
        [32, 32.4],
        [24, 33.8],
      ]),
      mood('jumpy'),
      { depth: 3.2 },
    ),
    ...eye(17, 16.4, 4.6, 0, -0.5),
    ...eye(31, 16.4, 4.6, 0, -0.5),
    ...fill('M15.8 23.4H32.2Q31.8 31 24 31Q16.2 31 15.8 23.4Z', '#6b2138'),
    ...fill('M17 23.4H31V25.6H17Z', '#ffffff'),
    ...ink('M15.8 23.4H32.2Q31.8 31 24 31Q16.2 31 15.8 23.4Z', 1.9),
    ...stroke(
      'M6.8 32Q4.4 35 5 39M41.2 32Q43.6 35 43 39M11.4 36Q10.2 38.4 10.8 41M36.6 36Q37.8 38.4 37.2 41',
      mood('jumpy').rim,
      2.1,
    ),
  ],
  curious: [
    ...cord('M24 17V12.4Q30 11.6 29.6 7.6Q28.4 3.8 23.8 4.4Q20.4 5.2 19.6 8', T.lemon, 2.8),
    ...solid(curiousHead, mood('curious'), { depth: 3.4 }),
    ...ink('M12.4 20.4Q16.6 14.6 21 18.4', 2.5),
    ...ink('M28.4 21.6Q31.6 20 35 21.8', 2.5),
    ...eye(17.2, 27, 5, 1.2, -1.2),
    ...eye(31.2, 28, 4.3, 0.9, -1),
    ...fill(oval(25.4, 37.6, 2.6, 3), '#0c4a4c'),
    ...stroke(oval(25.4, 37.6, 2.6, 3), INK, 1.6),
    ...shine(14.4, 21.6, 1.6, 2.6, 30, 0.5),
  ],
  sleepy: [
    ...solid(sleepyHead, mood('sleepy'), { depth: 3.4 }),
    ...solid(
      'M7.4 22.6Q9 11 21 6.6Q33 2.4 40.4 7.4Q44 10 43 14.6Q38 11.4 35 13.6Q40.6 17.6 41 22.4Q24 15.4 7.4 22.6Z',
      T.berry,
      { depth: 2.4 },
    ),
    ...inside(
      'M7.4 22.6Q9 11 21 6.6Q33 2.4 40.4 7.4Q44 10 43 14.6Q38 11.4 35 13.6Q40.6 17.6 41 22.4Q24 15.4 7.4 22.6Z',
      stroke('M14 6Q16 14 12 24M27 0Q30 10 27.6 22', '#ffd3e3', 2.4),
    ),
    ...stroke(
      curve([
        [7, 22.8],
        [15.6, 19.6],
        [24, 18.6],
        [32.6, 19.6],
        [41, 22.8],
      ]),
      T.cream.rim,
      6.6,
    ),
    ...stroke(
      curve([
        [7, 22.8],
        [15.6, 19.6],
        [24, 18.6],
        [32.6, 19.6],
        [41, 22.8],
      ]),
      T.cream.base,
      3.6,
    ),
    ...solid(oval(42, 15.6, 3.6), T.cream, { rim: 1.8, depth: 1.2 }),
    ...ink('M12.6 29.4Q16.2 32.8 19.8 29.4M28.2 29.4Q31.8 32.8 35.4 29.4', 2.5),
    ...cheeks(11.8, 36.2, 35, '#c26fae', 3),
    ...fill(oval(24, 37.6, 3, 3.4), '#3a2f63'),
    ...stroke(oval(24, 37.6, 3, 3.4), INK, 1.6),
    ...stroke('M3.4 5.6H8.4L3.4 11.4H8.4', INK, 2),
  ],
} satisfies Record<MoodId, Drawing>;
