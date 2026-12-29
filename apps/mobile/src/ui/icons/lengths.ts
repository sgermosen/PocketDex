/** Big things that say how long a walk was: "as long as 14 buses". All of them look to the right, so that they stand in a row. */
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
  line,
  oval,
  shine,
  solid,
  stroke,
  T,
  tone,
} from './draw.ts';

const INK = '#2b2540';

const bus = 'M3 17Q3 10 10 10H38Q44 10 44.6 16L45.6 30V35Q45.6 38 42.6 38H6Q3 38 3 35Z';
const pitch = box(3, 11, 42, 27, 3);
const whale = blob(
  [
    [45, 27],
    [42, 19.6],
    [33, 15.4],
    [23, 17],
    [15, 23],
    [9.6, 24.4],
    [9, 19],
    [4, 13.6],
    [2.6, 19],
    [5, 25],
    [5.4, 30],
    [11, 34.6],
    [21, 39.4],
    [33, 40],
    [42, 35.6],
  ],
  0.95,
);
const grey = tone('#a9a7c4', { rim: '#4c4870' });
const giraffeNeck = blob(
  [
    [8, 47],
    [11, 36],
    [15.4, 24],
    [19, 15],
    [25, 11.4],
    [29, 15],
    [28.4, 22],
    [27, 32],
    [28, 47],
    [18, 50],
  ],
  0.9,
);

const wheel = (x: number): Drawing => [
  ...solid(oval(x, 38, 5), T.ink, { depth: 1.4 }),
  ...solid(oval(x, 38, 2), T.steel, { rim: 0, depth: 0.6 }),
];

