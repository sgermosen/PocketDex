/** Where things lie on the screen of the garden. Points, counted from the upper left corner of the free middle. Pure. */

export const CHIP = 58;
/** From the middle of one small button to the next one. */
const PITCH = 64;
export const ROUND_BUTTON = 56;
/** With its moulded edge. */
const BUTTON_TALL = 61;
/** Distance to the edges of the screen, as everywhere. */
export const EDGE = 16;
const AIR = 8;

/** Screens lower than this have to be sparing. */
export const LOW_PHONE = 640;
/** On a low phone the round buttons need every point above them: there the small ones lie as deep on the grass as they can. */
const LOW = 340;

export interface Box {
  width: number;
  height: number;
}
export interface Point {
  x: number;
  y: number;
}

/**
 * Middle of the upper edge of the small button of each pot. `pots` = the lower edges of the pots in the 3D picture, null = there is
 * none, then the buttons stand side by side in the middle, like pots on a wall.
 */
export function chipsAt(count: number, room: Box, pots: readonly Point[] | null): Point[] {
  const lowest = Math.max(0, room.height - CHIP);
  const low = room.height < LOW;
  const half = CHIP / 2 + 4;
  return Array.from({ length: count }, (_, i) => {
    const pot = pots?.[i];
    const x = pot?.x ?? room.width / 2 + (i - (count - 1) / 2) * PITCH;
    return {
      x: Math.min(room.width - half, Math.max(half, x)),
      y: pot && !low ? Math.min(lowest, Math.max(0, pot.y + 2)) : lowest,
    };
  });
}

/** The round buttons at the edge of the thumb: how far they stand above the lower edge, in how many columns, and the gap between them. */
export function sideAt(buttons: number, room: Box, chips: readonly Point[], leftHanded: boolean) {
  const inner = leftHanded ? EDGE + ROUND_BUTTON : room.width - EDGE - ROUND_BUTTON;
  const meets = chips.some(({ x }) => (leftHanded ? x - CHIP / 2 < inner + 4 : x + CHIP / 2 > inner - 4));
  const bottom = meets ? room.height - Math.min(...chips.map(({ y }) => y)) + AIR / 2 : AIR;
  const spare = room.height - bottom - buttons * BUTTON_TALL;
  if (spare < 0) return { bottom, columns: 2, gap: 0 };
  return { bottom, columns: 1, gap: buttons > 1 ? Math.min(AIR, spare / (buttons - 1)) : 0 };
}

export interface Seat extends Point {
  /** Side of the sticker. */
  size: number;
  /** Degrees. Nobody sticks stickers on a wall quite straight. */
  turn: number;
}
/** Whoever lives here alone fills the meadow all the same. On a tablet everybody is larger. */
const biggest = (count: number, width: number): number =>
  (count === 1 ? 184 : count === 2 ? 140 : 116) * (width > 500 ? 1.4 : 1);
const GAP = 10;
/** How much of a row the next one covers: they stand behind each other, as for a family photo. */
const OVERLAP = 0.1;
const TURNS = [-5, 3, -2, 5, -4, 2, 4];

/** How many stand in each row. The row in the middle is the longest one, so nobody hides the face behind. */
function rowsOf(count: number, columns: number): number[] {
  const rows = Array.from({ length: Math.ceil(count / columns) }, () => columns);
  for (let free = rows.length * columns - count, i = 0; free > 0; free--, i++) rows[i % 2 ? rows.length - 1 : 0]! -= 1;
  return rows;
}

/** A family photo for phones without the 3D picture: everybody as large as the room allows. x, y = middle of the sticker. */
export function familyPhoto(count: number, { width, height }: Box): Seat[] {
  if (count < 1) return [];
  const sizeWith = (columns: number): number => {
    const rows = Math.ceil(count / columns);
    const wide = (width - GAP * (columns - 1)) / columns;
    return Math.min(biggest(count, width), wide, height / (rows - (rows - 1) * OVERLAP));
  };
  // threes look like a family, twos like a tower: a little size is given for it
  const ways = [3, 2, 4, 1].filter((columns) => columns <= count);
  const best = Math.max(...ways.map(sizeWith));
  const columns = ways.find((one) => sizeWith(one) > best * 0.75)!;
  const size = Math.max(0, sizeWith(columns));
  const rows = rowsOf(count, columns);
  const step = size * (1 - OVERLAP);
  const top = (height - (size + (rows.length - 1) * step)) / 2 + size / 2;
  return rows
    .flatMap((many, row) =>
      Array.from({ length: many }, (_, place) => ({
        x: width / 2 + (place - (many - 1) / 2) * (size + GAP),
        y: top + row * step,
      })),
    )
    .map((seat, i) => ({ ...seat, size, turn: count === 1 ? 0 : TURNS[i % TURNS.length]! }));
}
