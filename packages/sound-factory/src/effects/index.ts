import type { SoundId } from '../ids.ts';
import { cheerOffSounds } from './cheer-off.ts';
import { encounterSounds } from './encounter.ts';
import { gardenSounds } from './garden.ts';
import { interfaceSounds } from './interface.ts';
import type { Effect } from './kit.ts';
import { miniGameSounds } from './mini-game.ts';
import { togetherSounds } from './together.ts';
import { voiceSounds } from './voice.ts';
import { walkingSounds } from './walking.ts';
import { weatherSounds } from './weather.ts';

/** Every sound effect of the game. The type checker complains when an id has no sound. */
export const EFFECTS: Record<SoundId, Effect> = {
  ...interfaceSounds,
  ...walkingSounds,
  ...encounterSounds,
  ...miniGameSounds,
  ...voiceSounds,
  ...gardenSounds,
  ...cheerOffSounds,
  ...togetherSounds,
  ...weatherSounds,
};
