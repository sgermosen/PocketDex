/** Where the lanterns hang. No React: a test looks at every number of lanterns on every phone. */
import type { Room, Spot } from './room.ts';

export interface Strings {
  /** Lanterns are as high as they are wide. */
  size: number;
  /** One line from edge to edge for every row. In the middle it hangs lower by `sag`. */
  lines: ReadonlyArray<{ y: number; sag: number }>;
  /** Where each lantern is tied to its line. */
  hooks: readonly Spot[];
  /** Middle of the button that shows everything again. */
  again: Spot;
}

/** The round button with its edge, and the air around it. */
const BUTTON = 61;
const AIR = 8;
const EDGE = 8;
/** No lantern gets smaller than this, so that a thumb finds it. */
const LEAST = 72;
const MOST = 104;
/** On a tablet nobody wants to reach from one edge to the other. */
const REACH = 640;

/** One line, or two when a lantern would get too small. In the second line the button takes the place under the thumb. */
export function hang(count: number, { width, hands, scale }: Room, leftHanded: boolean): Strings {
  const reach = Math.min(width, REACH) - EDGE * 2;
  const left = (width - reach) / 2;
  const single = count <= Math.floor(reach / LEAST);
  const first = single ? count : Math.ceil(count / 2);
  const rows = single ? [first] : [first, count - first + 1];
  const tall = hands.bottom - hands.top;
  const sag = 12 * scale;
  const high = single ? tall - BUTTON - AIR : tall / 2;
  const size = Math.floor(Math.min(MOST * Math.max(1, scale), high - sag, ...rows.map((slots) => reach / slots)));
  // what is left over is air above, between and below
  const spare = tall - (single ? BUTTON + AIR + size + sag : (size + sag) * 2);
  const lines = rows.map((_, row) => ({ y: Math.round(hands.top + spare / 3 + row * (tall / 2)), sag }));

  const spot = (row: number, slot: number): Spot => {
    const x = left + (reach / rows[row]!) * (slot + 0.5);
    const { y } = lines[row]!;
    return { x, y: y + sag * (1 - ((x - width / 2) / (width / 2)) ** 2) };
  };
  const thumb = leftHanded ? 0 : count - first;
  const hooks = Array.from({ length: count }, (_, i) => {
    if (i < first) return spot(0, i);
    const slot = i - first;
    return spot(1, slot < thumb ? slot : slot + 1);
  });
  const again = single
    ? { x: width / 2, y: hands.bottom - BUTTON / 2 }
    : { x: spot(1, thumb).x, y: spot(1, thumb).y + size * 0.54 };
  return { size, lines, hooks, again };
}
