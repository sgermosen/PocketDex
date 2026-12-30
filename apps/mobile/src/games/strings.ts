/** Where the lanterns hang. No React: a test looks at every number of lanterns in every room. */

import type { Line } from './hanging.ts';
import { onLine } from './hanging.ts';
import type { Room, Spot } from './room.ts';

export interface Strings {
  /** Lanterns are as high as they are wide. */
  size: number;
  /** One line from edge to edge for every row. */
  lines: readonly Line[];
  /** Where each lantern is tied to its line. */
  hooks: readonly Spot[];
  /** Middle of the button that shows everything again, and its width. */
  again: Spot;
  button: number;
}

const BUTTON = 56;
/** The moulded edge of the button, and the air above it. */
const AIR = 14;
const EDGE = 8;
/** No lantern gets smaller than this, so that a thumb finds it. */
const LEAST = 72;
const MOST = 104;
/** A second line is hung up when all lanterns get so much larger with it. */
const WORTH = 1.25;
/** On a tablet nobody wants to reach from one edge to the other. */
const REACH = 760;

/** One line, or two. In the second line the button takes the place under the thumb. */
export function hang(count: number, { width, hands, scale }: Room, leftHanded: boolean): Strings {
  const reach = Math.min(width, REACH) - EDGE * 2;
  const left = (width - reach) / 2;
  const tall = hands.bottom - hands.top;
  const sag = 12 * scale;
  const button = Math.round(BUTTON * Math.max(1, scale));
  const first = Math.ceil(count / 2);
  const sizeOf = (rows: readonly number[], high: number): number =>
    Math.floor(Math.min(MOST * scale, high - sag, ...rows.map((slots) => reach / slots)));

  const one = { rows: [count], size: sizeOf([count], tall - button - AIR) };
  const two = { rows: [first, count - first + 1], size: sizeOf([first, count - first + 1], tall / 2) };
  const single = one.size >= LEAST && two.size < one.size * WORTH;
  const { rows, size } = single ? one : two;
  // what is left over is air above, between and below
  const spare = tall - (single ? button + AIR + size + sag : (size + sag) * 2);
  const lines = rows.map((_, row) => ({ y: Math.round(hands.top + spare / 3 + row * (tall / 2)), sag }));

  const spot = (row: number, slot: number): Spot =>
    onLine(lines[row]!, left + (reach / rows[row]!) * (slot + 0.5), width);
  if (single)
    return {
      size,
      lines,
      hooks: Array.from({ length: count }, (_, i) => spot(0, i)),
      again: { x: width / 2, y: hands.bottom - AIR / 2 - button / 2 },
      button,
    };
  const thumb = leftHanded ? 0 : count - first;
  const hooks = Array.from({ length: count }, (_, i) => {
    if (i < first) return spot(0, i);
    const slot = i - first;
    return spot(1, slot < thumb ? slot : slot + 1);
  });
  return { size, lines, hooks, again: { x: spot(1, thumb).x, y: spot(1, thumb).y + size * 0.54 }, button };
}
