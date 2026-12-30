/** A cup that was broken, was mended with gold, and has a new job. */
import type { Drawing } from '../../../ui/icons/draw.ts';
import { arc, box, curve, inside, line as straight, oval, star } from '../../../ui/icons/draw.ts';
import { field, hatch, press, rays, ridges, screen, worn } from './press.ts';
import type { Print } from './print.ts';

const INK = '#123d36';
const GREEN = '#4fae92';
const MINT = '#74c6a6';
const LEMON = '#ffe58a';
const GOLD = '#f4b63a';
const LEAF = '#8ccb4a';
const DEEP = '#3f8f4f';
const CREAM = '#fff8e4';
const SOIL = '#7a4a34';
const WOOD = '#d98e4f';
const RED = '#e2573f';
const WATER = '#5fc1e6';

const SKY = field(4, 4, 312, 262, 41);
const MIDDLE = [156, 96] as const;
const CUP = 'M98 170H214C214 214 202 240 186 246H126C110 240 98 214 98 170Z';
const LEFT_LEAF = 'M156 108C132 116 92 108 78 66C112 58 148 74 156 108Z';
const RIGHT_LEAF = 'M156 92C162 58 192 34 232 40C230 78 196 102 156 92Z';

export function seedAndSpark(): Print {
  const tools = press(INK);
  const { flat, line, piece, shade, limb } = tools;
  const drop = (x: number, y: number, size: number): Drawing =>
    piece(
      `M${x} ${y - size * 1.5}C${x + size * 0.4} ${y - size * 0.6} ${x + size} ${y - size * 0.2} ${x + size} ${y + size * 0.4}A${size} ${size} 0 1 1 ${x - size} ${y + size * 0.4}C${x - size} ${y - size * 0.2} ${x - size * 0.4} ${y - size * 0.6} ${x} ${y - size * 1.5}Z`,
      WATER,
      2.2,
    );
  const spark = (x: number, y: number, size: number): Drawing => piece(star(x, y, size, size * 0.34, 4, 1.4), LEMON, 2);
  return {
    bend: 'rise',
    inks: { key: INK, second: LEAF, third: RED },
    layers: [
      {
        marks: [
          { d: SKY, fill: GREEN },
          ...inside(SKY, [
            { d: rays(...MIDDLE, 0, 330, 20, { turn: 9 }), fill: MINT },
            { d: ridges(...MIDDLE, 108, 240, { rows: 6, per: 32, long: 15, seed: 33 }), fill: LEMON, opacity: 0.6 },
            { d: screen(...MIDDLE, 20, 100, 8.4, 3), fill: LEMON },
            // the table on which things are mended
            ...piece('M-10 238H330V280H-10Z', WOOD),
            {
              d: hatch(160, 256, 330, 22, { gap: 6, belly: 0.9, seed: 12 }),
              fill: INK,
              opacity: 0.8,
              clip: 'M-10 238H330V280H-10Z',
            },
          ]),
          // the screwdriver and what is left over
          ...limb(straight([26, 252], [66, 214]), '#cfd8ea', 5),
          ...limb(straight([60, 220], [88, 193]), RED, 14, 2.8),
          ...line(straight([66, 206], [80, 220]), 2),
          ...piece(oval(240, 250, 8, 5.4), '#cfd8ea', 2.2),
          ...line(straight([236, 252], [244, 248]), 2),
          ...piece(oval(264, 256, 6.6, 4.6), GOLD, 2.2),
          // the cup, its handle, and the seams of gold
          ...limb(arc(216, 200, 22, -92, 88), CREAM, 9, 2.8),
          ...piece(CUP, CREAM, 3),
          ...shade(CUP, hatch(206, 208, 34, 80, { gap: 5.6, belly: 1.1, seed: 4 })),
          ...inside(CUP, [
            { d: box(90, 184, 130, 7), fill: '#6fa8dc' },
            { d: hatch(156, 187.4, 116, 0.5, { gap: 5, belly: 1.2, seed: 1 }), fill: CREAM },
            ...line(
              'M128 168L138 190L126 204L142 222L136 248M138 190L166 200L188 188L216 196M166 200L172 226L162 248',
              6.4,
            ),
            {
              d: 'M128 168L138 190L126 204L142 222L136 248M138 190L166 200L188 188L216 196M166 200L172 226L162 248',
              stroke: GOLD,
              width: 3.6,
            },
          ]),
          ...line(CUP, 3),
          ...piece(oval(156, 170, 58, 11), SOIL, 3),
          ...line('M116 168C122 164 130 164 136 168M170 172C176 168 186 168 192 171', 2),
          // the can that comes from the right
          ...limb('M262 86C238 92 226 104 214 122', RED, 8),
          ...piece('M206 116L226 126L216 138L198 128Z', RED, 2.8),
          ...limb('M302 44C322 60 318 96 296 106', RED, 6),
          ...piece(
            'M258 56L300 38C306 36 312 40 314 46L322 88C322 94 318 98 312 100L280 112C274 114 268 110 266 104Z',
            RED,
            3,
          ),
          ...shade(
            'M258 56L300 38C306 36 312 40 314 46L322 88C322 94 318 98 312 100L280 112C274 114 268 110 266 104Z',
            hatch(304, 80, 28, 70, { gap: 5.4, turn: -20, belly: 1, seed: 7 }),
          ),
          ...line('M262 74L317 52', 2.2),
          { d: worn(4, 4, 312, 262, 90, 61), fill: CREAM, opacity: 0.6 },
        ],
      },
      { life: 'fall', after: 0, marks: [...drop(202, 146, 5), ...drop(190, 132, 4)] },
      {
        life: 'sway',
        about: [156, 172],
        marks: [
          ...limb(
            curve([
              [158, 172],
              [153, 140],
              [158, 108],
              [156, 84],
            ]),
            LEAF,
            7,
          ),
          ...piece(LEFT_LEAF, LEAF, 3),
          ...shade(LEFT_LEAF, hatch(120, 100, 80, 34, { gap: 6, turn: 28, belly: 1.2, seed: 3 }), DEEP),
          ...line('M154 106C132 98 106 84 88 72', 2.2),
          ...piece(RIGHT_LEAF, LEAF, 3),
          ...shade(RIGHT_LEAF, hatch(200, 82, 80, 34, { gap: 6, turn: -34, belly: 1.2, seed: 5 }), DEEP),
          ...line('M158 90C176 74 200 56 222 48', 2.2),
          ...flat('M156 88C142 72 144 50 156 40C168 50 170 72 156 88Z', LEMON),
          ...line('M156 88C142 72 144 50 156 40C168 50 170 72 156 88ZM156 84V60', 2.6),
        ],
      },
      { life: 'twinkle', after: 0.2, marks: [...spark(46, 168, 13), ...spark(26, 214, 7)] },
      { life: 'twinkle', after: 0.7, marks: [...spark(72, 146, 8), ...spark(26, 134, 6)] },
    ],
  };
}
