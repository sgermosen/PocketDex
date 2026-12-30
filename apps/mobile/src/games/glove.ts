/** How large the glove is that shows what to do, and where its finger points. No React: a test looks at every room. */
import type { Room, Spot } from './room.ts';
import { clamp } from './room.ts';

/** So much of the glove hangs below the tip of its finger. */
export const HAND = 0.9;

/** It is smaller where it points at one of several things. */
export const gloveSize = (small: boolean, { scale }: Room): number =>
  Math.round((small ? 80 : 92) * clamp(scale, 0.87, 1.5));

/** At the lower edge the finger points a little higher, so that the whole hand is seen, but still at the same thing. */
export const pointAt = ({ x, y }: Spot, glove: number, { hands }: Room): Spot => ({
  x,
  y: clamp(hands.bottom - glove * HAND, y - glove / 4, y),
});
