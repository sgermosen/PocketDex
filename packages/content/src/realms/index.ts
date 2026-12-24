/** All globes, in the order in which they unlock. Add a new one here; see docs/guides/ADD_A_GLOBE.md. */
import type { RealmDef, Species } from '@game/core';
import * as cozyHollow from './cozy-hollow.ts';

export interface RealmModule {
  realm: RealmDef;
  species: Species[];
}

export const realmModules: RealmModule[] = [cozyHollow];
