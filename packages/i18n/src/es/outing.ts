/** Spanish texts for handshake, map, daylight, sunset and campfire. */
import type { outing as source } from '../en/outing.ts';
import type { Translation } from '../types.ts';

export const outing = {} as const satisfies Translation<typeof source>;
