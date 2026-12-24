/** Spanish texts for clothes, lanterns, ribbons, footprints and globes. */
import type { wardrobe as source } from '../en/wardrobe.ts';
import type { Translation } from '../types.ts';

export const wardrobe = {} as const satisfies Translation<typeof source>;
