/**
 * When something goes wrong nothing is sent anywhere. The phone keeps a short note with a code, and a grown-up can read
 * the code out to the support team. Numbers are removed: they could be a place or a name of somebody.
 */
import type { LocalStorage } from '../contracts/services.ts';

export interface Stumble {
  code: string;
  /** Name of the screen. */
  where: string;
  what: string;
  version: string;
  at: number;
}
export const STUMBLES = 'stumbles';
const KEEP = 10;
/** No vowels: a code never spells a word. */
const LETTERS = 'BCDFGHJKMNPQRSTVWXYZ23456789';

const textOf = (error: unknown): string => (error instanceof Error ? `${error.name}: ${error.message}` : String(error));
/** The same mistake always gets the same code, whatever numbers or names it mentions. */
export const withoutDetails = (text: string): string =>
  text
    .replace(/(["'`])(?:(?!\1).)*\1/g, '"…"')
    .replace(/-?\d+(?:[.,]\d+)?/g, '#')
    .slice(0, 200);

export function codeOf(error: unknown): string {
  let hash = 0x811c9dc5;
  for (const char of withoutDetails(textOf(error))) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193) >>> 0;
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += LETTERS[hash % LETTERS.length];
    hash = Math.floor(hash / LETTERS.length);
  }
  return code;
}

/**
 * Keeps the last ten. Never throws: this runs when something is already broken. The line for the console of the phone is what the first start of a
 * finished app looks for (.github/scripts): a page that says "I tripped" kindly would look like a good start.
 */
export async function remember(
  local: Pick<LocalStorage, 'get' | 'set'>,
  error: unknown,
  note: { where: string; version: string; at: number },
): Promise<void> {
  const stumble: Stumble = { code: codeOf(error), what: withoutDetails(textOf(error)), ...note };
  console.error(`Stumble ${stumble.code} in ${stumble.where}: ${stumble.what}`);
  try {
    const known = (await local.get<Stumble[]>(STUMBLES)) ?? [];
    await local.set(STUMBLES, [stumble, ...(Array.isArray(known) ? known : [])].slice(0, KEEP));
  } catch {
    // the note is lost, the page with the code is shown all the same
  }
}
