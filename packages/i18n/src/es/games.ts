/** Spanish texts for the eight soothing games. */
import type { games as source } from '../en/games.ts';
import type { Translation } from '../types.ts';

export const games = {} as const satisfies Translation<typeof source>;
