/** The gate at the end of the path, printed with the inks of the festival: a shadow stands in it, behind two low doors that open. */
import type { Drawing } from '../../../ui/icons/draw.ts';
import { box, heart, oval, place, poly, line as straight } from '../../../ui/icons/draw.ts';
import { mix } from '../../../ui/theme/colour-math.ts';
import { grain, press, rays, screen } from './press.ts';
import type { Inks } from './print.ts';

/** `top` = air above the sign, so that it does not hang from the card over it. */
export const GATE = { width: 320, height: 216, top: -12 } as const;
/** Where somebody stands: the middle, the ground, and how large behind the closed doors. When they open it steps out and gets larger. */
export const DOORWAY = { x: 160, ground: 179, size: 94, outside: 118 } as const;
/** The path comes from above, passes on the left, and ends at the doorstep. */
export const WAY = 'M160 -16C160 22 92 24 54 56C18 84 26 134 66 158C88 171 108 177 132 183';
/** Where the two doors hang on their posts. */
export const HINGES = [114, 206] as const;

const PAPER = '#fff6e2';
const LIGHT = '#ffd873';

export interface GatePrint {
  /** Behind the path. */
  ground: Drawing;
  /** In front of the path, behind whoever stands in it. */
  arch: Drawing;
  /** In front of whoever stands in it: left and right. They swing on their hinges. */
  doors: readonly [Drawing, Drawing];
  /** Over the end of the path and the lower edge of the doors. */
  step: Drawing;
}

export interface GateLook {
  inks: Inks;
  accent: string;
  /** Of the evening behind the gate. */
  sky: string;
  /** The picture on the keystone. */
  sign: Drawing;
  open: boolean;
}

export function gateOf({ inks: { key, second }, accent, sky, sign, open }: GateLook): GatePrint {
  const { flat, line, piece, limb, dark } = press(key);
  const stone = mix(accent, PAPER, 0.18);
  const meadow = 'M4 186C60 172 260 172 316 186V200C260 204 60 204 4 200Z';
  /** Joints between the stones of the arch, by degrees, and between those of the posts. */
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
    ...(open ? [{ d: screen(x, 104, 13, 34, 6, 2.2), fill: LIGHT }] : []),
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
    ...piece(box(x - 9, 94, 18, 20, 3), open ? LIGHT : mix(sky, PAPER, 0.6), 2.4),
    ...(open ? [{ d: oval(x, 105, 3, 5), fill: PAPER }] : []),
    ...dark(box(x - 11, 113, 22, 4.6, 1.6)),
  ];
  const door = (x: number): Drawing => [
    ...piece(
      `M${x} 182V152Q${x + 7.5} 139 ${x + 15} 152V182ZM${x + 15} 182V152Q${x + 22.5} 139 ${x + 30} 152V182ZM${x + 30} 182V152Q${x + 37.5} 139 ${x + 45} 152V182Z`,
      second,
      2.4,
    ),
    ...flat(heart(x + 22.5, 163, 10), key),
  ];
  return {
    ground: [
      open
        ? { d: rays(160, 110, 50, 109, 26, { turn: 3 }), fill: second, opacity: 0.55 }
        : { d: screen(160, 104, 60, 104, 8, 2.2), fill: second, opacity: 0.8 },
      ...piece(meadow, mix(second, PAPER, 0.42), 2.6),
      { d: grain(8, 182, 304, 17, 34, 3), fill: key, opacity: 0.5, clip: meadow },
    ],
    arch: [
      ...flat('M114 184V94A46 46 0 0 1 206 94V184Z', open ? '#fff0c4' : mix(sky, PAPER, 0.24)),
      ...(open
        ? []
        : [{ d: screen(160, 78, 6, 60, 7, 2.2), fill: PAPER, clip: 'M114 184V94A46 46 0 0 1 206 94V184Z' }]),
      ...lantern(70),
      ...lantern(250),
      ...piece('M90 184V94A70 70 0 0 1 230 94V184H206V94A46 46 0 0 0 114 94V184Z', stone, 3),
      ...line(joints, 1.8),
      ...piece(box(84, 176, 34, 14, 3), stone, 2.6),
      ...piece(box(202, 176, 34, 14, 3), stone, 2.6),
      ...piece(oval(160, 25, 22), PAPER, 2.8),
      ...place(sign, 160, 25, 33),
    ],
    doors: [door(HINGES[0]), door(HINGES[1] - 45)],
    step: piece(box(104, 182, 112, 13, 4), mix(stone, PAPER, 0.4), 2.6),
  };
}
