/** A tomato, a cat that is a tiger tonight, and soup for both of them. */
import type { Drawing } from '../../../ui/icons/draw.ts';
import { arc, blob, box, curve, inside, leaf, line as straight, oval, poly, scallop, star } from '../../../ui/icons/draw.ts';
import { dot, field, grain, press, rays, ridges, screen, worn } from './press.ts';
import type { Print } from './print.ts';

const INK = '#10343a';
const DEEP = '#1c5a60';
const TEAL = '#2b7a7c';
const ORANGE = '#f8992c';
const AMBER = '#ffc65c';
const VIOLET = '#8a56c9';
const PINK = '#f2658d';
const RED = '#e0483c';
const GREEN = '#5aa84c';
const CREAM = '#fff4dc';
const SKIN = '#c98a5e';
const GREY = '#a8a3b8';

const SKY = field(4, 4, 312, 262, 139);
const LAMP = [160, 118] as const;

/** Cut paper that hangs over the street: a flag with holes in it, and a wavy hem. */
function cutPaper(x: number, y: number, w: number, h: number, figure: string): string {
  const hem = Array.from({ length: 5 }, () => `q${-w / 10} ${h * 0.16} ${-w / 5} 0`).join('');
  const dots = [0.2, 0.4, 0.6, 0.8].map((k) => dot(x + w * k, y + h * 0.14, 1.9)).join('');
  return `M${x} ${y}H${x + w}V${y + h}${hem}Z${figure}${dots}${dot(x + w * 0.16, y + h * 0.8, 2.4)}${dot(x + w * 0.84, y + h * 0.8, 2.4)}`;
}
const marigold = (x: number, y: number, r: number): string => scallop(x, y, r, 11, r * 0.2);

