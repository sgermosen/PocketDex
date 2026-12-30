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

/** So far, or quickly, and the page goes over by itself. Otherwise it falls back. */
const OVER = 0.35;
const QUICK = 600;
/** Only whoever comes back this far has turned round: a finger rolls a little when it leaves the glass. */
const ROUND = 14;

/** Which way a finger is going, counted along the way of its page: 1 = on, -1 = back again. `edge` is the farthest it has come on that way. */
export interface Course {
  way: 1 | -1;
  edge: number;
}
/** The finger has moved, and is `pulled` points away from where it began. */
export function follow({ way, edge }: Course, pulled: number): Course {
  'worklet';
  if ((edge - pulled) * way >= ROUND) return { way: way === 1 ? -1 : 1, edge: pulled };
  return { way, edge: way === 1 ? Math.max(edge, pulled) : Math.min(edge, pulled) };
}
/**
 * The finger lets go. The speed says how quick it was, but never which way: phones lay a parabola through its last points, and for a finger that
 * runs and slows down before it leaves the glass, that parabola already comes back. So a child lost pages that it had pulled across half the book.
 */
export function goesOver({ way }: Course, speed: number, amount: number): boolean {
  'worklet';
  return Math.abs(speed) >= QUICK ? way === 1 : amount >= OVER;
}
