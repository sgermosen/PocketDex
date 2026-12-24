import type { SoundId } from '../ids.ts';
import { cheerOffSounds } from './cheer-off.ts';
import { encounterSounds } from './encounter.ts';
import { gardenSounds } from './garden.ts';
import { interfaceSounds } from './interface.ts';
import type { Effect } from './kit.ts';
import { miniGameSounds } from './mini-games.ts';
import { togetherSounds } from './together.ts';
import { voices } from './voices.ts';
import { walkingSounds } from './walking.ts';
import { weatherSounds } from './weather.ts';

/** Every sound effect of the game. The type checker complains when an id has no sound. */
export const EFFECTS: Record<SoundId, Effect> = {
  ...interfaceSounds,
  ...walkingSounds,
  ...encounterSounds,
  ...miniGameSounds,
  ...voices,
  ...gardenSounds,
  ...cheerOffSounds,
  ...togetherSounds,
  ...weatherSounds,
};
