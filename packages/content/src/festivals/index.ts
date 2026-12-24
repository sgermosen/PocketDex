/** All festivals of the year. Add a new one here; see docs/guides/ADD_A_FESTIVAL.md. */
import type { EventDef, Species } from '@game/core';
import * as homeLights from './home-lights.ts';

export interface FestivalModule {
  festival: EventDef;
  species: Species[];
}

export const festivalModules: FestivalModule[] = [homeLights];
