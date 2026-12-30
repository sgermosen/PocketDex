/** Whose finger draws which line. Pure and fit for the UI thread, all measures are points of the pane. */
import type { RibbonPoint } from '../fx/index.ts';

export const NOBODY = -1;

/** One line that waits for a finger, or follows one. */
export interface Hand {
  /** Id of the touch that draws it. */
  finger: number;
  open: boolean;
  /** Half a ribbon lies there already, and a finger near its end goes on. */
  waits: boolean;
  /** Place of its light. */
  at: RibbonPoint;
  /** The finger came down on the light: nobody takes this line away from it. */
  sure: boolean;
  /** Points of the ribbon that lay there before this finger came. */
  kept: number;
  /** Drawn since the finger came down, and since the last tick. */
  way: number;
  sinceTick: number;
}

export interface Measures {
  /** This near to a light a finger means it. */
  light: number;
  /** Anywhere else it takes a line as soon as it has moved so far, ... */
  begins: number;
  /** ... and only after so much when that would throw half a ribbon away. */
  piece: number;
}

/** Added to the distance of a line that nobody has pointed at, and once more when somebody rests there: such a line is the last choice. */
const UNSURE = 1e6;

export const wayOf = (path: readonly RibbonPoint[]): number => {
  'worklet';
  return path.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - path[i - 1]!.x, p.y - path[i - 1]!.y) : 0), 0);
};

/**
 * The line that a finger draws from now on. null = there is none for it, or it does not want to draw: a mere tap, or the thumb of the
 * hand that holds the phone. On a small one the glass reaches nearly to the edges.
 */
export function lineFor(
  hands: readonly Hand[],
  path: readonly RibbonPoint[],
  { light, begins, piece }: Measures,
): { line: number; sure: boolean } | null {
  'worklet';
  const from = path[0];
  const to = path[path.length - 1];
  if (!from || !to) return null;
  const moved = Math.hypot(to.x - from.x, to.y - from.y);
  let found: { line: number; sure: boolean } | null = null;
  let best = Number.POSITIVE_INFINITY;
  hands.forEach((hand, line) => {
    const free = hand.finger === NOBODY;
    // whoever only rests on a line gives way
    if (!hand.open || (!free && (hand.sure || hand.way >= piece))) return;
    const far = Math.hypot(from.x - hand.at.x, from.y - hand.at.y);
    const sure = far < light;
    if (!sure && moved < (hand.waits ? piece : begins)) return;
    const cost = far + (sure ? 0 : UNSURE) + (sure || free ? 0 : UNSURE);
    if (cost >= best) return;
    best = cost;
    found = { line, sure };
  });
  return found;
}
