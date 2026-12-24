/** Spanish texts for test controls that never reach players. */
import type { harness as source } from '../en/harness.ts';
import type { Translation } from '../types.ts';

export const harness = {} as const satisfies Translation<typeof source>;
