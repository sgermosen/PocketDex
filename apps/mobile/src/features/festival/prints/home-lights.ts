/** A candle on the window sill, the street outside, and somebody who is nearly there. */
import type { Drawing } from '../../../ui/icons/draw.ts';
import { arc, box, curve, drop, inside, oval, poly, line as straight } from '../../../ui/icons/draw.ts';
import { neighbour } from './people.ts';
import { field, grain, hatch, press, rays, ridges, screen, worn } from './press.ts';
import type { Print } from './print.ts';

const INK = '#17194a';
const NIGHT = '#27347a';
const DUSK = '#474b9b';
const APRICOT = '#f2a65a';
const LIGHT = '#ffd873';
const CREAM = '#fff3d9';
const RED = '#d8483f';
const PINE = '#2f8f6b';

const SKY = field(4, 4, 312, 262, 11);
const FLAME = [170, 72] as const;
const STRING = [
  [2, 26],
  [52, 46],
  [106, 28],
  [170, 14],
  [226, 28],
  [272, 46],
  [318, 28],
] as const;
const BULBS = [
  [26, 38, RED],
  [54, 46, LIGHT],
  [84, 39, PINE],
  [246, 39, PINE],
  [274, 46, LIGHT],
  [300, 38, RED],
] as const;
const WAX = 'M144 126C144 116 156 112 170 112C184 112 196 116 196 126V240H144Z';
const DRIPS =
  'M144 124C144 114 156 110 170 110C184 110 196 114 196 124V150C196 158 187 158 187 150V140C187 134 179 134 179 141V168C179 177 169 177 169 168V143C169 136 161 136 161 143V152C161 159 153 159 153 152V146C153 140 144 141 144 148Z';

