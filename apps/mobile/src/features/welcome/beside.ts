/** Where the words of somebody who talks at the upper edge find room: beside the face, or below it with the whole width. */
import { READING_WIDTH, SPACE, TOUCH } from '../../ui/theme/tokens.ts';
import { TYPE } from '../../ui/theme/type.ts';

export const FACE = 56;
/** The way back and its distance. */
const BACK = TOUCH + SPACE.small;
/** Both sides of the bubble, or its upper and its lower one. */
const SEAMS = (SPACE.normal + 2.5) * 2;
/** Points of a letter of the usual size, as an average with some reserve. */
const LETTER = 9.2;
/** Share of the height of the screen. The rest belongs to what they talk about. */
const MOST = 0.25;

export interface Around {
  /** Of the whole screen. */
  width: number;
  height: number;
  fontScale: number;
  /** The way back stands in the same row. */
  back: boolean;
}

/** false = beside the face the words would be torn apart, or stand below each other like a list. */
export function fitsBeside(text: string, { width, height, fontScale, back }: Around): boolean {
  const room = Math.min(width, READING_WIDTH) - SPACE.normal * 2 - (back ? BACK : 0) - FACE - SPACE.large - SEAMS;
  const across = room / (LETTER * fontScale);
  const words = text.split(/\s+/).map((word) => word.length);
  let lines = 1;
  let used = -1;
  for (const word of words) {
    if (used + 1 + word > across && used >= 0) {
      lines++;
      used = -1;
    }
    used += 1 + word;
  }
  return Math.max(...words) <= across && lines * TYPE.strong.lineHeight * fontScale + SEAMS <= height * MOST;
}
