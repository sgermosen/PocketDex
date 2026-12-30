/** The light of the garden at every time of the day. The curtain asks for it, too, before the set is there. */
import type { Daypart, RealmTheme } from '@game/core';
import type { Mood } from '../look/moods.ts';
import { asleep, miniature, mixHex } from '../look/moods.ts';

/** How much of the light comes from the lamps, 0-1. */
export const EVENING: Record<Daypart, number> = { dawn: 0, day: 0, dusk: 0.7, night: 1 };

/** `clear` = so many metres from the camera there is no haze. */
export function gardenMood(theme: RealmTheme, part: Daypart, clear = 10): Mood {
  if (part === 'night') return asleep(theme, { id: 'garden', near: clear - 1, far: clear + 15 });
  return miniature(theme, 'garden', { dim: part === 'dusk' ? 0.35 : 0, clear });
}

const MOONLIGHT = '#26346f';
/** What the ground and the hills wear at night. Sand under a blue moon looks like mud, so they turn blue themselves. */
export const nightDress = (theme: RealmTheme): RealmTheme => ({
  ...theme,
  ground: mixHex(theme.ground, MOONLIGHT, 0.66),
  groundAlt: mixHex(theme.groundAlt, MOONLIGHT, 0.7),
  sky: [mixHex(theme.sky[0], MOONLIGHT, 0.6), theme.sky[1]],
  fog: mixHex(theme.fog, '#4a57a0', 0.7),
});
