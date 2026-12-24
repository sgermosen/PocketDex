/** Spanish texts for the backpack and what things do. */
import type { bag as source } from '../en/bag.ts';
import type { Translation } from '../types.ts';

export const bag = {} as const satisfies Translation<typeof source>;
