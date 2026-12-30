/**
 * Somebody opens or closes a phone that folds, in the middle of a list. The same page is higher or lower then, and a list that fits for a
 * moment jumps to its beginning. So its place is remembered as a share of the way, and only a finger changes it. Pure.
 */
export interface Sizes {
  /** Of the window of the phone. */
  wide: number;
  /** Of the window in which the list scrolls. */
  room: number;
  length: number;
}
export interface SamePlace {
  /** It has moved, or it was measured again. Answers where it has to go, or null = it is right where it is. */
  look(at: number, sizes: Sizes): number | null;
}

const NEAR = 2;
/** One says whole points and the other one fractions of them. */
const alike = (a: Sizes, b: Sizes): boolean =>
  a.wide === b.wide && Math.abs(a.room - b.room) < NEAR && Math.abs(a.length - b.length) < NEAR;

export function createSamePlace(): SamePlace {
  let share = 0;
  let known: Sizes | null = null;
  /** Its way since the phone has changed its shape: nobody has touched it yet. */
  let folded = false;
  return {
    look(at, sizes) {
      const before = known;
      known = sizes;
      const way = Math.max(0, sizes.length - sizes.room);
      const same = before !== null && alike(before, sizes);
      if (before && before.wide !== sizes.wide) folded = true;
      if (folded) {
        const there = share * way;
        if (Math.abs(at - there) <= NEAR) return null;
        if (!same) return there;
        // nothing has changed its size, so it was a finger
        folded = false;
      }
      share = way > 0 ? Math.min(1, Math.max(0, at / way)) : 0;
      return null;
    },
  };
}
