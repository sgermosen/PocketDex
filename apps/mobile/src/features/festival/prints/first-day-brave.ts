/** Big shoes, a big bag, a wobbly smile, and one hand that is there. */
import type { Drawing } from '../../../ui/icons/draw.ts';
import { arc, box, curve, inside, line as straight, oval, poly, star } from '../../../ui/icons/draw.ts';
import { head } from './people.ts';
import { field, hatch, press, rays, ridges, worn } from './press.ts';
import type { Print } from './print.ts';

const INK = '#1c2f63';
const SKYBLUE = '#79b2ea';
const LIGHT = '#a3ccf4';
const LEMON = '#ffe38a';
const RED = '#e0593c';
const CREAM = '#fff8e4';
const GREEN = '#57a866';
const TEAL = '#2f9c94';
const LEATHER = '#b56a3c';
const DARK_LEATHER = '#8d4c2c';
const SKIN = '#e8b48c';

const SKY = field(4, 4, 312, 262, 103);
const YARD = 'M-10 226C60 212 250 212 330 226V280H-10Z';

export function firstDayBrave(): Print {
  const tools = press(INK);
  const { flat, line, piece, dark, shade, limb } = tools;
  const x = 150;
  const face = head(tools, x, 104, 31, { skin: SKIN, hair: '#5b3423', cut: 'short', cheeks: '#f08a6a', wobbly: true });
  const window = (wx: number, wy: number): Drawing => [
    ...piece(box(wx, wy, 17, 21, [8, 1]), LEMON, 2),
    ...line(straight([wx + 8.5, wy + 1], [wx + 8.5, wy + 21]), 1.5),
  ];
  const shoe = (side: -1 | 1): Drawing => {
    const cx = x + side * 25;
    return [
      ...piece(
        `M${cx - side * 12} 226C${cx - side * 12} 218 ${cx + side * 4} 216 ${cx + side * 10} 224C${cx + side * 24} 228 ${cx + side * 32} 236 ${cx + side * 32} 246H${cx - side * 14}Z`,
        RED,
        3,
      ),
      ...piece(box(Math.min(cx - side * 15, cx + side * 33), 243, 48, 8, 3), CREAM, 2.6),
      ...line(`M${cx - side * 2} 224L${cx + side * 7} 230M${cx + side * 4} 222L${cx + side * 2} 232`, 2),
      // the lace that is never tied
      ...line(`M${cx} 226C${cx - side * 16} 232 ${cx - side * 14} 240 ${cx - side * 22} 238`, 1.8),
    ];
  };
  return {
    bend: 'straight',
    inks: { key: INK, second: '#f0a53a', third: RED },
    layers: [
      {
        marks: [
          { d: SKY, fill: SKYBLUE },
          ...inside(SKY, [
            { d: rays(x, 110, 0, 330, 22, { turn: 4 }), fill: LIGHT },
            { d: ridges(x, 110, 120, 240, { rows: 6, per: 32, long: 16, seed: 55 }), fill: CREAM, opacity: 0.7 },
            ...piece(oval(40, 42, 20), LEMON, 2.8),
            ...line(arc(40, 42, 29, 0, 360), 0),
            { d: rays(40, 42, 25, 34, 12, { share: 0.4 }), fill: LEMON },
            // the school, with a bell instead of a clock
            ...piece(box(206, 106, 104, 122, 2), CREAM, 2.8),
            ...shade(box(206, 106, 104, 122, 2), hatch(300, 166, 30, 116, { gap: 6, belly: 1, seed: 13 })),
            ...piece(
              poly(
                [
                  [196, 108],
                  [258, 72],
                  [320, 108],
                ],
                3,
              ),
              RED,
              2.8,
            ),
            ...piece(box(244, 50, 28, 32, 1), CREAM, 2.6),
            ...piece(
              poly(
                [
                  [238, 52],
                  [258, 32],
                  [278, 52],
                ],
                2,
              ),
              RED,
              2.6,
            ),
            ...piece('M252 72C252 60 264 60 264 72Z', '#f0a53a', 2),
            ...dark(oval(258, 74, 2)),
            ...window(216, 122),
            ...window(280, 122),
            ...window(248, 122),
            ...piece(box(246, 176, 26, 52, [12, 0]), TEAL, 2.6),
            ...piece(YARD, GREEN, 3),
            { d: hatch(160, 256, 330, 26, { gap: 7, belly: 1, seed: 29 }), fill: INK, opacity: 0.7, clip: YARD },
            // balloons at the gate
            ...line('M34 226C30 196 42 176 36 150M52 226C54 200 48 190 58 172', 1.8),
            ...piece(oval(36, 132, 15, 18), RED, 2.6),
            ...piece(oval(60, 156, 13, 16), '#f0a53a', 2.6),
          ]),
        ],
      },
      {
        life: 'sway',
        about: [x, 250],
        marks: [
          // the bag is as wide as its owner is high
          ...piece(box(x - 66, 122, 132, 86, 16), LEATHER, 3.2),
          ...shade(box(x - 66, 122, 132, 86, 16), hatch(x + 52, 166, 34, 78, { gap: 6, belly: 1.2, seed: 7 })),
          ...line(box(x - 58, 130, 116, 70, 12), 1.6),
          ...piece(star(x - 50, 152, 9, 4.4, 5, 1.6), LEMON, 2),
          ...piece(box(x - 60, 172, 18, 22, 4), DARK_LEATHER, 2.4),
          ...piece(box(x + 42, 172, 18, 22, 4), DARK_LEATHER, 2.4),
          // what looks out of it: a ruler and somebody who had to come along
          ...piece(box(x + 44, 84, 11, 46, 1), LEMON, 2.4),
          ...line(`M${x + 44} 92h5M${x + 44} 99h5M${x + 44} 106h5M${x + 44} 113h5`, 1.6),
          ...piece(oval(x - 54, 112, 13, 12), '#d9a066', 2.6),
          ...piece(oval(x - 64, 101, 5), '#d9a066', 2.4),
          ...piece(oval(x - 44, 101, 5), '#d9a066', 2.4),
          ...dark(oval(x - 58, 110, 1.6, 2)),
          ...dark(oval(x - 50, 110, 1.6, 2)),
          ...dark(oval(x - 54, 115, 2.2, 1.6)),
          ...limb(`M${x - 13} 200V226`, SKIN, 13),
          ...limb(`M${x + 13} 200V226`, SKIN, 13),
          ...shoe(-1),
          ...shoe(1),
          ...piece(
            `M${x - 22} 134C${x - 32} 150 ${x - 34} 180 ${x - 36} 202Q${x} 212 ${x + 36} 202C${x + 34} 180 ${x + 32} 150 ${x + 22} 134Z`,
            '#f0a53a',
            3.2,
          ),
          ...piece(`M${x - 35} 188Q${x} 198 ${x + 35} 188L${x + 36} 204Q${x} 214 ${x - 36} 204Z`, TEAL, 2.8),
          // the straps
          ...line(`M${x - 17} 136V188M${x + 17} 136V188`, 8.6),
          { d: `M${x - 17} 136V188M${x + 17} 136V188`, stroke: LEATHER, width: 4 },
          // one hand holds on to the strap
          ...limb(
            curve([
              [x - 25, 148],
              [x - 38, 166],
              [x - 20, 170],
            ]),
            '#f0a53a',
            12,
          ),
          ...piece(oval(x - 17, 169, 8), SKIN, 2.6),
          ...face.behind,
          ...face.front,
          ...flat(`M${x + 4} 72C${x + 2} 60 ${x + 12} 58 ${x + 14} 62`, 'none'),
          ...line(`M${x + 2} 70C${x} 60 ${x + 8} 56 ${x + 12} 60`, 3),
        ],
      },
      {
        marks: [
          // and the other one is held
          ...limb(
            curve([
              [x + 25, 148],
              [x + 44, 150],
              [x + 58, 134],
            ]),
            '#f0a53a',
            12,
          ),
          ...limb(
            curve([
              [326, 58],
              [286, 74],
              [236, 112],
            ]),
            '#5b74b8',
            26,
            3,
          ),
          ...piece(
            'M214 108C224 100 240 104 242 116C243 128 232 138 220 140C208 142 198 136 199 127C200 118 206 113 214 108Z',
            '#c98a5e',
            3,
          ),
          ...line('M203 120C210 122 216 126 218 132M208 114C216 116 223 121 225 128', 2.2),
          { d: worn(4, 4, 312, 262, 90, 113), fill: CREAM, opacity: 0.6 },
        ],
      },
    ],
  };
}
