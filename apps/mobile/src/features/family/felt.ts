/** Twelve pieces of felt, cut out by hand: every one differs in shape and in colour, and none belongs to anybody. */
import type { Drawing } from '../../ui/icons/draw.ts';
import { fill, heart, leaf, oval, scallop, solid, star, stroke, T } from '../../ui/icons/draw.ts';

const cut = { rim: 2.4, depth: 3 };
const button = (tone: (typeof T)[keyof typeof T]): Drawing => [
  ...solid(oval(24, 24, 17), tone, cut),
  ...stroke(oval(24, 24, 11), tone.shade, 2),
  ...[-4, 4].flatMap((x) => [-4, 4].flatMap((y) => fill(oval(24 + x, 24 + y, 2.1), tone.rim))),
];

export const PIECE_DRAWINGS: readonly Drawing[] = [
  solid(heart(24, 25, 36, 33), T.coral, cut),
  solid(star(24, 25, 21, 11.5, 5, 6), T.honey, cut),
  button(T.teal),
  [...solid(scallop(24, 24, 19, 6, 5.5), T.pink, cut), ...solid(oval(24, 24, 6), T.lemon, { rim: 1.8, depth: 1.4 })],
  [...solid(leaf(7, 38, 41, 9, 22), T.leaf, cut), ...stroke('M12 34L34 15', T.leaf.rim, 2)],
  button(T.violet),
  solid(heart(24, 25, 34, 31), T.sky, cut),
  [...solid(scallop(24, 24, 19, 6, 5.5), T.orange, cut), ...solid(oval(24, 24, 6), T.cream, { rim: 1.8, depth: 1.4 })],
  solid(star(24, 25, 21, 11.5, 5, 6), T.aqua, cut),
  solid(heart(24, 25, 34, 31), T.berry, cut),
  button(T.honey),
  [...solid(leaf(41, 38, 7, 9, -22), T.lime, cut), ...stroke('M36 34L14 15', T.lime.rim, 2)],
];

/** Where they come to rest, from the bottom up, on the grid of the glass (92 x 110). */
export const RESTING = [
  { x: 24, y: 93, tilt: -14 },
  { x: 46, y: 95, tilt: 8 },
  { x: 69, y: 92, tilt: 18 },
  { x: 34, y: 78, tilt: 12 },
  { x: 58, y: 79, tilt: -16 },
  { x: 74, y: 73, tilt: 10 },
  { x: 19, y: 71, tilt: 22 },
  { x: 43, y: 62, tilt: -10 },
  { x: 64, y: 59, tilt: 14 },
  { x: 24, y: 53, tilt: -20 },
  { x: 45, y: 46, tilt: 12 },
  { x: 64, y: 44, tilt: -8 },
] as const;
