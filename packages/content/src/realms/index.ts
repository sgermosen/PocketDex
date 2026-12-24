/** All globes, in the order in which they unlock. Add a new one here; see docs/guides/ADD_A_GLOBE.md. */
import type { RealmDef, Species } from '@game/core';
import * as cozyHollow from './cozy-hollow.ts';
import * as backyardWilds from './backyard-wilds.ts';
import * as puddleHarbor from './puddle-harbor.ts';
import * as crumbKingdom from './crumb-kingdom.ts';
import * as hullabalooFair from './hullabaloo-fair.ts';
import * as echoAttic from './echo-attic.ts';
import * as snowdriftLane from './snowdrift-lane.ts';
import * as dreamlightLibrary from './dreamlight-library.ts';

export interface RealmModule {
  realm: RealmDef;
  species: Species[];
}

export const realmModules: RealmModule[] = [
  cozyHollow,
  backyardWilds,
  puddleHarbor,
  crumbKingdom,
  hullabalooFair,
  echoAttic,
  snowdriftLane,
  dreamlightLibrary,
];
