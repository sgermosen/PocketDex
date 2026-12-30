import { readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import type { RealmDef, Species } from '@game/core';
import { REPOSITORY } from './paths.ts';

export type SpeciesFacts = Pick<Species, 'id' | 'mood' | 'rarity' | 'stage' | 'realm' | 'eventId' | 'tint' | 'line'> & {
  name: string;
  trick: string;
};

/** What the factory has to know about the content of the game. */
export interface World {
  species: Map<string, SpeciesFacts>;
  realms: Map<string, Pick<RealmDef, 'id' | 'order' | 'props' | 'theme'>>;
  /** The globe that is part of the app. */
  first: string;
}

const facts = (s: Species): SpeciesFacts => ({ ...s, trick: s.trick.id });

/**
 * Reads globes and festivals from the content package, also those that are not listed in their index yet,
 * because recipes and texts are written at the same time.
 */
export async function loadWorld(): Promise<World> {
  const world: World = { species: new Map(), realms: new Map(), first: 'cozy-hollow' };
  for (const folder of ['realms', 'festivals']) {
    const path = `${REPOSITORY}packages/content/src/${folder}/`;
    for (const name of readdirSync(path).sort()) {
      if (!name.endsWith('.ts') || name === 'index.ts') continue;
      try {
        const module = (await import(pathToFileURL(path + name).href)) as { species?: Species[]; realm?: RealmDef };
        for (const s of module.species ?? []) world.species.set(s.id, facts(s));
        if (module.realm) world.realms.set(module.realm.id, module.realm);
      } catch {
        // somebody is writing this file right now: its creatures get the default mood and trick
      }
    }
  }
  const [first] = [...world.realms.values()].sort((a, b) => a.order - b.order);
  if (first) world.first = first.id;
  return world;
}

const BY_RARITY: Record<string, number> = { common: 0.44, uncommon: 0.54, rare: 0.64, epic: 0.8, legendary: 0.95 };
const BY_STAGE: Record<number, number> = { 1: 0.88, 2: 1.06, 3: 1.24 };

/** Height of a creature in the world in metres, before the width of the figure is known. */
export function worldHeight(species: Pick<SpeciesFacts, 'rarity' | 'stage'> | undefined): number {
  const height = (BY_RARITY[species?.rarity ?? 'common'] ?? 0.44) * (BY_STAGE[species?.stage ?? 1] ?? 1);
  return Math.round(Math.min(1.2, Math.max(0.35, height)) * 100) / 100;
}

const thing = (id: string, { realms }: World) => [...realms.values()].flatMap((r) => r.props).find((p) => p.id === id);

/** Scenery is drawn in many sizes; the middle one describes it. */
export function propHeight(id: string, world: World): number {
  const prop = thing(id, world);
  return prop ? Math.round(((prop.size[0] + prop.size[1]) / 2) * 100) / 100 : 1;
}

/** Boats, buoys, water lilies. */
export const floats = (id: string, world: World): boolean => thing(id, world)?.on === 'water';
