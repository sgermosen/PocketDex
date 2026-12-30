/**
 * Texts that no database can keep: with a NUL, or with one half of a sign that has two. No honest app sends one. Refused at
 * the door it is no mistake of ours in the log, and a phone finds out which of its commands it has to leave out.
 */
import { refuse } from './errors.ts';

const BROKEN = /[\0\p{Surrogate}]/u;

function isBroken(value: unknown): boolean {
  if (typeof value === 'string') return BROKEN.test(value);
  if (value === null || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.some(isBroken);
  return Object.entries(value).some(([key, inner]) => BROKEN.test(key) || isBroken(inner));
}

/** After refusePlaces(), which has an end for everything that is nested. */
export function refuseBrokenTexts(...sent: unknown[]): void {
  if (isBroken(sent)) throw refuse('invalid', 'This has a text with characters that cannot be kept');
}
