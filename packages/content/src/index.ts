/** All authored data of the game. */
import type { GameContent, LiveConfig, RawContent } from '@game/core';
import { createContent } from '@game/core';
import { cosmetics } from './cosmetics.ts';
import { festivalModules } from './festivals/index.ts';
import { items } from './items.ts';
import { offers } from './offers.ts';
import { quests } from './quests.ts';
import { realmModules } from './realms/index.ts';
import { seedPools } from './seed-pools.ts';

const species = [...realmModules, ...festivalModules].flatMap((m) => m.species).sort((a, b) => a.no - b.no);

export const rawContent: RawContent = {
  species,
  realms: realmModules.map((m) => m.realm).sort((a, b) => a.order - b.order),
  items,
  cosmetics,
  offers,
  events: festivalModules.map((m) => m.festival),
  quests,
  seedPools: seedPools(species),
  starters: ['fortling', 'plumpo', 'snoozle'],
};

/** Shipped content without live changes. */
export const content: GameContent = createContent(rawContent);

/** Shipped content with the changes made in the admin console. */
export const contentWith = (live: LiveConfig): GameContent => createContent(rawContent, live);

export { validateContent } from './validate.ts';
export type { ContentProblem } from './validate.ts';
