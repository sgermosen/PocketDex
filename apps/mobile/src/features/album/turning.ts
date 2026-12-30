import type { Course } from '../../ui/index.ts';

/**
 * Which page lies on top and which one is coming. Pure: fingers and animations live on another thread than this, and on a slow phone their
 * messages wait in a queue. So each of them only says what has happened, in the order in which it happened, and is never too late.
 */
export interface Now {
  /** The page on top. */
  at: number;
  /** The page that is coming. */
  next: number | null;
  /** hand = a finger holds the page and may change its mind; over = it goes over by itself; arrow = the same, from the beginning. */
  by: 'hand' | 'over' | 'arrow';
}

/** The page that somebody will see in a moment. */
export const goalOf = ({ at, next, by }: Now): number => (next === null || by === 'hand' ? at : next);

const flat = (at: number): Now => ({ at, next: null, by: 'arrow' });

/** A finger pulls. Whoever leafs quickly does not wait for the last page: it lies down as soon as the next one is pulled. */
export function lift(now: Now, step: number, count: number): Now {
  const at = goalOf(now);
  const next = at + step;
  if (next >= 0 && next < count) return { at, next, by: 'hand' };
  // the finger has stopped whatever was still moving
  return now.next === null ? now : flat(at);
}
/** The finger has let go, and the page goes over. */
export const goOver = (now: Now): Now => (now.next !== null && now.by === 'hand' ? { ...now, by: 'over' } : now);
/** The finger has let go too early, and the page lies down where it was. */
export const fallBack = (now: Now): Now => (now.next !== null && now.by === 'hand' ? flat(now.at) : now);
/** The page has gone over. */
export const land = (now: Now): Now => (now.next !== null && now.by !== 'hand' ? flat(now.next) : now);

/** So many points in one direction, and a finger pulls a page. Less is a tap, or a hand that trembles. */
export const START = 14;

/** A finger on the glass, in points from the left edge of the book. */
export interface Finger {
  id: number;
  /** Where it has begun. */
  from: number;
  at: number;
}
/** Which page it wants: 1 = the next one, -1 = the one before, 0 = nobody can say yet. */
export function stepOf({ from, at }: Finger): 1 | -1 | 0 {
  'worklet';
  return at - from <= -START ? 1 : at - from >= START ? -1 : 0;
}
/** The one that has come farthest. A thumb that only holds the phone lies still. */
export function leader(fingers: readonly Finger[]): Finger | undefined {
  'worklet';
  const far = ({ from, at }: Finger): number => Math.abs(at - from);
  return fingers.reduce<Finger | undefined>((most, one) => (most && far(most) >= far(one) ? most : one), undefined);
}
/** How many points it has pulled its page. Negative: it has come back beyond the place where the page lay flat. */
export function pulledBy({ from, at }: Finger, step: 1 | -1): number {
  'worklet';
  return (from - at) * step - START;
}

/** So far, or quickly, and the page goes over by itself. Otherwise it falls back. */
const OVER = 0.35;
const QUICK = 600;
/**
 * The finger lets go. Its course is counted along the way of the page: 1 = on, -1 = back again. The speed says how quick it was, but never which
 * way (ui/course.ts): so a child lost pages that it had pulled across half the book.
 */
export function goesOver({ way }: Course, speed: number, amount: number): boolean {
  'worklet';
  return Math.abs(speed) >= QUICK ? way === 1 : amount >= OVER;
}
