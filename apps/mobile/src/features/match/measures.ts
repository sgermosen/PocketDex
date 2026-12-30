/** How big the toys are on this phone. The lower part keeps its height through the whole Cheer-Off, so that nothing jumps under a finger. */
import { SPACE } from '../../ui/index.ts';

export interface Measures {
  /** A low phone. */
  low: boolean;
  /** Diameter of the big toy in the middle, and of the ones beside it. */
  big: number;
  side: number;
  /** Height of the row of toys, with the words below the big one. */
  row: number;
}
/** Below this a phone needs its height for the friends. */
export const LOW = 700;
/** From here on it is a tablet: bigger hands lie on it, or several. */
const HIGH = 1_000;

export function measuresOf(height: number): Measures {
  const low = height < LOW;
  const high = height > HIGH;
  const big = low ? 92 : high ? 140 : 116;
  return { low, big, side: low ? 76 : high ? 108 : 88, row: big + (low ? 30 : 36) + SPACE.small };
}
