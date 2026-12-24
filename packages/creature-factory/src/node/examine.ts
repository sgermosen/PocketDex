import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { examineLook } from '../check/check.ts';
import type { Silhouette } from '../check/likeness.ts';
import { error, type Problem } from '../check/problem.ts';
import { CACHE } from './paths.ts';
import { findRecipe, type Recipe, readRecipe } from './recipes.ts';
import type { SpeciesFacts } from './species.ts';

const OUTLINES = `${CACHE}outlines/`;

/** Outlines of everything that has been built or previewed on this computer. */
function knownOutlines(): Map<string, Silhouette> {
  mkdirSync(OUTLINES, { recursive: true });
  return new Map(readdirSync(OUTLINES).map((name) => [name, readFileSync(OUTLINES + name, 'utf8')]));
}

/** The checker with all that the repository knows: relatives, colours on the cards, outlines of the others. */
export class Examiner {
  readonly #species: ReadonlyMap<string, SpeciesFacts>;
  readonly #outlines = knownOutlines();

  constructor(species: ReadonlyMap<string, SpeciesFacts>) {
    this.#species = species;
  }

  examine(recipe: Recipe): Problem[] {
    const { id, kind } = recipe;
    try {
      const json = readRecipe(recipe);
      const { problems, silhouette } = examineLook(json, id, {
        kind,
        find: (name) => readRecipe(findRecipe(name)),
        tint: this.#species.get(id)?.tint,
        others: this.#strangers(recipe, json.extends),
      });
      if (silhouette && silhouette !== this.#outlines.get(id)) {
        this.#outlines.set(id, silhouette);
        writeFileSync(OUTLINES + id, silhouette);
      }
      return problems;
    } catch (problem) {
      return [error((problem as Error).message)];
    }
  }

  /** Forms of the same family may look alike. */
  #strangers({ id, kind }: Recipe, base: string | undefined): Map<string, Silhouette> {
    const line = this.#species.get(id)?.line;
    const out = new Map<string, Silhouette>();
    if (kind !== 'creatures') return out;
    for (const [other, outline] of this.#outlines) {
      const its = this.#species.get(other);
      if (its && other !== base && !(line && its.line === line)) out.set(other, outline);
    }
    return out;
  }
}
