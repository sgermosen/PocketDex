import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { type Kind, KINDS, type Look } from '../look/types.ts';
import { tidy } from '../look/tidy.ts';
import { EXAMPLES, LOOKS } from './paths.ts';

export interface Recipe {
  id: string;
  kind: Kind;
  file: string;
}

const inFolder = (folder: string, kind: Kind): Recipe[] =>
  existsSync(folder)
    ? readdirSync(folder)
        .filter((name) => name.endsWith('.json'))
        .sort()
        .map((name) => ({ id: basename(name, '.json'), kind, file: `${folder}${name}` }))
    : [];

/** All recipes of the game, in a stable order. */
export const allRecipes = (kinds: readonly Kind[] = KINDS): Recipe[] =>
  kinds.flatMap((kind) => inFolder(`${LOOKS}${kind}/`, kind));

export const exampleRecipes = (): Recipe[] => inFolder(EXAMPLES, 'creatures');

/** Finds a recipe by its id or by the path of its file. */
export function findRecipe(name: string): Recipe {
  if (name.endsWith('.json')) {
    if (!existsSync(name)) throw new Error(`There is no file ${name}`);
    const kind = KINDS.find((k) => name.includes(`/${k}/`)) ?? 'creatures';
    return { id: basename(name, '.json'), kind, file: name };
  }
  const found = [...allRecipes(), ...exampleRecipes()].find((r) => r.id === name);
  if (!found) {
    throw new Error(`There is no recipe called "${name}": expected packages/content/looks/creatures/${name}.json`);
  }
  return found;
}

export function readRecipe(recipe: Recipe): Look {
  const text = readFileSync(recipe.file, 'utf8');
  try {
    return JSON.parse(text) as Look;
  } catch (error) {
    throw new Error(`This is not valid JSON: ${(error as Error).message}`);
  }
}

/** Writes a recipe again with one part per line. */
export function tidyRecipe(name: string): void {
  const recipe = findRecipe(name);
  writeFileSync(recipe.file, `${tidy(readRecipe(recipe))}\n`);
}
