/** What is asked at the door. Nobody is invited for a walk that the rules would not let begin. */
import type { Daypart, GameErrorCode } from '@game/core';

/** walk = come or stay, both are fine. late = it is time for bed. early = the child is awake before the globe. covered = the moon covers the sun. */
export type Question = 'walk' | 'late' | 'early' | 'covered';

/** `refused`: why no walk may begin now, or null. */
export function questionAt(refused: GameErrorCode | null, part: Daypart): Question {
  if (refused === 'eclipse') return 'covered';
  if (refused !== 'quietHours') return 'walk';
  return part === 'night' || part === 'dusk' ? 'late' : 'early';
}
