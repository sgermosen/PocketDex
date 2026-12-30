/** Slow enough to follow with a finger, fast enough for readers. */
const LETTERS_IN_A_SECOND = 44;
/** A few words. If more of them came together, nobody would see them come. */
const MOST_AT_ONCE = 18;
/** How many more letters are told after so many milliseconds. A slow phone draws few pictures, so more letters come with each of them. */
export const lettersIn = (ms: number): number => Math.min(MOST_AT_ONCE, Math.max(1, (ms / 1000) * LETTERS_IN_A_SECOND));

/** Where a text that is being told may stop for a moment: after whole words only, so that nothing jumps. */
export function revealed(text: string, letters: number): number {
  if (letters >= text.length) return text.length;
  const end = text.indexOf(' ', letters);
  return end < 0 ? text.length : end;
}
