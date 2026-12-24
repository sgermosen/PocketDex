import type { BuiltFile } from '../page/main.ts';
import { inherit } from '../look/inherit.ts';
import type { Look } from '../look/types.ts';
import type { PagePool } from './pages.ts';
import { findRecipe, type Recipe, readRecipe } from './recipes.ts';
import { type SpeciesFacts, worldHeight } from './species.ts';

/** The recipe with everything it takes over from its relatives. */
export const completeLook = (recipe: Recipe): Look =>
  inherit(readRecipe(recipe), (id) => readRecipe(findRecipe(id)));

export async function makeCreature(
  pool: PagePool,
  look: Look,
  id: string,
  species: SpeciesFacts | undefined,
): Promise<BuiltFile> {
  return pool.run('creature', look, {
    id,
    mood: species?.mood ?? 'gloomy',
    trick: species?.trick ?? 'spin',
    height: look.height ?? worldHeight(species),
  });
}
