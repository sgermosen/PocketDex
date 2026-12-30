/** A box from the last removal, a sieve for a helmet, and the moon. */
import type { Drawing } from '../../../ui/icons/draw.ts';
import { arc, box, inside, oval, poly, star } from '../../../ui/icons/draw.ts';
import { head } from './people.ts';
import { field, hatch, press, rings, screen, turned, worn } from './press.ts';
import type { Print } from './print.ts';

const INK = '#11163f';
const NIGHT = '#232a72';
const BLUE = '#33409a';
const LILAC = '#8f86e0';
const MOON = '#f8e9b6';
const CRATER = '#e3cd8f';
const BOARD = '#d9a066';
const TAPE = '#f3dcae';
const RED = '#e2553f';
const FLAME = '#ffa63d';
const CREAM = '#fff8e4';
const TEAL = '#35a89c';
const LEMON = '#ffe27a';

const SKY = field(4, 4, 312, 262, 79);
const AT = [226, 92] as const;
const TURN = 38;

export function moonJourney(): Print {
  const tools = press(INK);
  const { flat, line, piece, shade } = tools;
  const moon = oval(...AT, 68);
  const pilot = head(tools, 128, 128, 16, {
    skin: '#c98a5e',
    hair: '#2b1a1c',
    cut: 'bob',
    cheeks: '#ee7a5a',
    open: true,
  });
  const hole = oval(128, 128, 22);
  const body = box(94, 90, 68, 92, 3);
  const cloud = (x: number, y: number, r: number): Drawing => piece(oval(x, y, r), CREAM, 2.6);
  /** Upright on the sheet, turned towards the moon afterwards. */
  const rocket: Drawing = [
    ...piece('M94 150L68 190L94 184Z', RED),
    ...piece('M162 150L188 190L162 184Z', RED),
    ...piece(
      poly(
        [
          [92, 92],
          [128, 42],
          [164, 92],
        ],
        4,
      ),
      TEAL,
      3,
    ),
    ...line('M129 46C132 62 142 78 156 89', 1.8),
    ...piece(oval(128, 40, 6), LEMON, 2.4),
    ...piece(body, BOARD, 3),
    ...shade(body, hatch(160, 138, 24, 90, { gap: 6, belly: 1.1, seed: 5 })),
    // strips of tape hold it together, and the buttons are from a felt pen
    ...piece(
      poly(
        [
          [88, 102],
          [116, 90],
          [120, 97],
          [92, 109],
        ],
        1,
      ),
      TAPE,
      2,
    ),
    ...piece(
      poly(
        [
          [140, 176],
          [168, 166],
          [170, 174],
          [143, 184],
        ],
        1,
      ),
      TAPE,
      2,
    ),
    ...piece(box(98, 160, 34, 16, 2), CREAM, 2),
    ...flat(oval(105, 168, 3.4), RED),
    ...flat(oval(115, 168, 3.4), FLAME),
    ...flat(oval(125, 168, 3.4), TEAL),
    ...piece(hole, BLUE, 3),
    ...inside(hole, [...pilot.behind, ...pilot.front]),
    // the sieve
    ...inside(box(90, 90, 80, 30), [
      ...piece('M110 122C108 100 118 94 128 94C138 94 148 100 146 122Z', '#cfd8ea', 2.6),
    ]),
    {
      d: [
        [120, 104],
        [128, 102],
        [136, 104],
        [116, 112],
        [124, 111],
        [132, 111],
        [140, 112],
      ]
        .map(([x, y]) => oval(x!, y!, 1.5))
        .join(''),
      fill: INK,
    },
    ...line(hole, 3),
    ...piece(oval(152, 104, 6), LILAC, 2.2),
    ...piece(box(110, 181, 36, 9, 2), '#8a5236', 2.6),
  ];
  const tail: Drawing = [
    ...piece('M112 190C108 210 118 222 128 240C138 222 148 210 144 190Z', FLAME, 2.8),
    ...flat('M119 190C118 204 124 212 128 222C132 212 138 204 137 190Z', LEMON),
  ];
  const placed = (marks: Drawing): Drawing => turned(marks, 128, 140, TURN);
  return {
    bend: 'rise',
    inks: { key: INK, second: LILAC, third: RED },
    layers: [
      {
        marks: [
          { d: SKY, fill: NIGHT },
          ...inside(SKY, [
            { d: rings(...AT, 84, 330, 7), fill: BLUE, holes: true },
            { d: screen(...AT, 66, 112, 8, 3), fill: MOON },
            ...[
              [36, 40, 9],
              [96, 24, 6],
              [60, 92, 5],
              [300, 190, 7],
              [262, 222, 5],
              [24, 130, 6],
              [180, 236, 6],
            ].flatMap(([x, y, r]) => [{ d: star(x!, y!, r!, r! * 0.42, 5, 1), fill: MOON }]),
          ]),
          ...piece(moon, MOON, 3.2),
          ...shade(moon, hatch(286, 104, 34, 110, { gap: 6.4, belly: 1.3, seed: 8 }), CRATER),
          ...[
            [258, 60, 12],
            [272, 104, 8],
            [240, 132, 11],
            [206, 52, 6],
            [252, 88, 5],
          ].flatMap(([x, y, r]) => [
            { d: oval(x!, y!, r!, r! * 0.86), fill: CRATER },
            ...line(arc(x!, y!, r!, 150, 320), 1.8),
          ]),
          // home gets smaller and smaller
          ...inside(SKY, [
            ...piece('M-10 246C40 232 90 238 130 250C200 268 260 256 330 250V290H-10Z', '#2f8f7a', 2.8),
            ...piece(box(20, 214, 30, 26, 1), '#b5557a', 2.4),
            ...piece(
              poly(
                [
                  [14, 215],
                  [35, 196],
                  [56, 215],
                ],
                2,
              ),
              RED,
              2.4,
            ),
            ...piece(box(30, 222, 10, 11, [4, 0]), LEMON, 2),
          ]),
          ...cloud(66, 238, 13),
          ...cloud(92, 246, 16),
          ...cloud(82, 226, 12),
          ...cloud(112, 252, 12),
          { d: worn(4, 4, 312, 262, 110, 97), fill: CREAM, opacity: 0.55 },
        ],
      },
      { life: 'bob', marks: [...placed(tail), ...placed(rocket)] },
      { life: 'twinkle', after: 0.3, marks: [...piece(star(48, 66, 13, 5.6, 5, 1.6), LEMON, 2.2)] },
    ],
  };
}
