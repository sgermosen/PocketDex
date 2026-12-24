/** Spanish texts for the parent gate and the parent area. */
import type { parents as source } from '../en/parents.ts';
import type { Translation } from '../types.ts';

export const parents = {} as const satisfies Translation<typeof source>;
