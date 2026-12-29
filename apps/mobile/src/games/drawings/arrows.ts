/** Four plush arrows that dance, in the order of MOVES. Each has its own colour, and its face always looks at us. */
import type { Drawing, Point, Tone } from '../../ui/icons/draw.ts';
import { face, fill, oval, poly, shine, solid, stroke, T } from '../../ui/icons/draw.ts';

const UP: readonly Point[] = [
  [24, 3.4],
  [44, 24.6],
  [33.6, 24.6],
  [33.6, 43.6],
  [14.4, 43.6],
  [14.4, 24.6],
  [4, 24.6],
];
/** The same arrow a little smaller, where the seam is. */
const SEAM: readonly Point[] = [
  [24, 8.4],
  [36.8, 21.8],
  [30.4, 21.8],
  [30.4, 40.4],
  [17.6, 40.4],
  [17.6, 21.8],
  [11.2, 21.8],
];

function arrow(tone: Tone, quarters: number): Drawing {
  const turn = ([x, y]: Point): Point => {
    let [a, b] = [x - 24, y - 24];
    for (let i = 0; i < quarters; i++) [a, b] = [-b, a];
    return [24 + a, 24 + b];
  };
  const [cx, cy] = turn([24, 23]);
  return [
    ...solid(poly(UP.map(turn), 3.6), tone, { depth: 3 }),
    ...stroke(poly(SEAM.map(turn), 2.4), tone.light, 1.5, 0.75),
    ...shine(...turn([20.6, 11.6]), 2, 1.1, -45, 0.6),
    ...face(cx, cy, 4.7),
    ...fill(oval(cx - 7.4, cy + 3, 1.7, 1.1), '#ff8f7a', 0.7),
    ...fill(oval(cx + 7.4, cy + 3, 1.7, 1.1), '#ff8f7a', 0.7),
  ];
}

export const ARROWS: readonly Drawing[] = [T.honey, T.coral, T.sky, T.lime].map(arrow);
/** For sparks and dust of the same colour. */
export const ARROW_COLOURS = [T.honey, T.coral, T.sky, T.lime].map(({ base }) => base);
