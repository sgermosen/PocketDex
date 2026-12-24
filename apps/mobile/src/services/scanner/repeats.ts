/** Away for this long, a code counts as shown again. */
const FORGET_AFTER_MS = 3000;

/** The camera sees the same code many times in a second. This reports it once. */
export function onceUntilGone(report: (text: string) => void, now: () => number = Date.now): (text: string) => void {
  let last: string | null = null;
  let seenAt = 0;
  return (text) => {
    const again = text === last && now() - seenAt < FORGET_AFTER_MS;
    last = text;
    seenAt = now();
    if (!again) report(text);
  };
}
