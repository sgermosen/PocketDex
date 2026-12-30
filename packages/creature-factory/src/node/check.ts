import { describeCost } from '../check/cost.ts';
import { Examiner } from './examine.ts';
import { allRecipes, findRecipe } from './recipes.ts';
import { loadWorld } from './species.ts';

/**
 * Says what is wrong with recipes without building them: no browser, no picture. With names it also says what each of
 * them costs. Returns the number of broken recipes.
 */
export async function check(names: readonly string[]): Promise<number> {
  const started = Date.now();
  const world = await loadWorld();
  const examiner = await Examiner.open(world);
  const all = allRecipes();
  for (const recipe of all) examiner.remember(recipe);
  examiner.save();
  let broken = 0;
  let warnings = 0;
  for (const recipe of names.length ? names.map(findRecipe) : all) {
    const problems = examiner.examine(recipe);
    const errors = problems.filter((p) => p.level === 'error');
    if (errors.length) broken++;
    warnings += problems.length - errors.length;
    for (const { message } of errors) console.log(`ERROR   ${recipe.id}: ${message}`);
    for (const { level, message } of problems) if (level !== 'error') console.log(`warning ${recipe.id}: ${message}`);
    if (!names.length) continue;
    const cost = examiner.costOf(recipe);
    if (!errors.length) console.log(`ok      ${recipe.id}${cost ? `: ${describeCost(cost)}` : ''}`);
  }
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  if (warnings)
    console.log('A warning that is right like that belongs into "meant" of the recipe, without its advice.');
  console.log(`${names.length || all.length} recipes, ${broken} broken, ${warnings} warnings (${seconds} s)`);
  return broken;
}
