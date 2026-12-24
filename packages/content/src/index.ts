/** All authored data of the game. */
import type { GameContent, LiveConfig, RawContent } from '@game/core';
import { createContent } from '@game/core';
import { cosmetics } from './cosmetics.ts';
import type { FestivalModule } from './festivals/index.ts';
import type { RealmModule } from './realms/index.ts';
import { festivalModules } from './festivals/index.ts';
import { items } from './items.ts';
import { offers } from './offers.ts';
import { quests } from './quests.ts';
import { realmModules } from './realms/index.ts';
import { seedPools } from './seed-pools.ts';

/** Puts globes and festivals together with the shared data. */
export function assemble(realms: RealmModule[], festivals: FestivalModule[]): RawContent {
  const species = [...realms, ...festivals].flatMap((m) => m.species).sort((a, b) => a.no - b.no);
  return {
    species,
    realms: realms.map((m) => m.realm).sort((a, b) => a.order - b.order),
    items,
    cosmetics,
    offers,
    events: festivals.map((m) => m.festival),
    quests,
    seedPools: seedPools(species),
    starters: ['fortling', 'plumpo', 'snoozle'],
  };
}

export const rawContent: RawContent = assemble(realmModules, festivalModules);

/** Shipped content without live changes. */
export const content: GameContent = createContent(rawContent);

/** Shipped content with the changes made in the admin console. */
export const contentWith = (live: LiveConfig): GameContent => createContent(rawContent, live);

export { validateContent } from './validate.ts';
export type { ContentProblem } from './validate.ts';
export type { FestivalModule } from './festivals/index.ts';
export type { RealmModule } from './realms/index.ts';
