import { fileURLToPath } from 'node:url';

const fromHere = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

export const REPOSITORY = fromHere('../../../../');
export const FACTORY = fromHere('../../');
export const LOOKS = `${REPOSITORY}packages/content/looks/`;
export const EXAMPLES = `${FACTORY}examples/`;
export const OUTPUT = `${REPOSITORY}build/assets/`;
export const DATA = `${REPOSITORY}.data/`;
