/** Spanish texts for sign-up, log-in, pairing, export and deletion. */
import type { account as source } from '../en/account.ts';
import type { Translation } from '../types.ts';

export const account = {} as const satisfies Translation<typeof source>;
