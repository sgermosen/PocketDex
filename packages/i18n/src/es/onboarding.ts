/** Spanish texts for the first five minutes: lantern, language, look, first friend, first walk. */
import type { onboarding as source } from '../en/onboarding.ts';
import type { Translation } from '../types.ts';

export const onboarding = {} as const satisfies Translation<typeof source>;
