/** The seven beats of the welcome: where somebody begins who has closed the app in the middle of it, and where "back" leads. */
import type { PlayerState } from '@game/core';
import { STARTER_FLAG } from '@game/core';
import type { GameStore } from '../../contracts/state.ts';

/** 1 the lantern, 2 who is playing, 3 the keeper, 4 the story, 5 three friends to choose from, 6 the first meeting, 7 the door. */
export type Beat = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** The last beat that was begun, from the story on. Everything before it is quick and is kept by the player itself. */
export const BEAT_FLAG = 'ui:welcome';
const FIRST_KEPT = 3;
const LAST_KEPT = 5;

/** The keeper comes first for whoever has an age already, also for a child whose phone was paired: its grown-up has said it. */
export function beatOf({ phase, flags }: { phase: GameStore['phase']; flags: PlayerState['flags'] }): Beat {
  if (phase !== 'playing') return 1;
  if (flags[STARTER_FLAG]) return 7;
  return Math.min(LAST_KEPT, Math.max(FIRST_KEPT, flags[BEAT_FLAG] ?? 0)) as Beat;
}

/** One beat back. null = there is no way back: at the beginning, at the door, and to a question that a grown-up has answered. */
export function beatBefore(beat: Beat, guest: boolean): Beat | null {
  if (beat === 1 || beat === 7) return null;
  if (beat === 3 && !guest) return null;
  return (beat - 1) as Beat;
}
