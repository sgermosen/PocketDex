import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { type Examination, examineLook, twins } from '../check/check.ts';
import type { Silhouette } from '../check/likeness.ts';
import { error, type Problem } from '../check/problem.ts';
import { sha256, stable } from './hash.ts';
import { completeLook } from './make.ts';
import { bundle } from './pages.ts';
import { CACHE, FACTORY } from './paths.ts';
import { findRecipe, type Recipe, readRecipe } from './recipes.ts';
import type { World } from './species.ts';

const MEMORY = `${CACHE}checks.json`;

interface Remembered extends Examination {
  /** Hash of the checker, the recipe and its relatives. */
  key: string;
}

/**
 * The checker with all that the repository knows: relatives, colours on the cards, outlines of the others.
 * Results are remembered, because building the geometry of 400 recipes takes a minute.
 */
export class Examiner {
  readonly #world: World;
  readonly #version: string;
  readonly #known: Map<string, Remembered>;

  private constructor(world: World, version: string, known: Map<string, Remembered>) {
    this.#world = world;
    this.#version = version;
    this.#known = known;
  }

  static async open(world: World): Promise<Examiner> {
    const version = sha256(await bundle(`${FACTORY}src/check/check.ts`));
    const known = existsSync(MEMORY) ? (JSON.parse(readFileSync(MEMORY, 'utf8')) as Record<string, Remembered>) : {};
    return new Examiner(world, version, new Map(Object.entries(known)));
  }

  /** Number of outlines a new creature is compared with. */
  get outlines(): number {
    return [...this.#known].filter(([id, { silhouette }]) => silhouette && this.#world.species.has(id)).length;
  }

  /** Everything that a recipe says about itself. Unreadable ones are left out, `examine` reports them. */
  remember(recipe: Recipe): Remembered | undefined {
    return attempt(() => this.#look(recipe));
  }

  /** All problems, also those that only show next to the others: remember them first. */
  examine(recipe: Recipe): Problem[] {
    const { id, kind } = recipe;
    try {
      const { problems, silhouette } = this.#look(recipe);
      return silhouette && kind === 'creatures'
        ? [...problems, ...twins(id, silhouette, this.#strangers(id, readRecipe(recipe).extends))]
        : problems;
    } catch (problem) {
      return [error((problem as Error).message)];
    }
  }

  #look(recipe: Recipe): Remembered {
    const { id, kind } = recipe;
    const json = readRecipe(recipe);
    const tint = this.#world.species.get(id)?.tint;
    // the relatives are part of the key, a missing one is found by the checker
    const base = json.extends ? stable(attempt(() => completeLook(recipe))) : '';
    const key = sha256(this.#version + stable([json, kind, tint]) + base);
    let result = this.#known.get(id);
    if (result?.key !== key) {
      result = { key, ...examineLook(json, id, { kind, tint, find: (name) => readRecipe(findRecipe(name)) }) };
      this.#known.set(id, result);
    }
    return result;
  }

  /** Forms of the same family may look alike. */
  #strangers(id: string, base: string | undefined): Map<string, Silhouette> {
    const { species } = this.#world;
    const line = species.get(id)?.line;
    const out = new Map<string, Silhouette>();
    for (const [other, { silhouette }] of this.#known) {
      const its = species.get(other);
      if (silhouette && its && other !== base && !(line && its.line === line)) out.set(other, silhouette);
    }
    return out;
  }

  /** Several previews may run at the same time: only what is new is added to the file. */
  save(): void {
    const now = existsSync(MEMORY) ? (JSON.parse(readFileSync(MEMORY, 'utf8')) as object) : {};
    mkdirSync(CACHE, { recursive: true });
    writeFileSync(MEMORY, JSON.stringify({ ...now, ...Object.fromEntries(this.#known) }));
  }
}

function attempt<T>(work: () => T): T | undefined {
  try {
    return work();
  } catch {
    return undefined;
  }
}
