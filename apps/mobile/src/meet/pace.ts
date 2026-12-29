/** Milliseconds that every meeting has in common. */

/** The big moment, counted from the finished ribbon. */
export const COLOURS = {
  /** Nothing at all. Everybody holds their breath. */
  silence: 600,
  /** The Mist bursts. The stage needs so long to wind its ribbon around the friend. */
  burst: 600 + 1_100,
  /** Its name, for the first time. */
  name: 600 + 2_900,
  trick: 600 + 3_500,
  /** From here on a touch goes on. */
  touch: 3_000,
  end: 600 + 5_600,
} as const;

const SHORTEST = 1_800;

/** Time for one sentence: to read it slowly, or to hear it to the end. */
export const pauseFor = (text: string, aloud: boolean): number =>
  Math.max(SHORTEST, 700 + text.length * (aloud ? 85 : 50));
