import { createListeners } from '../shared/listeners.ts';

/** Codes that a test holds in front of the pretend camera. */
export const pretendCodes = createListeners<[string]>();