export function kindMasks(): Print {
  const { line, piece, dark, limb, smile } = press(INK);
  const flower = (x: number, y: number, r: number, colour: string): Drawing => [
    ...piece(marigold(x, y, r), colour, 2.4),
    ...line(scallop(x, y, r * 0.62, 8, r * 0.14), 1.6),
    ...dark(oval(x, y, r * 0.14)),
  ];
  const flags = [
    [10, 16, PINK, star(45, 44, 11, 5, 8, 1)],
    [86, 24, AMBER, `${oval(121, 48, 9, 11)}M117 60h8v5h-8Z`],
    [162, 24, VIOLET, star(197, 52, 12, 5.4, 5, 1)],
    [238, 16, GREEN, `${oval(265, 44, 5, 9, 30)}${oval(281, 44, 5, 9, -30)}${oval(273, 38, 4, 7)}`],
  ] as const;
  /** The cat behind the tiger: grey, and rather pleased with itself. */
  const cat: Drawing = [
    ...limb(curve([[284, 214], [306, 206], [302, 176], [288, 170]]), GREY, 12),
    ...piece('M206 254C198 214 208 184 236 180C268 180 284 212 278 254Z', GREY, 3),
    ...line('M262 208l12 -3M264 220l13 -1M263 232l13 1', 2.6),
    ...piece('M208 128L204 92L232 108Z', GREY, 3),
    ...piece('M264 128L268 92L240 108Z', GREY, 3),
    ...piece(oval(236, 142, 36, 33), GREY, 3),
    ...piece('M213 104L210 99L222 108Z', PINK, 0),
    ...line('M228 112v8M236 110v10M244 112v8', 2.6),
    ...dark(oval(222, 140, 4.6, 6)),
    ...dark(oval(250, 140, 4.6, 6)),
    { d: oval(220.6, 137, 1.5, 2), fill: CREAM },
    { d: oval(248.6, 137, 1.5, 2), fill: CREAM },
    ...piece('M231 149h10l-5 6Z', PINK, 2),
    ...line('M236 155V159M236 159Q229 166 223 160M236 159Q243 166 249 160M204 150l-16 -3M204 157l-15 3M268 150l16 -3M268 157l15 3', 2),
    ...piece(oval(222, 252, 13, 8), CREAM, 2.6),
    ...piece(oval(252, 252, 13, 8), CREAM, 2.6),
  ];
  const mask = blob([[206, 116], [236, 104], [266, 116], [276, 144], [262, 168], [236, 178], [210, 168], [196, 144]]);
  const tiger: Drawing = [
    ...limb(straight([272, 160], [296, 226]), '#d9a066', 4.4),
    ...piece(oval(202, 116, 11), ORANGE, 2.8),
    ...piece(oval(270, 116, 11), ORANGE, 2.8),
    ...piece(mask, ORANGE, 3.2),
    ...inside(mask, [
      { d: 'M230 100h12l-6 18ZM214 104l10 -2l-2 16ZM258 104l-10 -2l2 16ZM190 134l18 4l-18 6ZM192 152l17 0l-15 8ZM282 134l-18 4l18 6ZM280 152l-17 0l15 8Z', fill: INK },
      ...piece('M236 146C220 142 214 158 222 168C228 176 244 176 250 168C258 158 252 142 236 146Z', CREAM, 2.4),
    ]),
    ...piece(oval(221, 138, 8.4, 9), CREAM, 2.6),
    ...piece(oval(251, 138, 8.4, 9), CREAM, 2.6),
    ...dark(oval(222, 139, 3.6, 4.6)),
    ...dark(oval(250, 139, 3.6, 4.6)),
    ...dark('M229 149h14l-7 7Z'),
    ...line('M236 156v4M236 160q-7 6 -12 0M236 160q7 6 12 0', 2.2),
    ...line(mask, 3.2),
    ...piece(oval(291, 212, 9), GREY, 2.8),
  ];
  const tomato = blob([[88, 126], [126, 130], [150, 160], [146, 204], [118, 228], [58, 228], [30, 204], [26, 160], [50, 130]]);
  return {
    bend: 'wave',
    inks: { key: INK, second: ORANGE, third: VIOLET },
    layers: [
      {
        marks: [
          { d: SKY, fill: DEEP },
          ...inside(SKY, [
            { d: rays(...LAMP, 0, 330, 22, { turn: 6 }), fill: TEAL },
            { d: ridges(...LAMP, 100, 240, { rows: 6, per: 32, long: 15, seed: 88 }), fill: AMBER, opacity: 0.5 },
            { d: screen(...LAMP, 10, 108, 8.6, 3.2), fill: ORANGE },
            ...piece('M-10 236C70 226 250 226 330 236V280H-10Z', '#144248', 3),
            { d: grain(4, 242, 312, 24, 44, 5), fill: TEAL },
          ]),
          ...line('M2 14C60 22 100 24 160 24C220 24 260 22 318 14', 2.2),
        ],
      },
      {
        life: 'sway',
        about: [160, 18],
        marks: flags.flatMap(([x, y, colour, figure]) => {
          const d = cutPaper(x, y, 70, 48, figure);
          return [
            { d, fill: colour, holes: true },
            { d, stroke: INK, width: 1.8 },
          ];
        }),
      },
      {
        marks: [
          // the tomato
          ...limb('M66 224V246', '#5b74b8', 11),
          ...limb('M108 224V246', '#5b74b8', 11),
          ...piece(oval(62, 250, 14, 8), '#7a4a34', 2.8),
          ...piece(oval(112, 250, 14, 8), '#7a4a34', 2.8),
          ...limb(curve([[34, 168], [16, 184], [22, 202]]), RED, 12),
          ...piece(oval(23, 206, 8), SKIN, 2.6),
          ...piece(tomato, RED, 3.2),
          ...line('M56 140C44 160 42 196 54 220M120 142C134 162 134 196 122 220', 2),
          { d: oval(44, 168, 5, 13, 14), fill: '#f58a74' },
          ...piece(oval(88, 172, 31, 32), SKIN, 3),
          ...smile(88, 172, 12, { cheeks: '#ee6a50', open: true, look: 0.3 }),
          ...line(arc(91, 178, 3.4, 20, 160), 2),
          ...piece('M88 144C76 150 62 150 52 142C62 140 68 136 72 130C62 130 54 124 50 116C64 118 74 120 82 126C80 116 82 106 90 98C96 108 98 116 96 126C104 120 114 116 126 118C120 126 112 130 104 132C108 138 114 142 124 144C112 150 98 150 88 144Z', GREEN, 3),
          ...limb('M90 116C90 108 94 104 98 102', GREEN, 4.4, 2.2),
          ...cat,
        ],
      },
      { life: 'bob', marks: tiger },
      {
        life: 'rise',
        after: 0.3,
        marks: [148, 164].flatMap((x, i) => [
          ...line(`M${x} ${208 - i * 4}c-7 -7 7 -13 0 -20s7 -13 0 -20`, 7.6),
          { d: `M${x} ${208 - i * 4}c-7 -7 7 -13 0 -20s7 -13 0 -20`, stroke: CREAM, width: 3.8 },
        ]),
      },
      {
        marks: [
          // the soup, and the flowers that show the way home
          ...piece('M124 220H190C190 240 178 252 157 252C136 252 124 240 124 220Z', VIOLET, 3),
          ...piece(oval(157, 220, 33, 7.4), AMBER, 2.8),
          { d: `${dot(146, 219, 2.6)}${dot(160, 222, 2.2)}${dot(170, 218, 2.6)}`, fill: RED },
          ...line('M134 236q11 6 22 0t22 0', 2.2),
          ...piece(leaf(10, 262, 34, 246, 7), GREEN, 2.2),
          ...flower(18, 250, 14, ORANGE),
          ...flower(42, 260, 11, AMBER),
          ...piece(leaf(310, 262, 286, 246, 7), GREEN, 2.2),
          ...flower(302, 250, 14, AMBER),
          ...flower(280, 261, 11, ORANGE),
          { d: poly([[0, 0], [0, 0], [0, 0]]), fill: 'none' },
          ...line(box(0, 0, 0, 0), 0),
          { d: worn(4, 4, 312, 262, 100, 149), fill: CREAM, opacity: 0.55 },
        ],
      },
    ],
  };
}
