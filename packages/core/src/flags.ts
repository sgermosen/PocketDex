/** Names of the one-off markers in PlayerState.flags. */
import type { GameContent } from './content-types.ts';

/** Markers that screens may set: seen dialogs, tips, the end of the introduction. */
export const isFlagKey = (key: string): boolean => /^(seen|tip|onboarded|ui)([.:-][\w.:-]{1,60})?$/.test(key);

export const boughtFlag = (offer: string): string => `bought:${offer}`;
export const matchFlag = (stage: string): string => `match:${stage}`;
export const STARTER_FLAG = 'starter';
export const ONBOARDED_FLAG = 'onboarded';
/** 1 while the free Cloud Ride of the week is still in the bag. */
export const FREE_RIDE_FLAG = 'freeRide';
/** 1 from the start of an outing with fresh quests until the first campfire after it. */
export const FRESH_QUESTS_FLAG = 'freshQuests';

/** Markers that only the rules set. */
export function isRuleFlag(key: string, content: GameContent): boolean {
  if ([STARTER_FLAG, FREE_RIDE_FLAG, FRESH_QUESTS_FLAG].includes(key)) return true;
  const [group, id = ''] = key.split(/:(.*)/s);
  if (group === 'bought') return content.allOffersById.has(id);
  return group === 'match' && content.realms.some((r) => r.stages.some((s) => s.id === id));
}
