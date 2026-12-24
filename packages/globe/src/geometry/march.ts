/** Marching squares: the borders of an area that is only known at the corners of a square grid. */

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
export function followLinks(next: Map<number, number>): { open: number[][]; closed: number[][] } {
  const open: number[][] = [];
  const closed: number[][] = [];
  const targets = new Set(next.values());
  const walk = (start: number): number[] => {
    const line = [start];
    for (let at = next.get(start); at !== undefined; at = next.get(at)) {
      next.delete(line[line.length - 1]!);
      if (at === start) break;
      line.push(at);
    }
    return line;
  };
  for (const start of [...next.keys()]) if (!targets.has(start)) open.push(walk(start));
  for (const start of [...next.keys()]) if (next.has(start)) closed.push(walk(start));
  return { open, closed };
}
