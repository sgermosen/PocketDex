/** What is asked at the door. Nobody is invited for a walk while the globe of a child sleeps. */
import type { Daypart } from '@game/core';

/** walk = come or stay, both are fine. late = it is time for bed. early = the child is awake before the globe. */
export type Question = 'walk' | 'late' | 'early';

export function questionAt(asleep: boolean, part: Daypart): Question {
  if (!asleep) return 'walk';
  return part === 'night' || part === 'dusk' ? 'late' : 'early';
}