export const lengthIcons = {
  bus: [
    ...solid(bus, T.red, { depth: 3 }),
    ...inside(bus, fill(box(0, 28.6, 48, 3.4), T.cream.base)),
    ...[7.4, 16.8, 26.2].flatMap((x) => solid(box(x, 14.6, 7.2, 9.4, 2), T.ice, { rim: 1.5, depth: 1 })),
    ...solid('M35.6 14.6H39.6Q41.4 14.6 41.8 16.6L42.8 24H35.6Z', T.ice, { rim: 1.5, depth: 1 }),
    ...stroke(line([10, 18.6], [12, 16.4]), '#ffffff', 1.3, 0.9),
    ...fill(oval(43.4, 32.8, 1.7), T.lemon.base),
    ...wheel(13),
    ...wheel(35),
  ],
  elephant: [
    ...stroke(
      curve([
        [6.4, 22],
        [3.4, 26],
        [4, 31],
      ]),
      grey.rim,
      2.2,
    ),
    ...joined(
      [
        blob(
          [
            [8, 19],
            [17, 14.4],
            [28, 15.4],
            [33, 22],
            [31, 32],
            [20, 34.4],
            [9, 32.6],
            [5.6, 26],
          ],
          1,
        ),
        box(8.6, 28, 7.4, 15, [2, 2.4]),
        box(21.4, 28, 7.4, 15, [2, 2.4]),
        oval(34, 19.4, 8.8, 8.6),
        'M38 21.6C42.6 24.6 42.4 31 41.4 34.4Q40.6 37 43.6 37.2Q45.8 37.4 45.4 39.4Q45 41.4 42 41.2Q36.4 40.8 36.8 34.4Q37 29.6 33.6 27Z',
      ],
      grey,
      { depth: 2.4 },
    ),
    ...solid(
      blob(
        [
          [23.6, 13.4],
          [30, 13.6],
          [32.4, 20],
          [29.4, 27],
          [23, 26.4],
          [20.4, 19.6],
        ],
        1,
      ),
      tone('#c3c0da', { rim: grey.rim }),
      {
        rim: 1.6,
        depth: 1.6,
      },
    ),
    ...fill(oval(36.4, 18.4, 1.5, 2), INK),
    ...fill(oval(36, 17.6, 0.55), '#ffffff'),
    ...fill(oval(38.2, 22.6, 1.7, 1), '#f3a4b6', 0.8),
  ],
  whale: [
    ...solid(whale, T.blue, { depth: 3 }),
    ...inside(whale, fill('M8 35C20 33 34 33 48 27V48H4Z', T.ice.base)),
    ...inside(whale, stroke('M18 41C22 38 26 37 31 36.4M25 42C29 39.4 33 38.4 38 37.4', T.ice.rim, 1.2, 0.5)),
    ...stroke(whale, T.blue.rim, 2.1),
    ...solid(leaf(24, 33, 17, 42, 3.4), T.blue, { rim: 1.8, depth: 1 }),
    ...fill(oval(36.6, 25.4, 1.7, 2.2), INK),
    ...fill(oval(36, 24.6, 0.6), '#ffffff'),
    ...stroke('M40 30Q42.4 30.4 44 29', INK, 1.5),
    ...cord('M31 13.4Q31 8 26.6 7.4M31 13.4Q31 8 35.4 7.4', T.sky, 1.8, 1),
    ...shine(24, 20.4, 3, 1.3, -16),
  ],
  pitch: [
    ...solid(pitch, T.leaf, { depth: 2 }),
    ...inside(
      pitch,
      [10.6, 24.4, 38].flatMap((x) => fill(box(x, 8, 7, 34), '#7cc963', 0.8)),
    ),
    ...stroke(box(6.4, 14.4, 35.2, 20.2, 1), '#ffffff', 1.5),
    ...stroke('M24 14.4V34.6', '#ffffff', 1.5),
    ...stroke(oval(24, 24.5, 4.6), '#ffffff', 1.5),
    ...stroke('M6.4 19.4H11.4V29.6H6.4M41.6 19.4H36.6V29.6H41.6', '#ffffff', 1.5),
    ...stroke(pitch, T.leaf.rim, 2.1),
    ...solid(oval(30.6, 29, 3.2), T.white, { rim: 1.4, depth: 0.8 }),
    ...fill(oval(30.6, 29, 1.1), INK),
  ],
  giraffe: [
    ...cord('M22 9.4V4.4', T.cocoa, 1.8, 1),
    ...cord('M27.4 9.4L28.6 4.6', T.cocoa, 1.8, 1),
    ...solid(leaf(20, 12.4, 11.6, 9.4, 2.6), T.honey, { rim: 1.7, depth: 0.8 }),
    ...joined(
      [
        giraffeNeck,
        blob(
          [
            [19, 12],
            [25, 8.4],
            [31.6, 10.4],
            [39.4, 15.4],
            [41.4, 20],
            [37, 22.8],
            [28, 21.6],
            [20.4, 18.6],
          ],
          1,
        ),
      ],
      T.honey,
      { depth: 2.4 },
    ),
    ...inside(
      giraffeNeck,
      [
        blob([
          [16, 26],
          [21, 24.4],
          [22.4, 29],
          [18, 31.4],
        ]),
        blob([
          [23.6, 31],
          [28, 30],
          [28.6, 36],
          [24.4, 37],
        ]),
        blob([
          [12.6, 34.6],
          [18.4, 34.4],
          [19, 40],
          [12.6, 41],
        ]),
        blob([
          [21, 40.6],
          [26.6, 40],
          [27, 47],
          [21, 47],
        ]),
        blob([
          [22.6, 22.6],
          [27, 22],
          [27, 26],
          [24, 26.6],
        ]),
      ].flatMap((d) => fill(d, '#b9692a', 0.85)),
    ),
    ...fill(
      blob(
        [
          [36, 15],
          [40.6, 17.4],
          [40.6, 21],
          [35, 21.6],
          [33.6, 18],
        ],
        1,
      ),
      '#fbe3b0',
      0.9,
    ),
    ...fill(oval(29, 13.6, 1.6, 2.1), INK),
    ...fill(oval(28.5, 12.8, 0.6), '#ffffff'),
    ...fill(oval(38, 17.4, 0.8), INK),
    ...stroke('M34.6 20.4Q36.6 21.4 38.8 20.4', INK, 1.3),
  ],
} as const satisfies Record<string, Drawing>;
