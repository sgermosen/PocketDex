/** A new line between two letters, or beside a hyphen that has to stay with both of its halves (U+2060, see hyphens.ts). */
const TORN = /[\p{L}\p{N}]\n(?:[\p{L}\p{N}]|-\u2060)|-\n\u2060|-\u2060\n[\p{L}\p{N}]/u;
/** Is a word broken in the middle, because it is longer than its line? lines = as a phone tells them, with the spaces at their ends. Pure. */
export const isTorn = (lines: readonly string[]): boolean =>
  lines.some((line, i) => {
    const next = lines[i + 1];
    return next !== undefined && TORN.test(`${line.slice(-2)}\n${next.slice(0, 2)}`);
  });
/** So much smaller with each look. */
export const SMALLER = 0.93;
