/** All festivals of the year. Add a new one here; see docs/guides/ADD_A_FESTIVAL.md. */
import type { EventDef, Species } from '@game/core';
import * as homeLights from './home-lights.ts';
import * as lanternFriends from './lantern-friends.ts';
import * as colorDay from './color-day.ts';
import * as seedAndSpark from './seed-and-spark.ts';
import * as togetherDays from './together-days.ts';
import * as longLight from './long-light.ts';
import * as moonJourney from './moon-journey.ts';

export interface FestivalModule {
  festival: EventDef;
  species: Species[];
}

export const festivalModules: FestivalModule[] = [
  homeLights,
  lanternFriends,
  colorDay,
  seedAndSpark,
  togetherDays,
  longLight,
  moonJourney,
];
