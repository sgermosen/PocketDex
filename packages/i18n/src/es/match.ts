/** Spanish texts for Cheer-Offs. */
import type { match as source } from '../en/match.ts';
import type { Translation } from '../types.ts';

export const match = {} as const satisfies Translation<typeof source>;
