import { inherit } from '../look/inherit.ts';
import type { Kind, Look } from '../look/types.ts';
import type { ModelInfo } from '../export/info.ts';
import type { BuiltFile } from '../page/main.ts';
import type { PagePool } from './pages.ts';
import { findRecipe, type Recipe, readRecipe } from './recipes.ts';
import { type SpeciesFacts, worldHeight } from './species.ts';

/** The recipe with everything it takes over from its relatives. */
export const completeLook = (recipe: Recipe): Look =>
  inherit(readRecipe(recipe), (id) => readRecipe(findRecipe(id)));

const SINGULAR: Record<Kind, ModelInfo['kind']> = { creatures: 'creature', props: 'prop', avatar: 'avatar' };

export async function makeModel(
  pool: PagePool,
  look: Look,
  { id, kind }: Pick<Recipe, 'id' | 'kind'>,
  species: SpeciesFacts | undefined,
): Promise<BuiltFile> {
  return pool.run('model', look, {
    kind: SINGULAR[kind],
    id,
    height: look.height ?? (kind === 'creatures' ? worldHeight(species) : 1),
    ...(species ? { mood: species.mood, trick: species.trick } : {}),
  });
}
