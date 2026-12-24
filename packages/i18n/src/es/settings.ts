/** Spanish texts for settings: language, sound, comfort, accessibility. */
import type { settings as source } from '../en/settings.ts';
import type { Translation } from '../types.ts';

export const settings = {} as const satisfies Translation<typeof source>;
