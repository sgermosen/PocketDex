/** The first meeting as a row of small steps. Only what the eye sees: nothing here is a rule, and nobody can do a step wrong. */

export type Step = 'cloud' | 'feel' | 'need' | 'game' | 'because' | 'ribbon' | 'colours' | 'page';

/** The Mist in each step, 0-1. It only ever gets less. */
const MIST: Record<Step, number> = {
  cloud: 1,
  // thinner than in any later meeting: it is the first face that somebody has to read here
  feel: 0.5,
  need: 0.46,
  game: 0.46,
  because: 0.35,
  // so much stays until the ribbon is tied, otherwise there is nothing left for the big moment
  ribbon: 0.35,
  colours: 0.35,
  page: 0,
};
/** The most that a running game takes away. */
const PLAYED = 0.1;

/** played = 0-1, how much of the game is done. */
export const mistIn = (step: Step, played = 0): number =>
  MIST[step] - (step === 'game' ? PLAYED * Math.min(1, Math.max(0, played)) : 0);

/** From the ribbon on it belongs to the family, so nobody goes back to the three on the table. */
export const canGoBack = (step: Step): boolean => step !== 'colours' && step !== 'page';

/** Milliseconds. */
export const PACE = {
  /** Something giggles in the Mist, then come the faces. */
  cloud: 1_700,
  /** The right face was found. */
  found: 1_100,
  /** The charm is lifted, then its game begins. */
  chosen: 650,
  /**
   * So long everybody sees why it helped, and who comes along, before a touch leads on. A game and a ribbon end in the middle of a touch, and
   * the fingers of a child go on for a while.
   */
  seen: 1_200,
} as const;
