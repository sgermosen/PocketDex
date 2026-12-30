/** From the seam of the paper to the first plate, which stands exactly below the words. */
export const EDGE = 7;
/** This much of the next plate has to be seen: whoever cannot read sees that there is more, and pushes. */
const PEEK = 0.45;

export interface PlateRange {
  least: number;
  most: number;
}

/**
 * How wide the plates of a shelf are. All of them side by side if there is room for that. Otherwise as many as fit, and a good part of the
 * next one: three whole plates that end exactly at the edge look like all there is.
 */
export function plateWidth(room: number, count: number, gap: number, { least, most }: PlateRange): number {
  const all = Math.floor((room - 2 * EDGE - (count - 1) * gap) / count);
  if (count > 0 && all >= least) return Math.min(most, all);
  const whole = Math.max(1, Math.floor((room - EDGE - PEEK * least) / (least + gap)));
  return Math.max(least, Math.min(most, Math.floor((room - EDGE - whole * gap) / (whole + PEEK))));
}
