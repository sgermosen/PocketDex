/** The gate at the end of the path, printed with the inks of the festival. Closed it has two low doors, and somebody looks over them. */
import type { Drawing } from '../../../ui/icons/draw.ts';
import { box, heart, oval, place, poly, line as straight } from '../../../ui/icons/draw.ts';
import { mix } from '../../../ui/theme/colour-math.ts';
import { grain, press, rays, screen } from './press.ts';
import type { Inks } from './print.ts';

export const GATE = { width: 320, height: 200 } as const;
/** Where somebody stands in it: the middle, and how large. */
export const DOORWAY = { x: 160, y: 118, size: 84 } as const;
/** The path comes from above, passes on the left, and ends in front of the doors. */
export const WAY = 'M160 -4C158 26 92 26 54 56C18 84 26 134 70 158C104 176 140 178 160 184';

const PAPER = '#fff6e2';
const LIGHT = '#ffd873';

export interface GatePrint {
  /** Behind the path. */
  ground: Drawing;
  /** In front of the path, behind whoever stands in it. */
  arch: Drawing;
  /** In front of everybody. */
  doors: Drawing;
}

export function gateOf({
  inks: { key, second },
  accent,
  sign,
  open,
}: {
  inks: Inks;
  accent: string;
  sign: Drawing;
  open: boolean;
}): GatePrint {
  const { flat, line, piece, limb, dark } = press(key);
  const stone = mix(accent, PAPER, 0.18);
  const meadow = 'M4 184C60 170 260 170 316 184V198C260 202 60 202 4 198Z';
  /** Joints between the stones of the arch: [degrees], and of the posts: [y]. */
  const joints =
    [196, 222, 246, 294, 318, 344]
      .map((degrees) => {
        const a = (degrees * Math.PI) / 180;
        const [cos, sin] = [Math.cos(a), Math.sin(a)];
        return straight([160 + cos * 47, 94 + sin * 47], [160 + cos * 69, 94 + sin * 69]);
      })
      .join('') + [112, 134, 156].map((y) => `M91 ${y}H113M207 ${y}H229`).join('');
  const lantern = (x: number): Drawing => [
    ...limb(`M${x < 160 ? 92 : 228} 74H${x}V84`, stone, 3, 2),
    ...(open ? [{ d: screen(x, 102, 14, 34, 6, 2.2), fill: LIGHT }] : []),
    ...piece(
      poly(
        [
          [x - 13, 94],
          [x, 82],
          [x + 13, 94],
        ],
        2,
      ),
      stone,
      2.4,
    ),
    ...piece(box(x - 9, 94, 18, 20, 3), open ? LIGHT : mix(key, PAPER, 0.72), 2.4),
    ...(open ? [{ d: oval(x, 105, 3, 5), fill: PAPER }] : []),
    ...dark(box(x - 11, 113, 22, 4.6, 1.6)),
  ];
  const door = (x: number): Drawing => [
    ...piece(
      `M${x} 178V150Q${x + 7} 138 ${x + 14} 150V178ZM${x + 14} 178V150Q${x + 21} 138 ${x + 28} 150V178ZM${x + 28} 178V150Q${x + 35} 138 ${x + 42} 150V178Z`,
      second,
      2.4,
    ),
    ...line(`M${x} 170H${x + 42}`, 2.4),
    ...flat(heart(x + 21, 159.6, 9), key),
  ];
  /** Swung open to the front. */
  const leaf = (side: -1 | 1): Drawing =>
    piece(
      poly(
        [
          [160 + side * 46, 146],
          [160 + side * 70, 156],
          [160 + side * 70, 196],
          [160 + side * 46, 180],
        ],
        2,
      ),
      second,
      2.4,
    );
  return {
    ground: [
      ...(open
        ? [{ d: rays(160, 112, 50, 176, 26, { turn: 3 }), fill: second, opacity: 0.5, clip: 'M-10 -4H330V180H-10Z' }]
        : [{ d: screen(160, 104, 60, 104, 8, 2.2), fill: second, opacity: 0.8 }]),
      ...piece(meadow, mix(second, PAPER, 0.42), 2.6),
      { d: grain(8, 180, 304, 17, 34, 3), fill: key, opacity: 0.5, clip: meadow },
    ],
    arch: [
      ...flat('M114 180V94A46 46 0 0 1 206 94V180Z', open ? '#ffe9ae' : mix(key, second, 0.12)),
      ...lantern(70),
      ...lantern(250),
      ...piece('M90 180V94A70 70 0 0 1 230 94V180H206V94A46 46 0 0 0 114 94V180Z', stone, 3),
      ...line(joints, 1.8),
      ...piece(box(84, 174, 36, 13, 3), stone, 2.6),
      ...piece(box(200, 174, 36, 13, 3), stone, 2.6),
      ...piece(oval(160, 25, 22), PAPER, 2.8),
      ...place(sign, 160, 25, 33),
    ],
    doors: open ? [...leaf(-1), ...leaf(1)] : [...door(117), ...door(161)],
  };
}
