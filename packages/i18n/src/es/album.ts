/** Spanish texts for the sticker album and the page of one Brumigo. */
import type { album as source } from '../en/album.ts';
import type { Translation } from '../types.ts';

export const album = {} as const satisfies Translation<typeof source>;
