/** Spanish texts for friends and friend codes. */
import type { friends as source } from '../en/friends.ts';
import type { Translation } from '../types.ts';

export const friends = {} as const satisfies Translation<typeof source>;