export function homeLights(): Print {
  const tools = press(INK);
  const { flat, line, piece, dark, shade, limb } = tools;
  const bulb = (x: number, y: number, colour: string): Drawing => [
    ...dark(box(x - 3.4, y - 3, 6.8, 6, 1.5)),
    ...piece(
      `M${x - 4} ${y + 3}C${x - 10} ${y + 12} ${x - 5} ${y + 19} ${x} ${y + 20}C${x + 5} ${y + 19} ${x + 10} ${y + 12} ${x + 4} ${y + 3}Z`,
      colour,
      2.2,
    ),
    { d: oval(x - 2.6, y + 10, 1.4, 2.8, 14), fill: CREAM },
  ];
  /** Walls, a roof, and windows with light in them: [x, y, how wide, how high] from the upper left corner of the wall. */
  const house = (
    [x, y, w, h]: readonly [number, number, number, number],
    wall: string,
    roof: string,
    windows: readonly (readonly [number, number, number, number])[],
  ): Drawing => [
    ...piece(box(x + w * 0.62, y - h - w * 0.5, 6, 18, 1), wall, 2.2),
    ...piece(box(x, y - h, w, h, 1), wall, 2.4),
    ...shade(
      box(x, y - h, w, h, 1),
      hatch(x + w * 0.96, y - h / 2, w * 0.36, h, { gap: 4.6, belly: 0.8, seed: x + 1 }),
    ),
    ...piece(
      poly(
        [
          [x - 5, y - h + 1],
          [x + w / 2, y - h - w * 0.5],
          [x + w + 5, y - h + 1],
        ],
        3,
      ),
      roof,
      2.4,
    ),
    ...windows.flatMap(([wx, wy, ww, wh]) => [
      ...piece(box(x + wx, y - h + wy, ww, wh, [ww / 2.4, 1]), LIGHT, 2),
      ...line(straight([x + wx + ww / 2, y - h + wy + 1], [x + wx + ww / 2, y - h + wy + wh]), 1.4),
      ...line(straight([x + wx, y - h + wy + wh * 0.55], [x + wx + ww, y - h + wy + wh * 0.55]), 1.4),
    ]),
  ];
  return {
    bend: 'dome',
    inks: { key: INK, second: APRICOT, third: RED },
    layers: [
      {
        marks: [
          { d: SKY, fill: NIGHT },
          ...inside(SKY, [
            { d: rays(...FLAME, 0, 330, 22, { turn: 4 }), fill: DUSK },
            { d: ridges(...FLAME, 100, 250, { rows: 7, per: 34, long: 16, seed: 21 }), fill: APRICOT, opacity: 0.5 },
            { d: screen(...FLAME, 30, 112, 8.4, 3.3), fill: LIGHT },
            ...piece('M-10 206C40 190 90 194 140 202L200 202C240 194 290 190 330 206V280H-10Z', '#34377f', 2.6),
            // the street comes out of the houses and passes below the window
            { d: 'M-6 262C30 236 76 220 124 204L142 204C122 224 96 246 84 280H-6Z', fill: APRICOT, opacity: 0.9 },
            {
              d: hatch(80, 240, 120, 44, { gap: 9, turn: -34, belly: 0.7, seed: 5 }),
              fill: NIGHT,
              opacity: 0.5,
              clip: 'M-6 262C30 236 76 220 124 204L142 204C122 224 96 246 84 280H-6Z',
            },
            ...house([4, 202, 34, 44], '#8a4f7d', RED, [
              [5, 11, 9, 13],
              [19, 11, 9, 13],
            ]),
            ...house([96, 200, 30, 50], '#5a62ad', APRICOT, [
              [9, 9, 12, 13],
              [9, 29, 12, 13],
            ]),
            ...house([206, 200, 28, 38], APRICOT, '#7b3d62', [[8, 10, 12, 15]]),
            ...house([240, 200, 30, 58], '#8a4f7d', RED, [
              [9, 10, 12, 13],
              [9, 33, 12, 13],
            ]),
            ...house([277, 201, 34, 40], '#5a62ad', APRICOT, [
              [5, 11, 9, 13],
              [19, 11, 9, 13],
            ]),
          ]),
          ...line(curve(STRING), 2),
          ...BULBS.flatMap(([x, y, colour]) => bulb(x, y, colour)),
          ...neighbour(tools, {
            x: 60,
            y: 254,
            tall: 104,
            skin: '#c98a5e',
            hair: PINE,
            cut: 'hat',
            coat: RED,
            legs: '#2f3a78',
            shoes: '#5b3a2a',
            left: [30, 212],
            right: [92, 194],
            look: 0.7,
            cheeks: '#f08a6a',
          }),
          // a parcel in one hand, a small lantern in the other
          ...piece(box(14, 211, 30, 23, 2), APRICOT, 2.4),
          ...line(straight([29, 211], [29, 234]), 2.2),
          ...line(straight([14, 221], [44, 221]), 2.2),
          ...line('M92 196V203M85 206C85 200 99 200 99 206', 2.2),
          ...piece(box(83, 206, 18, 21, 4), LIGHT, 2.4),
          { d: screen(92, 217, 12, 24, 5.6, 1.7), fill: LIGHT },
          ...inside(SKY, [
            ...piece(box(112, 238, 236, 40, 3), '#b5473f'),
            { d: grain(116, 246, 204, 20, 26, 9), fill: INK, opacity: 0.8 },
          ]),
          ...limb(arc(222, 241, 11, -100, 130), LIGHT, 4.4),
          ...piece('M122 236C122 230 218 230 218 236C218 248 200 252 170 252C140 252 122 248 122 236Z', LIGHT),
          ...piece(WAX, CREAM),
          ...shade(WAX, hatch(195, 184, 30, 120, { gap: 5.4, belly: 1.1, seed: 4 })),
          ...piece(DRIPS, '#ffffff'),
          ...line('M170 112C170 106 168 102 170 98', 3),
          { d: worn(4, 4, 312, 262, 110, 31), fill: CREAM, opacity: 0.55 },
        ],
      },
      {
        life: 'flicker',
        about: [170, 104],
        marks: [
          ...piece(drop(170, 32, 23, 106), APRICOT, 3),
          ...flat(drop(170, 54, 15, 104), LIGHT),
          { d: drop(170, 76, 8, 102), fill: '#ffffff' },
        ],
      },
    ],
  };
}
