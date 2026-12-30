/**
 * Places that a whole neighbourhood knows. Together with the names of the streets they tell a grown-up which of all these streets is the own one.
 * Pure: which of them are drawn, and what they look like.
 */
import type { AtlasPack, SpotKind, Vec2 } from '@game/core';

export interface MarkLook {
  colour: string;
  /** White lines on it, around 0, 0. */
  sign: string;
}
/** The one that helps most comes first: there is one library, and there are ten fountains. */
export const MARKS = {
  library: {
    colour: '#5468b4',
    sign: 'M0 -3.2C-1.8 -4.6 -4 -4.8 -5.6 -4.2V3.8C-4 3.2 -1.8 3.4 0 4.8C1.8 3.4 4 3.2 5.6 3.8V-4.2C4 -4.8 1.8 -4.6 0 -3.2ZM0 -3.2V4.6',
  },
  museum: {
    colour: '#96689f',
    sign: 'M-5.4 -2.2L0 -5.2L5.4 -2.2ZM-3.6 -0.6V3.2M0 -0.6V3.2M3.6 -0.6V3.2M-5.2 5H5.2',
  },
  playground: { colour: '#dd7a2b', sign: 'M-5.4 5L-2.6 -4.8H2.6L5.4 5M-1.7 -4.8V1.6H1.7V-4.8' },
  fountain: { colour: '#3d95c4', sign: 'M-5 5H5M0 5V-1.4C0 -5.2 -4.8 -5.2 -4.8 -0.8M0 -1.4C0 -5.2 4.8 -5.2 4.8 -0.8' },
} as const satisfies Partial<Record<SpotKind, MarkLook>>;
export type MarkKind = keyof typeof MARKS;

/** Points. */
export const MARK_R = 8.5;
/** From middle to middle. A few of them help, a hundred are only a pattern. */
export const APART = 64;
/** From so many points per metre on. In a neighbourhood a playground helps, in half a town only the large houses do. */
const FROM: Record<MarkKind, number> = { library: 0, museum: 0, playground: 0.1, fountain: 0.2 };

export interface Mark extends Vec2 {
  k: MarkKind;
}
const ORDER = Object.keys(MARKS) as MarkKind[];
const isMark = (spot: AtlasPack['spots'][number]): spot is Mark => spot.k in MARKS;
export const marksOf = (spots: AtlasPack['spots']): Mark[] => spots.filter(isMark);

/** Those that find room on a map of this scale, with their places in points. */
export function withRoom(marks: readonly Mark[], scale: number): Mark[] {
  const shown: Mark[] = [];
  for (const kind of ORDER.filter((one) => scale >= FROM[one]))
    for (const mark of marks)
      if (mark.k === kind && shown.every(({ x, y }) => Math.hypot(x - mark.x, y - mark.y) >= APART)) shown.push(mark);
  return shown;
}
