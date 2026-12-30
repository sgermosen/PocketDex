/** A tomato, a cat that is a tiger tonight, and soup for both of them. */
import type { Drawing } from '../../../ui/icons/draw.ts';
import { arc, blob, curve, inside, leaf, oval, star, line as straight } from '../../../ui/icons/draw.ts';
import { dot, field, grain, press, rays, ridges, screen, turned, worn } from './press.ts';
import type { Layer, Print } from './print.ts';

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
/** Petals of a full flower, one ring of them. */
const petals = (x: number, y: number, far: number, size: number, many: number, turn = 0): string =>
  Array.from({ length: many }, (_, i) => {
    const a = (i * Math.PI * 2) / many + turn;
    return dot(x + Math.cos(a) * far, y + Math.sin(a) * far, Math.round(size * 10) / 10);
  }).join('');

export function kindMasks(): Print {
  const { flat, line, piece, dark, limb, smile } = press(INK);
  /** A marigold: three rings of petals, each one in front of the other. */
  const flower = (x: number, y: number, r: number, colour: string, heartColour: string): Drawing => {
    const rings: readonly (readonly [string, string])[] = [
      [petals(x, y, r * 0.74, r * 0.3, 11), colour],
      [petals(x, y, r * 0.42, r * 0.27, 8, 0.3), colour],
      [dot(x, y, Math.round(r * 3.2) / 10), heartColour],
    ];
    return rings.flatMap(([d, ink]) => [
      { d, stroke: INK, width: 4 },
      { d: dot(x, y, Math.round(r * 5) / 10), fill: ink },
      { d, fill: ink },
    ]);
  };
  const flags = [
    [10, 16, PINK, star(45, 44, 11, 5, 8, 1)],
    [86, 24, AMBER, `${oval(121, 48, 9, 11)}M117 60h8v5h-8Z`],
    [162, 24, VIOLET, star(197, 52, 12, 5.4, 5, 1)],
    [238, 16, GREEN, `${oval(265, 44, 5, 9, 30)}${oval(281, 44, 5, 9, -30)}${oval(273, 38, 4, 7)}`],
  ] as const;
  /** The cat behind the tiger: grey, and rather pleased with itself. */
  const cat: Drawing = [
    ...limb(
      curve([
        [270, 236],
        [300, 236],
        [306, 206],
        [292, 196],
      ]),
      GREY,
      12,
    ),
    ...piece('M196 254C188 214 198 184 226 180C258 180 274 212 268 254Z', GREY, 3),
    ...line('M252 214l13 -3M254 227l14 -1M253 240l14 1', 2.6),
    ...piece('M197 130L190 92L221 108Z', GREY, 3),
    ...piece('M253 126L262 94L231 107Z', GREY, 3),
    ...flat('M201 118L197 101L211 109Z', PINK),
    ...piece(oval(226, 142, 37, 34), GREY, 3),
    ...line('M218 111v8M226 109v11M234 111v8', 2.6),
    ...dark(oval(211, 140, 5, 6.6)),
    ...dark(oval(241, 140, 5, 6.6)),
    { d: oval(209.4, 137, 1.7, 2.2), fill: CREAM },
    { d: oval(239.4, 137, 1.7, 2.2), fill: CREAM },
    { d: oval(201, 153, 6, 4.4), fill: PINK, opacity: 0.8 },
    ...piece('M221 149h10l-5 6Z', PINK, 2),
    ...line('M226 155V159M226 159Q218 167 211 160M226 159Q234 167 241 160M196 150l-15 -3M196 157l-14 3', 2.2),
    ...piece(oval(211, 252, 13, 8), CREAM, 2.6),
    ...piece(oval(243, 252, 13, 8), CREAM, 2.6),
  ];
  const mask = blob([
    [250, 112],
    [276, 102],
    [302, 112],
    [311, 138],
    [299, 160],
    [276, 169],
    [253, 160],
    [241, 138],
  ]);
  /** The tiger that is held beside the face, so that everybody knows who it is. */
  const tiger: Drawing = turned(
    [
      ...limb(straight([276, 160], [276, 226]), '#d9a066', 5),
      ...piece(oval(248, 112, 10), ORANGE, 2.8),
      ...piece(oval(304, 112, 10), ORANGE, 2.8),
      ...piece(mask, ORANGE, 3.2),
      ...inside(mask, [
        {
          d: 'M270 98h12l-6 17ZM256 102l9 -2l-2 15ZM296 102l-9 -2l2 15ZM234 128l17 4l-17 6ZM236 145l16 0l-14 8ZM318 128l-17 4l17 6ZM316 145l-16 0l14 8Z',
          fill: INK,
        },
        ...piece('M276 140C262 136 256 150 263 160C269 167 283 167 289 160C296 150 290 136 276 140Z', CREAM, 2.4),
      ]),
      ...piece(oval(262, 131, 7.4, 8), CREAM, 2.6),
      ...piece(oval(290, 131, 7.4, 8), CREAM, 2.6),
      ...dark(oval(262, 132, 3.2, 4.2)),
      ...dark(oval(290, 132, 3.2, 4.2)),
      ...dark('M270 142h12l-6 6Z'),
      ...line('M276 148v4M276 152q-6 5 -11 0M276 152q6 5 11 0', 2.2),
      ...line(mask, 3.2),
      ...piece(oval(276, 206, 9.4), GREY, 2.8),
    ],
    276,
    206,
    4,
    [-7, 0],
  );
  const tomato = blob([
    [88, 126],
    [126, 130],
    [150, 160],
    [146, 204],
    [118, 228],
    [58, 228],
    [30, 204],
    [26, 160],
    [50, 130],
  ]);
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
            { d: screen(...LAMP, 26, 112, 8.6, 3.4), fill: ORANGE },
            ...piece(oval(...LAMP, 27), CREAM, 2.8),
            ...[
              [150, 110, 6],
              [168, 122, 8],
              [154, 130, 4],
            ].map(([cx, cy, r]) => ({ d: oval(cx!, cy!, r!), fill: AMBER, opacity: 0.8 })),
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
          ...limb(
            curve([
              [34, 168],
              [16, 184],
              [22, 202],
            ]),
            RED,
            12,
          ),
          ...piece(oval(23, 206, 8), SKIN, 2.6),
          ...piece(tomato, RED, 3.2),
          ...line('M56 140C44 160 42 196 54 220M120 142C134 162 134 196 122 220', 2),
          { d: oval(44, 168, 5, 13, 14), fill: '#f58a74' },
          ...piece(oval(88, 172, 31, 32), SKIN, 3),
          ...smile(88, 172, 12, { cheeks: '#ee6a50', open: true, look: 0.3 }),
          ...line(arc(91, 178, 3.4, 20, 160), 2),
          ...piece(
            'M88 144C76 150 62 150 52 142C62 140 68 136 72 130C62 130 54 124 50 116C64 118 74 120 82 126C80 116 82 106 90 98C96 108 98 116 96 126C104 120 114 116 126 118C120 126 112 130 104 132C108 138 114 142 124 144C112 150 98 150 88 144Z',
            GREEN,
            3,
          ),
          ...limb('M90 116C90 108 94 104 98 102', GREEN, 4.4, 2.2),
          ...turned(cat, 0, 0, 0, [-6, 0]),
        ],
      },
      { life: 'bob', marks: tiger },
      ...[148, 164].map((x, i): Layer => {
        const steam = `M${x} ${208 - i * 4}c-7 -7 7 -13 0 -20s7 -13 0 -20`;
        return {
          life: 'rise',
          by: [0, -12],
          after: 0.3 + i / 2,
          marks: [...line(steam, 7.6), { d: steam, stroke: CREAM, width: 3.8 }],
        };
      }),
      {
        marks: [
          // the soup, and the flowers that show the way home
          ...piece('M124 220H190C190 240 178 252 157 252C136 252 124 240 124 220Z', VIOLET, 3),
          ...piece(oval(157, 220, 33, 7.4), AMBER, 2.8),
          { d: `${dot(146, 219, 2.6)}${dot(160, 222, 2.2)}${dot(170, 218, 2.6)}`, fill: RED },
          ...line('M134 236q11 6 22 0t22 0', 2.2),
          ...piece(leaf(10, 262, 34, 246, 7), GREEN, 2.2),
          ...flower(20, 248, 16, ORANGE, AMBER),
          ...flower(47, 259, 12, AMBER, ORANGE),
          ...piece(leaf(310, 262, 286, 246, 7), GREEN, 2.2),
          ...flower(300, 248, 16, AMBER, ORANGE),
          ...flower(273, 260, 12, ORANGE, AMBER),
          { d: worn(4, 4, 312, 262, 100, 149), fill: CREAM, opacity: 0.55 },
        ],
      },
    ],
  };
}
