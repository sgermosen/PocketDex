/** Calls one picture after the change: the first one may have been asked for before it. What it answers with calls the whole thing off. */
export function onceSeen(then: () => void): () => void {
  let next = requestAnimationFrame(() => {
    next = requestAnimationFrame(() => then());
  });
  return () => cancelAnimationFrame(next);
}

/**
 * A rest after something large that costs something, so that a small hand that drums does it only once. It lasts from the moment in which the
 * change was seen and not from the touch: a slow phone may be busy for longer than the whole rest, and hands over all the touches of the
 * meantime only then.
 */
export function createRest(ms: number, now: () => number, seen: (then: () => void) => unknown = onceSeen) {
  let until = 0;
  return {
    begin(): void {
      until = Number.POSITIVE_INFINITY;
      seen(() => {
        until = now() + ms;
      });
    },
    lasts: (): boolean => now() < until,
  };
}
