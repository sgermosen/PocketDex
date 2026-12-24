import { inherit } from '../look/inherit.ts';
import type { ModelInfo } from '../export/info.ts';
import type { ModelOptions } from '../export/model.ts';
import type { Kind, Look } from '../look/types.ts';
import { findRecipe, type Recipe, readRecipe } from './recipes.ts';
import { propHeight, type World, worldHeight } from './species.ts';

/** The recipe with everything it takes over from its relatives. */
export const completeLook = (recipe: Recipe): Look =>
  inherit(readRecipe(recipe), (id) => readRecipe(findRecipe(id)));

const SINGULAR: Record<Kind, ModelInfo['kind']> = { creatures: 'creature', props: 'prop', avatar: 'avatar' };

/** Everything besides the recipe that decides what a model looks like. */
export function optionsFor({ id, kind }: Pick<Recipe, 'id' | 'kind'>, world: World): ModelOptions {
  const species = kind === 'creatures' ? world.species.get(id) : undefined;
  return {
    kind: SINGULAR[kind],
    id,
    height: kind === 'creatures' ? worldHeight(species) : propHeight(id, world),
    ...(species ? { mood: species.mood, trick: species.trick } : {}),
  };
}
