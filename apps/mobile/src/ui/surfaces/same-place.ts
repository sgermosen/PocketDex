/**
 * Somebody opens or closes a phone that folds, in the middle of a list. The same page is higher or lower then, and a list that fits for a
 * moment jumps to its beginning. So its place is remembered as a share of the way, and only a finger changes it. Pure.
 */
export interface Sizes {
  /** Of the window in which the list scrolls. */
  wide: number;
  /** Width of what lies in it, which may stick out a little. Sometimes it tells of a fold before the window does. */
  inner: number;
  /** Of the window in which the list scrolls. */
  room: number;
  length: number;
}
export interface SamePlace {
  /** It has moved, or it was measured again. Answers where it has to go, or null = it is right where it is. */
  look(at: number, sizes: Sizes, now: number): number | null;
  /** Somebody has a hand on this page, so the place from before the fold is over. */
  forget(): void;
}

const NEAR = 2;
/** So long after a fold nobody scrolls: whatever moves the list then is the phone or the browser that pushes it into its new size. */
const HANDS_BUSY_MS = 500;
const sameShape = (a: Sizes, b: Sizes): boolean =>
  Math.abs(a.wide - b.wide) < NEAR && Math.abs(a.inner - b.inner) < NEAR;
/** One says whole points and the other one fractions of them. */
const alike = (a: Sizes, b: Sizes): boolean =>
  sameShape(a, b) && Math.abs(a.room - b.room) < NEAR && Math.abs(a.length - b.length) < NEAR;

export function createSamePlace(): SamePlace {
  let share = 0;
  let known: Sizes | null = null;
  /** Its way since the phone has changed its shape: nobody has touched it yet. */
  let folded = false;
  let changedAt = 0;
  return {
    look(at, sizes, now) {
      const before = known;
      known = { ...sizes };
      const way = Math.max(0, sizes.length - sizes.room);
      const same = before !== null && alike(before, sizes);
      const turned = before !== null && !sameShape(before, sizes);
      if (turned) folded = true;
      // Long after the fold a card has opened, or a present is gone from the list: that is no reason to pull it anywhere.
      // Another height of the window is part of the folding: an open phone that is bent keeps its width.
      else if (before && !same && Math.abs(before.room - sizes.room) < NEAR && now - changedAt >= HANDS_BUSY_MS)
        folded = false;
      if (folded) {
        const there = share * way;
        if (!same) {
          changedAt = now;
          // also when it seems to be there already: the last way was perhaps too long for the list of that moment
          return there;
        }
        if (Math.abs(at - there) <= NEAR) return null;
        if (now - changedAt < HANDS_BUSY_MS) return there;
        // nothing has changed its size for a while, so it was a finger
        folded = false;
      }
      share = way > 0 ? Math.min(1, Math.max(0, at / way)) : 0;
      return null;
    },
    forget() {
      folded = false;
    },
  };
}
