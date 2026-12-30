/** Marching squares: the borders of an area that is only known at the corners of a square grid. */
import type { Steps } from '../steps.ts';
import { finish } from '../steps.ts';

/** Sides of a cell: 0 = bottom, 1 = right, 2 = top, 3 = left. */
type Link = readonly [from: number, to: number];

/**
 * Links for every combination of inside corners (1 = bottom left, 2 = bottom right, 4 = top right, 8 = top left).
 * The inside is always on the left of the direction from → to, so areas come out counter-clockwise and holes clockwise.
 */
export const LINKS: ReadonlyArray<readonly Link[]> = [
  [],
  [[0, 3]],
  [[1, 0]],
  [[1, 3]],
  [[2, 1]],
  [
    [0, 3],
    [2, 1],
  ],
  [[2, 0]],
  [[2, 3]],
  [[3, 2]],
  [[0, 2]],
  [
    [1, 0],
    [3, 2],
  ],
  [[1, 2]],
  [[3, 1]],
  [[0, 1]],
  [[3, 0]],
  [],
];

/** Follows the links. Lines that begin and end at the border of the grid are open, all others are closed. */
export const followLinks = (next: Map<number, number>): Lines => finish(followSteps(next));

interface Lines {
  open: number[][];
  closed: number[][];
}
/** So many links between two pauses. */
const PAUSE = 2_000;

/** The same with pauses: the river and the parks of the largest globe have tens of thousands of links. */
export function* followSteps(next: Map<number, number>): Steps<Lines> {
  const open: number[][] = [];
  const closed: number[][] = [];
  yield;
  const targets = new Set(next.values());
  yield;
  const walk = (start: number): number[] => {
    const line = [start];
    for (let at = next.get(start); at !== undefined; at = next.get(at)) {
      next.delete(line[line.length - 1]!);
      if (at === start) break;
      line.push(at);
    }
    return line;
  };
  let seen = 0;
  for (const start of [...next.keys()]) {
    if (++seen % PAUSE === 0) yield;
    if (!targets.has(start)) open.push(walk(start));
  }
  yield;
  for (const start of [...next.keys()]) {
    if (++seen % PAUSE === 0) yield;
    if (!next.has(start)) continue;
    closed.push(walk(start));
    yield;
  }
  return { open, closed };
}
