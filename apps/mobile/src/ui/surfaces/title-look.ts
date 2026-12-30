import type { TypeName } from '../theme/type.ts';

/** Letters that fit beside the way back on a small phone, in the large type. */
const SHORT = 13;
/** From here on every bit of room is needed for letters. */
const VERY_LONG = 22;

export interface TitleLook {
  kind: TypeName;
  lines: number;
  /** There is room for a picture beside the words. */
  icon: boolean;
}
/**
 * "Garden" is one big word. "La hora del cuento en diez segundos" is a sentence: it gets smaller type and more lines
 * instead of being cut. A single long name such as "Drippopotamus" stays in one line and shrinks a little.
 */
export function titleLook(title: string): TitleLook {
  const long = title.length > SHORT && /\s/.test(title.trim());
  return long ? { kind: 'heading', lines: 3, icon: title.length < VERY_LONG } : { kind: 'title', lines: 1, icon: true };
}

/** A round button, the ends of the ribbon and a picture take so much of the width of the screen. */
const BESIDE = 198;
/** The mean width of a letter of the heading. */
const LETTER = 10.6;
/** What has to stay in one line of a sentence finds no room beside a picture. larger = how much larger than usual the letters are. */
export function isTooLong(title: string, width: number, larger: number): boolean {
  const longest = Math.max(...title.split(' ').map((piece) => piece.length));
  return longest * larger * LETTER > width - BESIDE;
}
