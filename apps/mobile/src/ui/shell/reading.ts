const LOOK_MS = 250;
/** A phone that is busy stands still for seconds now and then, and nobody sees anything new meanwhile: a long pause counts only this much. */
const MOST_MS = 500;

/**
 * Calls `then` as soon as somebody had `ms` to read, of which `before` lie behind them. The result stops it and says how much has been read.
 */
export function readFor(ms: number, before: number, then: () => void): () => number {
  let read = before;
  let last = performance.now();
  const timer = setInterval(() => {
    const now = performance.now();
    read += Math.min(now - last, MOST_MS);
    last = now;
    if (read < ms) return;
    clearInterval(timer);
    then();
  }, LOOK_MS);
  return () => {
    clearInterval(timer);
    return read;
  };
}
