/** Spanish texts for the living room: greeting, today, buttons to every place. */
import type { home as source } from '../en/home.ts';
import type { Translation } from '../types.ts';

export const home = {} as const satisfies Translation<typeof source>;
