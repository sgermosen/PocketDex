/** A candle on the window sill, the street outside, and somebody who is nearly there. */
import type { Drawing } from '../../../ui/icons/draw.ts';
import { box, curve, drop, inside, line as straight, oval, poly } from '../../../ui/icons/draw.ts';
import { neighbour } from './people.ts';
import { field, hatch, press, rays, ridges, screen, worn } from './press.ts';
import type { Print } from './print.ts';

const INK = '#17194a';
const NIGHT = '#27347a';
const DUSK = '#4a4d9c';
const APRICOT = '#f2a65a';
const LIGHT = '#ffd873';
const CREAM = '#fff3d9';
const RED = '#d8483f';
const PINE = '#2f8f6b';
const tools = press(INK);
const { flat, line, piece, dark, shade } = tools;

const SKY = field(4, 4, 312, 262, 11);
const FLAME = [160, 74] as const;

/** One house: walls, roof, and windows with light in them. */
function house(x: number, y: number, w: number, h: number, wall: string, roof: string, windows: readonly (readonly [number, number, number, number])[]): Drawing {
  return [
    ...piece(box(x, y - h, w, h, 1), wall, 2.4),
    ...inside(box(x, y - h, w, h, 1), [{ d: hatch(x + w * 0.76, y - h * 0.5, w * 0.4, h, { gap: 5, belly: 0.8, seed: x }), fill: INK }]),
    ...piece(poly([[x - 6, y - h + 1], [x + w / 2, y - h - w * 0.52], [x + w + 6, y - h + 1]], 3), roof, 2.4),
    ...windows.flatMap(([wx, wy, ww, wh]) => [
      ...piece(box(x + wx, y - h + wy, ww, wh, [ww / 2.4, 1]), LIGHT, 2),
      ...line(straight([x + wx + ww / 2, y - h + wy + 1], [x + wx + ww / 2, y - h + wy + wh]), 1.4),
      ...line(straight([x + wx, y - h + wy + wh * 0.55], [x + wx + ww, y - h + wy + wh * 0.55]), 1.4),
    ]),
  ];
}

const STRING = [[2, 30], [58, 52], [112, 34], [160, 20], [208, 34], [262, 52], [318, 30]] as const;
const BULBS = [
  [30, 45, RED], [58, 53, LIGHT], [86, 47, PINE], [232, 46, PINE], [262, 53, LIGHT], [290, 45, RED],
] as const;
const bulb = (x: number, y: number, colour: string): Drawing => [
  ...dark(box(x - 3.4, y - 3, 6.8, 6, 1.5)),
  ...piece(`M${x - 4} ${y + 3}C${x - 10} ${y + 12} ${x - 5} ${y + 19} ${x} ${y + 20}C${x + 5} ${y + 19} ${x + 10} ${y + 12} ${x + 4} ${y + 3}Z`, colour, 2.2),
  { d: oval(x - 2.6, y + 10, 1.4, 2.8, 14), fill: CREAM },
];

const WAX = `M134 126C134 116 146 112 160 112C174 112 186 116 186 126V240H134Z`;
const DRIPS = 'M134 124C134 114 146 110 160 110C174 110 186 114 186 124V150C186 158 177 158 177 150V140C177 134 169 134 169 141V168C169 177 159 177 159 168V143C159 136 151 136 151 143V152C151 159 143 159 143 152V146C143 140 134 141 134 148Z';

export const homeLights: Print = {
  inks: { key: INK, second: APRICOT, third: RED },
  still: [
    { d: SKY, fill: NIGHT },
    ...inside(SKY, [
      { d: rays(...FLAME, 0, 330, 22, { share: 0.5, turn: 4 }), fill: DUSK },
      { d: ridges(...FLAME, 96, 250, { rows: 7, per: 34, long: 16, belly: 1, seed: 21 }), fill: APRICOT, opacity: 0.5 },
      { d: screen(...FLAME, 30, 112, 8.4, 3.3), fill: LIGHT },
      // the hill with the street
      ...piece('M-10 214C40 196 90 200 130 208L190 208C230 200 280 196 330 214V280H-10Z', '#3b3c86', 2.6),
      { d: 'M-6 250C40 232 78 226 132 222L132 236C90 238 40 248 -6 272Z', fill: APRICOT, opacity: 0.85 },
    ]),
    ...inside(SKY, [
      ...house(6, 206, 34, 46, '#8a4f7d', RED, [[6, 12, 9, 14], [20, 12, 9, 14]]),
      ...house(44, 204, 30, 34, APRICOT, '#7b3d62', [[9, 9, 12, 14]]),
      ...house(84, 206, 28, 52, '#5a62ad', RED, [[8, 10, 12, 13], [8, 30, 12, 13]]),
      ...house(208, 206, 30, 40, APRICOT, '#7b3d62', [[9, 10, 12, 15]]),
      ...house(243, 205, 28, 56, '#8a4f7d', RED, [[8, 10, 12, 13], [8, 32, 12, 13]]),
      ...house(278, 206, 34, 38, '#5a62ad', APRICOT, [[6, 11, 9, 13], [20, 11, 9, 13]]),
    ]),
    ...line(curve(STRING), 2),
    ...BULBS.flatMap(([x, y, colour]) => bulb(x, y, colour)),
    ...neighbour(tools, {
      x: 54, y: 254, tall: 62, skin: '#c98a5e', hair: '#5b3a2a', cut: 'hat', coat: RED, legs: '#2f3a78', shoes: '#5b3a2a',
      left: [30, 226], right: [82, 214], look: 1, cheeks: '#f08a6a',
    }),
    // a small lantern in its hand, a parcel in the other
    ...line(straight([82, 214], [86, 222]), 2),
    ...piece(box(79, 222, 14, 16, 3), LIGHT, 2.2),
    ...piece(box(18, 226, 22, 17, 2), PINE, 2.2),
    ...line(straight([29, 226], [29, 243]), 2),
    // the sill
    ...inside(SKY, [
      ...piece(box(96, 238, 236, 34, 3), '#b5473f', 2.8),
      { d: hatch(210, 262, 220, 12, { gap: 5, belly: 0.8, seed: 9 }), fill: INK },
    ]),
    ...piece('M112 236C112 230 208 230 208 236C208 248 190 252 160 252C130 252 112 248 112 236Z', LIGHT),
    ...piece('M204 236C224 226 232 246 214 248C210 248 206 246 203 243', 'none'),
    ...piece(WAX, CREAM),
    ...shade(WAX, hatch(180, 180, 24, 116, { gap: 5.4, belly: 1.1, seed: 4 })),
    ...piece(DRIPS, '#ffffff'),
    ...line('M160 112C160 106 158 102 160 98', 3),
    { d: worn(4, 4, 312, 262, 110, 31), fill: CREAM, opacity: 0.55 },
  ],
  parts: [
    {
      life: 'flicker',
      about: [160, 104],
      marks: [
        ...piece(drop(160, 34, 23, 108), APRICOT, 3),
        ...flat(drop(160, 56, 15, 106), LIGHT),
        { d: drop(160, 78, 8, 104), fill: '#ffffff' },
      ],
    },
  ],
};
