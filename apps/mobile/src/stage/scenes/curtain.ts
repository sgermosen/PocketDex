/** Colour of the curtain. Known before the set is there. */
import type { Daypart, RealmTheme } from '@game/core';
import type { StageScene } from '../../contracts/stage.ts';
import { asleep, attic, campNight } from '../look/moods.ts';
import { gardenMood } from './garden-mood.ts';

const ATTIC = attic(false).fog.color;

/** The fog that waits behind it: between two dark pictures nothing light flashes up. `theme` = that of the globe in which the scene plays. */
export function fogBehind(scene: StageScene, theme: RealmTheme, part: Daypart): string {
  switch (scene.kind) {
    case 'empty':
    case 'title':
      return ATTIC;
    case 'campfire':
      return campNight(theme).fog.color;
    case 'glowup':
      return '#4a4380';
    case 'garden':
      return gardenMood(theme, part).fog.color;
    case 'globe':
      return scene.view === 'overview' ? asleep(theme, { id: 'curtain' }).fog.color : theme.fog;
    default:
      return theme.fog;
  }
}
