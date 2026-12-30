/** Milliseconds of the meeting. Whoever cannot wait touches the picture, and nobody else is ever hurried. */
import { pauseFor } from '../../meet/pace.ts';
import type { Scene } from './beats.ts';

/** Somebody giggles in the Mist. */
const MEET_MS = 1_600;
/** The right face was found. */
const FOUND_MS = 900;
/** The charm is lifted, then its game begins. */
const CHOSEN_MS = 650;

/** How long a beat lasts when nobody touches anything. null = it waits for somebody. */
export function pauseOf(
  { beat, found, charm }: Pick<Scene, 'beat' | 'found' | 'charm'>,
  words: string | null,
  aloud: boolean,
): number | null {
  // a sentence that is read to somebody is never cut off
  const heard = aloud && words ? pauseFor(words, true) : 0;
  if (beat === 'meet') return Math.max(MEET_MS, heard);
  if (beat === 'feel' && found) return Math.max(FOUND_MS, heard);
  if (beat === 'soothe' && charm) return CHOSEN_MS;
  if (beat === 'answer' && words) return pauseFor(words, aloud);
  return null;
}

/**
 * From when on a touch leads on. A game ends in the middle of its touches, and fingers go on for a while: nobody shall tap away the
 * heart that they have just earned, nor the Mist that gets thinner for it.
 */
export const TOUCH_MS = { meet: 0, answer: 1_200 } as const;

/** The first hint: how long somebody may think before Wick helps. null = only when somebody asks. */
export const HELP_MS = { little: 0, classic: 6_000, explorer: null } as const;
/** And after that the charm itself begins to shine, for a child that cannot read. */
export const GLOW_MS = { little: 2_000, classic: null, explorer: null } as const;
