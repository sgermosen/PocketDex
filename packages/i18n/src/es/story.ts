/** Spanish texts for story scenes, tips and what Wick says. */
import type { story as source } from '../en/story.ts';
import type { Translation } from '../types.ts';

export const story = {} as const satisfies Translation<typeof source>;
