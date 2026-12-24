import type { StoreVerdict } from '../adapters.ts';

export type Refused = Extract<StoreVerdict, { ok: false }>;

/** The receipt is not good enough, and asking again will not change that. */
export const refuse = (reason: string): Refused => ({ ok: false, reason });
/** Nothing is wrong with the receipt; ask again later. */
export const later = (reason: string): Refused => ({ ok: false, reason, retry: true });

/** Order ids are UUIDs. Stores may change upper and lower case. */
export const sameId = (a: string | undefined | null, b: string): boolean =>
  typeof a === 'string' && a.length > 0 && a.toLowerCase() === b.toLowerCase();
