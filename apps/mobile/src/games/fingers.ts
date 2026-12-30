/** Whose finger plays when there are several on the glass. No React: a test plays with many hands. */
import type { Spot } from './room.ts';

/** As the phone tells it. */
export interface Finger extends Spot {
  id: number;
}
/** What the hand plays with: the middle of it, and its width. */
export interface Aim {
  at: Spot;
  size: number;
}

/** So far from the middle a finger still lies on the toy, times its width. */
const ON = 0.75;

/**
 * A new finger has come down. Does it take over from the one that plays? Where things are touched it always does, so two thumbs can tap
 * in turn. Where something is held or moved it has to be nearer to it: a thumb that only holds the phone and brushes the edge of the
 * glass takes nothing out of the hand.
 */
export function takesOver(plays: Finger | null, comes: Finger, all: readonly Finger[], aim: Aim | null): boolean {
  'worklet';
  const gone = !plays || plays.id === comes.id || !all.some(({ id }) => id === plays.id);
  if (gone || !aim) return true;
  const { x, y } = aim.at;
  return Math.hypot(comes.x - x, comes.y - y) < Math.hypot(plays.x - x, plays.y - y);
}

/** Which of several things lies under a finger: the nearest one, -1 = none is near enough. */
export function under(finger: Spot, things: readonly Spot[], reach: number): number {
  'worklet';
  let found = -1;
  let least = reach;
  for (let i = 0; i < things.length; i++) {
    const far = Math.hypot(finger.x - things[i]!.x, finger.y - things[i]!.y);
    if (far > least) continue;
    least = far;
    found = i;
  }
  return found;
}

/** The finger that plays has gone. Another one on the same toy goes on, because a whole hand never lifts all its fingers at once. */
export function goesOn(others: readonly Finger[], aim: Aim | null): Finger | null {
  'worklet';
  if (!aim) return null;
  let next: Finger | null = null;
  let least = aim.size * ON;
  for (const finger of others) {
    const far = Math.hypot(finger.x - aim.at.x, finger.y - aim.at.y);
    if (far > least) continue;
    least = far;
    next = finger;
  }
  return next;
}
