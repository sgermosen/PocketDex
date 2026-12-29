/** What matters at this moment of a walk. Pure. */
import type { Outing, PlayerState } from '@game/core';
import { allQuests, BALANCE, MINUTE, questDone } from '@game/core';
import type { WorldStore } from '../../contracts/state.ts';

export type Moment = 'asleep' | 'walking' | 'sunset';
export const momentOf = (outing: Pick<Outing, 'sunset'> | null): Moment =>
  outing ? (outing.sunset ? 'sunset' : 'walking') : 'asleep';

export type Trouble = 'tooFast' | 'denied' | 'asking' | 'noMap' | 'weak' | 'outside';
/** Only the one thing that has to be said first. Whoever rides a bicycle does not need to know about satellites. */
export function troubleOf({
  tooFast,
  sensors,
  outside,
}: Pick<WorldStore, 'tooFast' | 'sensors' | 'outside'>): Trouble | null {
  if (tooFast) return 'tooFast';
  if (sensors === 'denied' || sensors === 'asking' || sensors === 'noMap' || sensors === 'weak') return sensors;
  return outside ? 'outside' : null;
}

type Light = Pick<Outing, 'activeMs' | 'daylightMs' | 'sunset'>;
const share = (part: number, whole: number): number => Math.min(1, Math.max(0, part / Math.max(1, whole)));

/** Where the sun stands: 0 = the walk has just begun, 1 = it is down. */
export const sunOf = ({ activeMs, daylightMs, sunset }: Light): number => (sunset ? 1 : share(activeMs, daylightMs));

/** How much of the evening lies over the picture. It comes slowly in the last minutes. */
export function duskOf(light: Light): number {
  if (light.sunset) return 0.9;
  const dusk = BALANCE.limits.duskWarningMinutes * MINUTE;
  return share(light.activeMs - (light.daylightMs - dusk), dusk) * 0.6;
}

/** For people who hear the screen: words, never minutes. */
export const daylightOf = (light: Light): 'much' | 'half' | 'little' => {
  const sun = sunOf(light);
  return sun < 0.4 ? 'much' : sun < 0.8 ? 'half' : 'little';
};

/** Finished quests whose present has not been collected yet. */
export const presentsOf = (player: PlayerState): number =>
  allQuests(player).filter((quest) => !quest.claimed && questDone(quest)).length;
