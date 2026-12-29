/** A cord from one edge of the screen to the other, on which something hangs. */
import type { Spot } from './room.ts';

export interface Line {
  /** Height at both edges. */
  y: number;
  /** In the middle it hangs so much lower. */
  sag: number;
}

/** A point on the line. */
export const onLine = ({ y, sag }: Line, x: number, width: number): Spot => ({
  x,
  y: y + sag * (1 - ((x - width / 2) / (width / 2)) ** 2),
});
