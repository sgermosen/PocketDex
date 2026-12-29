/** Spanish words around the stories of the globes. The stories themselves are in packages/content/src/es. */
import type { story as source } from '../en/story.ts';
import type { Translation } from '../types.ts';

export const story = {
  before: 'Así empieza',
  after: 'Lo que pasó después',
} as const satisfies Translation<typeof source>;
