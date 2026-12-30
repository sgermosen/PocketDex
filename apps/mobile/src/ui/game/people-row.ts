/** How the faces of <PeoplePicker> lie on the page. */

export const GAP = 8;
/** Wider than this, and the people on a tablet would lose sight of each other. */
export const WIDEST = 480;

const FACE = { three: 96, two: 116 } as const;
/** The longest word in any player's name, written as a label. A name may take two lines, but no word is torn apart. */
const LONGEST_WORD = 88;

/** Three in a row. Two, with bigger faces, for big letters. letters = how much larger than usual they are. */
export function rowIn(width: number, letters: number): { across: 2 | 3; size: number } {
  const place = (across: number): number => Math.floor((width - (across - 1) * GAP) / across);
  return place(3) < LONGEST_WORD * letters
    ? { across: 2, size: Math.min(FACE.two, place(2)) }
    : { across: 3, size: Math.min(FACE.three, place(3)) };
}
