import { readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import type { Species } from '@game/core';
import { REPOSITORY } from './paths.ts';

export type SpeciesFacts = Pick<Species, 'id' | 'mood' | 'rarity' | 'stage' | 'realm' | 'eventId' | 'tint' | 'line'> & {
  name: string;
  trick: string;
};

const facts = (s: Species): SpeciesFacts => ({ ...s, trick: s.trick.id });

/**
 * Reads the species from the content package, also from globe and festival files that are not listed in
 * their index yet, because recipes and texts are written at the same time.
 */
export async function loadSpecies(): Promise<Map<string, SpeciesFacts>> {
  const known = new Map<string, SpeciesFacts>();
  for (const folder of ['realms', 'festivals']) {
    const path = `${REPOSITORY}packages/content/src/${folder}/`;
    for (const name of readdirSync(path).sort()) {
      if (!name.endsWith('.ts') || name === 'index.ts') continue;
      try {
        const module = (await import(pathToFileURL(path + name).href)) as { species?: Species[] };
        for (const s of module.species ?? []) known.set(s.id, facts(s));
      } catch {
        // a colleague is writing this file right now: its creatures get the default mood and trick
      }
    }
  }
  return known;
}

const BY_RARITY: Record<string, number> = { common: 0.44, uncommon: 0.54, rare: 0.64, epic: 0.8, legendary: 0.95 };
const BY_STAGE: Record<number, number> = { 1: 0.88, 2: 1.06, 3: 1.24 };

/** Height in the world in metres, before the width of the figure is known. */
export function worldHeight(species: Pick<SpeciesFacts, 'rarity' | 'stage'> | undefined): number {
  const height = (BY_RARITY[species?.rarity ?? 'common'] ?? 0.44) * (BY_STAGE[species?.stage ?? 1] ?? 1);
  return Math.round(Math.min(1.2, Math.max(0.35, height)) * 100) / 100;
}
