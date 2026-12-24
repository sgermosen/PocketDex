/** Spanish texts for the globe shelf, the path of stages and quests. */
import type { saga as source } from '../en/saga.ts';
import type { Translation } from '../types.ts';

export const saga = {} as const satisfies Translation<typeof source>;
