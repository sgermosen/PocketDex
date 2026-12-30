/** Neighbours on a poster: small and big ones, printed with the same few blocks. */
import type { Drawing, Point } from '../../../ui/icons/draw.ts';
import { arc, blob, box, curve, oval, scallop } from '../../../ui/icons/draw.ts';
import type { Press } from './press.ts';

export type Cut = 'short' | 'bob' | 'curls' | 'bun' | 'tails' | 'bald' | 'scarf' | 'hat';

export interface Neighbour {
  /** Between the feet, on the ground. */
  x: number;
  y: number;
  /** From the ground to the crown. */
  tall: number;
  child?: boolean;
  skin: string;
  hair: string;
  cut: Cut;
  coat: string;
  legs: string;
  shoes: string;
  cheeks?: string;
  /** Where the hands are. Without one the arm hangs. null = it is behind something. */
  left?: Point | null;
  right?: Point | null;
  /** -1 = looks to the left, 1 = to the right. */
  look?: number;
  open?: boolean;
  asleep?: boolean;
  wobbly?: boolean;
  /** Width of the coat at its hem, as a share of the height. */
  wide?: number;
}

/** Fringe of a curly head, in shares of its radius. */
const CURLS: readonly Point[] = [
  [-1, -0.1],
  [-0.72, -0.52],
  [-0.5, -0.36],
  [-0.24, -0.66],
  [0, -0.46],
  [0.26, -0.66],
  [0.5, -0.36],
  [0.74, -0.52],
  [1, -0.1],
];

/** The head alone, for people who look out of something. */
export function head(
  { ink, piece, flat, line, smile }: Press,
  x: number,
  y: number,
  r: number,
  {
    skin,
    hair,
    cut,
    cheeks,
    look = 0,
    open = false,
    asleep = false,
    wobbly = false,
  }: Pick<Neighbour, 'skin' | 'hair' | 'cut' | 'cheeks' | 'look' | 'open' | 'asleep' | 'wobbly'>,
): { behind: Drawing; front: Drawing } {
  const width = Math.max(1.8, r * 0.15);
  const skull = oval(x, y, r, r * 1.04);
  /** Hair that lies on the head: its lower edge is the fringe. */
  const cap = (deep: number, side = 0.1): string =>
    `M${x - r * 1.06} ${y + r * side}C${x - r * 1.22} ${y - r * 1.5} ${x + r * 1.22} ${y - r * 1.5} ${x + r * 1.06} ${y + r * side}C${x + r * 0.9} ${y - r * 0.3} ${x + r * 0.62} ${y - r * deep} ${x + r * 0.2} ${y - r * deep}C${x - r * 0.3} ${y - r * deep} ${x - r * 0.84} ${y - r * (deep - 0.12)} ${x - r * 1.06} ${y + r * side}Z`;
  const behind: Drawing = [];
  const top: Drawing = [];
  switch (cut) {
    case 'short':
      top.push(...piece(cap(0.5), hair, width));
      break;
    case 'bob':
      behind.push(
        ...piece(
          blob([
            [x, y - r * 1.24],
            [x + r * 1.2, y - r * 0.6],
            [x + r * 1.34, y + r * 0.5],
            [x + r * 0.9, y + r * 1.02],
            [x - r * 0.9, y + r * 1.02],
            [x - r * 1.34, y + r * 0.5],
            [x - r * 1.2, y - r * 0.6],
          ]),
          hair,
          width,
        ),
      );
      top.push(...piece(cap(0.42, 0.24), hair, width));
      break;
    case 'curls':
      behind.push(...piece(scallop(x, y - r * 0.28, r * 1.5, 11, r * 0.16), hair, width));
      top.push(
        ...flat(
          `${curve(
            CURLS.map(([cx, cy]): Point => [x + cx * r, y + cy * r]),
            false,
            1.3,
          )}Z`,
          hair,
        ),
        ...line(
          curve(
            CURLS.map(([cx, cy]): Point => [x + cx * r, y + cy * r]),
            false,
            1.3,
          ),
          width,
        ),
      );
      break;
    case 'bun':
      behind.push(...piece(oval(x, y - r * 1.3, r * 0.5, r * 0.44), hair, width));
      top.push(...piece(cap(0.62), hair, width));
      break;
    case 'tails':
      behind.push(
        ...piece(oval(x - r * 1.4, y + r * 0.2, r * 0.42, r * 0.66, 18), hair, width),
        ...piece(oval(x + r * 1.4, y + r * 0.2, r * 0.42, r * 0.66, -18), hair, width),
      );
      top.push(...piece(cap(0.44), hair, width));
      break;
    case 'bald':
      behind.push(
        ...piece(oval(x - r * 0.98, y + r * 0.06, r * 0.32, r * 0.42), hair, width),
        ...piece(oval(x + r * 0.98, y + r * 0.06, r * 0.32, r * 0.42), hair, width),
      );
      break;
    case 'scarf':
      behind.push(
        ...piece(
          blob([
            [x, y - r * 1.3],
            [x + r * 1.26, y - r * 0.5],
            [x + r * 1.36, y + r * 0.7],
            [x + r * 1.1, y + r * 1.6],
            [x - r * 1.1, y + r * 1.6],
            [x - r * 1.36, y + r * 0.7],
            [x - r * 1.26, y - r * 0.5],
          ]),
          hair,
          width,
        ),
      );
      break;
    case 'hat':
      top.push(
        ...piece(
          `M${x - r * 1.08} ${y - r * 0.5}C${x - r * 1.05} ${y - r * 1.8} ${x + r * 1.05} ${y - r * 1.8} ${x + r * 1.08} ${y - r * 0.5}Z`,
          hair,
          width,
        ),
        ...piece(box(x - r * 1.18, y - r * 0.74, r * 2.36, r * 0.42, r * 0.2), hair, width),
        ...piece(oval(x, y - r * 1.62, r * 0.3), '#fff3d9', width),
      );
      break;
  }
  const small = r * 0.34;
  return {
    behind,
    front: [
      ...piece(skull, skin, width),
      ...smile(x, y + r * 0.14, small, { ...(cheeks ? { cheeks } : {}), look, open, asleep, wobbly }),
      ...top,
      // the nose is one small stroke, and only a face that is large enough has one
      ...(r > 12
        ? [{ d: arc(x + look * r * 0.18, y + r * 0.26, r * 0.12, 20, 160), stroke: ink, width: r * 0.07 }]
        : []),
    ],
  };
}

