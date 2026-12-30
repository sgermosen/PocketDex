/** Away for this long, a code counts as shown again. */
const FORGET_AFTER_MS = 3000;

export interface Repeats {
  see(text: string): void;
  /** Somebody looks again after a pause. The last code was not gone in between: otherwise "Not now" would bring back the same question at once. */
  goOn(): void;
}
/** The camera sees the same code many times in a second. This reports it once. */
export function onceUntilGone(report: (text: string) => void, now: () => number = Date.now): Repeats {
  let last: string | null = null;
  let seenAt = 0;
  return {
    see(text) {
      const again = text === last && now() - seenAt < FORGET_AFTER_MS;
      last = text;
      seenAt = now();
      if (!again) report(text);
    },
    goOn() {
      seenAt = now();
    },
  };
}
