/** Spanish texts for gifts. */
import type { gifts as source } from '../en/gifts.ts';
import type { Translation } from '../types.ts';

export const gifts = {} as const satisfies Translation<typeof source>;