export function neighbour(tools: Press, who: Neighbour): Drawing {
  const { x, y, tall, child = false, skin, coat, legs, shoes, wide = child ? 0.44 : 0.36 } = who;
  const { piece, limb, line } = tools;
  const r = tall * (child ? 0.185 : 0.135);
  const headY = y - tall + r * 1.1;
  const neck = headY + r * 0.86;
  const hem = y - tall * (child ? 0.2 : 0.24);
  const shoulder = tall * (child ? 0.13 : 0.12);
  const half = (tall * wide) / 2;
  const width = Math.max(2, tall * 0.026);
  const thick = tall * (child ? 0.085 : 0.075);
  const face = head(tools, x, headY, r, who);
  const arm = (side: -1 | 1, hand: Point | null | undefined): Drawing => {
    if (hand === null) return [];
    const from: Point = [x + side * shoulder, neck + tall * 0.075];
    const to: Point = hand ?? [x + side * half * 1.12, hem - tall * 0.06];
    const elbow: Point = [(from[0] + to[0]) / 2 + side * tall * 0.05, (from[1] + to[1]) / 2 + tall * 0.035];
    return [
      ...limb(`M${from[0]} ${from[1]}Q${elbow[0]} ${elbow[1]} ${to[0]} ${to[1]}`, coat, thick, width * 0.9),
      ...piece(oval(to[0], to[1], thick * 0.62), skin, width),
    ];
  };
  const leg = (side: -1 | 1): Drawing => [
    ...limb(`M${x + side * half * 0.42} ${hem - 2}V${y - tall * 0.05}`, legs, thick, width * 0.9),
    ...piece(oval(x + side * half * 0.52, y - tall * 0.03, tall * 0.075, tall * 0.045), shoes, width),
  ];
  const body = `M${x - shoulder} ${neck + 1}C${x - shoulder * 1.5} ${neck + tall * 0.06} ${x - half * 1.02} ${hem - tall * 0.2} ${x - half} ${hem}Q${x} ${hem + tall * 0.05} ${x + half} ${hem}C${x + half * 1.02} ${hem - tall * 0.2} ${x + shoulder * 1.5} ${neck + tall * 0.06} ${x + shoulder} ${neck + 1}Q${x} ${neck - tall * 0.03} ${x - shoulder} ${neck + 1}Z`;
  return [
    ...face.behind,
    ...leg(-1),
    ...leg(1),
    ...piece(body, coat, width),
    ...line(`M${x} ${neck + tall * 0.08}V${hem - tall * 0.02}`, width * 0.7),
    ...arm(-1, who.left),
    ...arm(1, who.right),
    ...face.front,
  ];
}
