/** A pie that is far too large, a moon that is as round as a plate, and everything that has grown. */
import type { Drawing } from '../../../ui/icons/draw.ts';
import { arc, box, curve, inside, leaf, line as straight, oval, scallop } from '../../../ui/icons/draw.ts';
import { field, grain, hatch, press, rays, ridges, screen, worn } from './press.ts';
import type { Print } from './print.ts';

const INK = '#43182f';
const PLUM = '#74375a';
const WINE = '#8d466a';
const MOON = '#ffd98a';
const PALE = '#ffe9b8';
const CRUST = '#e2954a';
const BROWN = '#b5652f';
const CREAM = '#fff4d8';
const RED = '#d8483f';
const ORANGE = '#f08a35';
const GREEN = '#6fa34a';
const PURPLE = '#8a5fb0';
const STRAW = '#f2bf4f';
const CLOTH = '#f6efdc';

const SKY = field(4, 4, 312, 262, 127);
const PLATE = [160, 104] as const;
const TABLE = 'M-10 204C80 196 240 196 330 204V280H-10Z';

export function harvestThanks(): Print {
  const { flat, line, piece, dark, shade, limb, smile } = press(INK);
  /** An ear of grain that leans to one side. */
  const ear = (x: number, y: number, lean: number, long: number): Drawing => {
    const at = (t: number): [number, number] => [x + lean * t * t, y - long * t];
    const grains = Array.from({ length: 6 }, (_, i) => {
      const [gx, gy] = at(0.5 + i * 0.09);
      return [
        ...piece(leaf(gx, gy, gx - 11, gy - 13, 5), STRAW, 2),
        ...piece(leaf(gx, gy, gx + 11, gy - 13, 5), STRAW, 2),
      ];
    }).flat();
    const [tx, ty] = at(1);
    return [
      ...limb(curve([at(0), at(0.3), at(0.6), at(0.95)]), GREEN, 2.6, 1.8),
      ...grains,
      ...piece(leaf(tx, ty + 6, tx + lean * 0.1, ty - 14, 4.4), STRAW, 2),
    ];
  };
  const sheaf = (x: number, side: -1 | 1): Drawing => [
    ...ear(x - side * 4, 214, side * -26, 116),
    ...ear(x + side * 12, 214, side * 24, 108),
    ...ear(x + side * 3, 214, side * 2, 134),
    ...piece(box(x - 14, 176, 34, 13, 5), RED, 2.4),
    ...piece(leaf(x + 3, 183, x - 16, 200, 6), RED, 2.2),
    ...piece(leaf(x + 3, 183, x + 22, 200, 6), RED, 2.2),
  ];
  const pie = 'M92 188H228L214 226C212 232 206 234 200 234H120C114 234 108 232 106 226Z';
  const dome = 'M88 190C92 152 128 138 160 138C192 138 228 152 232 190Z';
  return {
    bend: 'dome',
    inks: { key: INK, second: '#ec9a3a', third: GREEN },
    layers: [
      {
        marks: [
          { d: SKY, fill: PLUM },
          ...inside(SKY, [
            { d: rays(...PLATE, 0, 330, 24, { turn: 2 }), fill: WINE },
            { d: ridges(...PLATE, 116, 240, { rows: 5, per: 32, long: 15, seed: 66 }), fill: ORANGE, opacity: 0.6 },
            ...piece(oval(...PLATE, 92), MOON, 3.2),
            ...line(oval(...PLATE, 76), 1.8),
            { d: screen(...PLATE, 40, 90, 8, 2.6), fill: PALE },
            // a cloth with squares, because this is a kitchen and not a hall
            ...piece(TABLE, CLOTH, 3),
            {
              d: Array.from({ length: 9 }, (_, i) => box(-6 + i * 38, 190, 14, 90)).join(''),
              fill: RED,
              opacity: 0.75,
              clip: TABLE,
            },
            { d: box(-10, 226, 340, 13) + box(-10, 254, 340, 13), fill: RED, opacity: 0.55, clip: TABLE },
            ...line(TABLE, 3),
          ]),
        ],
      },
      { life: 'sway', about: [46, 214], after: 0.1, marks: sheaf(44, 1) },
      { life: 'sway', about: [274, 214], after: 0.6, marks: sheaf(274, -1) },
      {
        life: 'rise',
        marks: [124, 160, 196].flatMap((x, i) => [
          ...line(`M${x} ${128 - (i % 2) * 6}c-9 -9 9 -17 0 -26s9 -17 0 -26`, 9),
          { d: `M${x} ${128 - (i % 2) * 6}c-9 -9 9 -17 0 -26s9 -17 0 -26`, stroke: CREAM, width: 4.6 },
        ]),
      },
      {
        marks: [
          // the pumpkin that wanted to be in the picture
          ...piece(scallop(58, 226, 30, 7, 2.4), ORANGE, 3),
          ...line('M46 200C38 212 38 240 46 252M58 198V254M70 200C78 212 78 240 70 252', 2),
          ...limb('M58 200C57 192 60 188 66 186', GREEN, 5, 2.2),
          ...smile(58, 224, 8, { cheeks: '#ffc07a' }),
          // grapes and an apple on the other side
          ...[
            [258, 216],
            [272, 214],
            [286, 217],
            [265, 227],
            [279, 227],
            [272, 239],
          ].flatMap(([x, y]) => [
            ...piece(oval(x!, y!, 8), PURPLE, 2.4),
            { d: oval(x! - 2.6, y! - 2.6, 1.8), fill: CREAM },
          ]),
          ...piece(leaf(272, 208, 294, 196, 7), GREEN, 2.4),
          ...piece(
            'M246 236C238 228 226 234 226 246C226 258 236 264 246 260C256 264 266 258 266 246C266 234 254 228 246 236Z',
            RED,
            2.8,
          ),
          ...line('M246 236C245 230 247 226 250 224', 2.6),
          { d: oval(235, 243, 2.4, 4, 20), fill: CREAM },
          // the dish that never goes home empty
          ...piece(pie, '#4f86b8', 3),
          { d: Array.from({ length: 7 }, (_, i) => `M${112 + i * 16} 204l6 7l-6 7l-6 -7Z`).join(''), fill: CREAM },
          ...shade(pie, hatch(216, 212, 32, 40, { gap: 5.6, belly: 1.1, seed: 4 })),
          ...line(pie, 3),
          ...piece(dome, CRUST, 3),
          ...shade(dome, hatch(216, 172, 40, 40, { gap: 5.6, turn: 32, belly: 1.2, seed: 9 }), BROWN),
          ...inside(dome, [
            ...line(
              'M100 190L150 134M128 194L186 134M160 194L212 142M220 194L168 134M192 194L132 138M160 194L106 148',
              9.4,
            ),
            {
              d: 'M100 190L150 134M128 194L186 134M160 194L212 142M220 194L168 134M192 194L132 138M160 194L106 148',
              stroke: PALE,
              width: 5,
            },
          ]),
          ...line(dome, 3),
          ...piece(
            `M82 190${Array.from({ length: 13 }, (_, i) => `q6 ${i % 2 ? 7 : -9} 12 0`).join('')}V196C230 204 90 204 82 196Z`,
            CRUST,
            2.8,
          ),
          ...piece(leaf(160, 142, 140, 128, 6), GREEN, 2.2),
          ...piece(leaf(160, 142, 180, 128, 6), GREEN, 2.2),
          ...piece(oval(160, 140, 6), RED, 2.2),
          { d: worn(4, 4, 312, 262, 90, 131), fill: CREAM, opacity: 0.55 },
        ],
      },
    ],
  };
}
