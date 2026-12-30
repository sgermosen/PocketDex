/** What matters at this moment of a walk. Pure. */
import type { Outing, PlayerState, QuestState } from '@game/core';
import { BALANCE, MINUTE, questDone } from '@game/core';
import type { BatteryState } from '../../contracts/services.ts';
import type { WorldStore } from '../../contracts/state.ts';
import type { Dusk } from '../../state/dusk.ts';

export type Moment = 'asleep' | 'walking' | 'sunset';
export const momentOf = (outing: Pick<Outing, 'sunset'> | null): Moment =>
  outing ? (outing.sunset ? 'sunset' : 'walking') : 'asleep';

export type Trouble = 'tooFast' | 'battery' | 'denied' | 'asking' | 'noMap' | 'weak' | 'outside' | 'dusk' | 'thread';
/** Only the one thing that has to be said first. Whoever rides a bicycle does not need to know about satellites. */
export function troubleOf({
  tooFast,
  sensors,
  outside,
  dusk,
  battery = false,
  cutOff = false,
}: Pick<WorldStore, 'tooFast' | 'sensors' | 'outside'> & {
  dusk: boolean;
  battery?: boolean;
  cutOff?: boolean;
}): Trouble | null {
  if (tooFast) return 'tooFast';
  if (battery) return 'battery';
  if (sensors === 'denied' || sensors === 'asking' || sensors === 'noMap' || sensors === 'weak') return sensors;
  if (outside) return 'outside';
  if (dusk) return 'dusk';
  return cutOff ? 'thread' : null;
}

/** Sleepy below one number, awake again above another: a battery that swings between 14 and 15 percent changes nothing on the screen. */
export function isBatterySleepy(before: boolean, state: BatteryState): boolean {
  if (!state) return before;
  const { batterySleepy, batteryRested } = BALANCE.limits;
  return !state.charging && state.level < (before ? batteryRested : batterySleepy);
}

/** The account does not know this phone any more and has never said who comes today. Only somebody who follows the walkers is out there then. */
export const isCutOff = (expired: boolean, seeds: PlayerState['seeds'], today: string): boolean =>
  expired && seeds[today] === undefined;

/** What is known about the evening of one walk. */
export interface DuskWatch {
  /** When the walk has begun: another walk is told again. */
  walk: number;
  last: Dusk;
  note: 'none' | 'waits' | 'over';
}
/**
 * The note comes when the light changes during a walk, once. Whoever sets out in the evening has heard it at the door already, and
 * whoever walks from the sofa sits in the light until the phone goes outside.
 */
export function watchDusk(
  before: DuskWatch | null,
  { walk, dusk, onTheSofa }: { walk: number | null; dusk: Dusk; onTheSofa: boolean },
): DuskWatch | null {
  if (walk === null) return null;
  const last = onTheSofa ? 'light' : dusk;
  if (before?.walk !== walk) return { walk, last, note: 'none' };
  let { note } = before;
  if (note === 'none' && before.last === 'light' && last === 'soon') note = 'waits';
  // nobody could read it in time: "soon" would not be true any more
  else if (note === 'waits' && last !== 'soon') note = last === 'dark' ? 'over' : 'none';
  return note === before.note && last === before.last ? before : { walk, last, note };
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
export const presentsIn = (quests: readonly QuestState[]): number =>
  quests.filter((quest) => !quest.claimed && questDone(quest)).length;
