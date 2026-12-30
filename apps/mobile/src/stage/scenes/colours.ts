/** Colours that are needed before a set exists. */
import type { RealmDef, RealmTheme } from '@game/core';
import type { StageScene } from '../../contracts/stage.ts';
import { useGame } from '../../state/index.ts';
import { gardenMood } from './garden-mood.ts';
import { daytime } from './use-daytime.ts';

const FALLBACK: RealmTheme = {
  sky: ['#4d5aa8', '#ffc58f'],
  ground: '#e9b98a',
  groundAlt: '#d99c78',
  path: '#f8e6c8',
  water: '#7fb6d9',
  accent: '#e4574c',
  fog: '#f3c9a6',
  particles: 'fireflies',
  music: '',
};

/** Colours of a globe; without an id those of the globe the player is in. */
export function themeOf(realm?: string): RealmTheme {
  const { content, player } = useGame.getState();
  const id = realm ?? player?.realm;
  return content.realms.find((r) => r.id === id)?.theme ?? content.realms[0]?.theme ?? FALLBACK;
}

/** The globe itself, for its things. Never undefined while there is any content. */
export const realmOf = (id: string): RealmDef | undefined =>
  useGame.getState().content.realms.find((realm) => realm.id === id);

/** The curtain has the colour of the fog that waits behind it. */
export function curtainColor(scene: StageScene): string {
  switch (scene.kind) {
    case 'empty':
    case 'title':
      return '#171a3a';
    case 'campfire':
      return '#232a63';
    case 'glowup':
      return '#4a4380';
    case 'encounter':
    case 'match':
    case 'photo':
      return themeOf(scene.realm).fog;
    case 'showcase':
      return themeOf(scene.realm).fog;
    case 'garden':
      return gardenMood(themeOf(), daytime().part).fog.color;
    default:
      return themeOf().fog;
  }
}
