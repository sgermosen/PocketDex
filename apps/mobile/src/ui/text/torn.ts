/** A new line between two letters, between a letter and the sign that belongs to it ("caminamos" and "?"), or beside a hyphen that has to stay with both of its halves (U+2060, see hyphens.ts). */
const TORN =
  /[\p{L}\p{N}]\n(?:[\p{L}\p{N}?!…,;:)»”]|\.(?:\s|$)|-\u2060)|[¿¡(«“]\n[\p{L}\p{N}]|-\n\u2060|-\u2060\n[\p{L}\p{N}]/u;
/** Is a word broken in the middle, because it is longer than its line? lines = as a phone tells them, with the spaces at their ends. Pure. */
export const isTorn = (lines: readonly string[]): boolean =>
  lines.some((line, i) => {
    const next = lines[i + 1];
    return next !== undefined && TORN.test(`${line.slice(-2)}\n${next.slice(0, 2)}`);
  });
/** So much smaller with each look. */
export const SMALLER = 0.93;

export interface Fit {
  /** As far as the letters may be enlarged. */
  most: number;
  /** Words with a hyphen may break at it. */
  apart: boolean;
}
/**
 * What to try next when a phone has torn a word: smaller letters, until nothing is left of what they have grown. A word with a hyphen that is too
 * long even then breaks there after all, and gets its size back. null = nothing is torn, or nothing helps.
 */
export function afterLook(
  { most, apart }: Fit,
  { grow, asked, hyphens }: { grow: number; asked: number; hyphens: boolean },
  lines: readonly string[],
): Fit | null {
  const now = Math.min(most, asked);
  const canBreak = hyphens && !apart;
  if ((now <= 1 && !canBreak) || !isTorn(lines)) return null;
  return now > 1 ? { most: Math.max(1, now * SMALLER), apart } : { most: grow, apart: true };
}
