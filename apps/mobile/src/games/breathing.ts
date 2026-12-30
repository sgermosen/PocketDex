/** Where the paper lantern, its word and the pad for the hand are. No React: a test looks at every room. */
import type { Room, Spot } from './room.ts';

export interface Breathing {
  /** Middle of the pad. */
  pad: Spot;
  padSize: number;
  /** The string of lights over the pad. */
  lights: { radius: number; size: number };
  /** Radius of the paper after breathing out and after breathing in. */
  small: number;
  large: number;
  /** The word hangs at the lower edge of the lantern: its height, and how much of it hangs out below. */
  tag: number;
  out: number;
}

const PAD = 124;
const TAG = 42;
/** The word on the tag. A phone makes a line that is higher than its tag so small that nobody can read it, so it only grows so far with large letters. */
export const WORD = { letters: 17, line: 23, grows: 1.5, edge: 2.5 };
const AIR = 4;
const EDGE = 14;
/** A friend fits into it when it is large, also on the smallest phone. */
const LEAST = { small: 84, large: 104 };

export function breathing({ width, height, hands, middle, scale }: Room): Breathing {
  const more = Math.max(1, scale);
  const padSize = Math.round(PAD * scale);
  const pad = { x: middle.x, y: hands.bottom - padSize / 2 };
  const lights = { radius: padSize / 2 + 22 * more, size: 18 * more };
  const large = Math.min(width / 2 - EDGE, Math.max(LEAST.large, height * 0.2));
  const tag = TAG * more;
  // where there is little room the word lies on the paper, and the lights stay free
  const free = pad.y - lights.radius - lights.size / 2 - AIR - middle.y - large;
  return {
    pad,
    padSize,
    lights,
    small: Math.max(LEAST.small, height * 0.14),
    large,
    tag,
    out: Math.min(tag / 2, free),
  };
}
