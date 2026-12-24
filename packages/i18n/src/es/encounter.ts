/** Spanish texts for meeting a Brumigo: feeling, charms, ribbon, true colours. */
import type { encounter as source } from '../en/encounter.ts';
import type { Translation } from '../types.ts';

export const encounter = {} as const satisfies Translation<typeof source>;
