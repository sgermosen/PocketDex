import { fileURLToPath } from 'node:url';

const fromHere = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

export const REPOSITORY = fromHere('../../../../');
export const FACTORY = fromHere('../../');
export const LOOKS = `${REPOSITORY}packages/content/looks/`;
/** Pictures of all words, next to the guide for artists. */
export const VOCABULARY = `${LOOKS}vocabulary/`;
export const EXAMPLES = `${FACTORY}examples/`;
export const OUTPUT = `${REPOSITORY}build/assets/`;
/** The same folder of the last published version. Only a real release has it: tools/last-release.mjs. */
export const PUBLISHED = `${REPOSITORY}build/published/`;
/** Things that can be made again: finished files by the hash of what they were made from. */
export const CACHE = `${REPOSITORY}build/cache/looks/`;
export const DATA = `${REPOSITORY}.data/`;
