import { randomInt, randomUUID } from 'node:crypto';

/** Random UUID. Order ids must be UUIDs, because the app stores accept nothing else. */
export const newId = (): string => randomUUID();

/** Unpredictable whole number from 0 to 2^32 - 1, as the engine expects for seeds. */
export const newSeed = (): number => randomInt(2 ** 32);
