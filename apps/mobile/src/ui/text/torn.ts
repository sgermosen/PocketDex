/** Is a word broken in the middle, because it is longer than its line? lines = as a phone tells them, with the spaces at their ends. Pure. */
export function isTorn(lines: readonly string[]): boolean {
  return lines.some((line, i) => {
    const next = lines[i + 1];
    return next !== undefined && /[\p{L}\p{N}]$/u.test(line) && /^[\p{L}\p{N}]/u.test(next);
  });
}
/** So much smaller with each look. */
export const SMALLER = 0.93;
