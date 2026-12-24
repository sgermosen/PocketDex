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
