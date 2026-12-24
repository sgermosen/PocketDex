/** Spanish texts for Nana Mira’s button shop and the family store. */
import type { shop as source } from '../en/shop.ts';
import type { Translation } from '../types.ts';

export const shop = {} as const satisfies Translation<typeof source>;
