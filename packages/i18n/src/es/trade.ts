/** Spanish texts for trades. */
import type { trade as source } from '../en/trade.ts';
import type { Translation } from '../types.ts';

export const trade = {} as const satisfies Translation<typeof source>;
