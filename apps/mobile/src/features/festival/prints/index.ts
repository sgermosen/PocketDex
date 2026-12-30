/** One print for each festival. Who draws a new one: docs/guides/ADD_A_FESTIVAL.md. */
import type { EventDef, EventId, RealmTheme } from '@game/core';
import { DRAWINGS, iconOr } from '../../../ui/icons/names.ts';
import { colorDay } from './color-day.ts';
import { firstDayBrave } from './first-day-brave.ts';
import { generalPrint } from './general.ts';
import { harvestThanks } from './harvest-thanks.ts';
import { homeLights } from './home-lights.ts';
import { icePopParade } from './ice-pop-parade.ts';
import { kindMasks } from './kind-masks.ts';
import { kindnessWeek } from './kindness-week.ts';
import { lanternFriends } from './lantern-friends.ts';
import { longLight } from './long-light.ts';
import { moonJourney } from './moon-journey.ts';
import type { Print } from './print.ts';
import { seedAndSpark } from './seed-and-spark.ts';
import { togetherDays } from './together-days.ts';

const PRESSES: Readonly<Record<EventId, () => Print>> = {
  'home-lights': homeLights,
  'lantern-friends': lanternFriends,
  'color-day': colorDay,
  'seed-and-spark': seedAndSpark,
  'together-days': togetherDays,
  'long-light': longLight,
  'moon-journey': moonJourney,
  'ice-pop-parade': icePopParade,
  'first-day-brave': firstDayBrave,
  'harvest-thanks': harvestThanks,
  'kind-masks': kindMasks,
  'kindness-week': kindnessWeek,
};

const printed = new Map<EventId, Print>();
/** Printed when somebody looks at it for the first time: twelve posters at the start of the app would be eleven too many. */
export function printOf(id: EventId): Print | null {
  const known = printed.get(id);
  if (known) return known;
  const print = PRESSES[id]?.() ?? null;
  if (print) printed.set(id, print);
  return print;
}
export const PRINTED: readonly EventId[] = Object.keys(PRESSES);

/** The same, and for a festival that the operators have made up one with its sign in the middle. */
export const printFor = (
  { id, theme }: Pick<EventDef, 'id' | 'theme'>,
  look: Pick<RealmTheme, 'accent' | 'sky'>,
): Print => printOf(id) ?? generalPrint(DRAWINGS[iconOr(theme.icon, 'sun')], look);
