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
  /** From here on a touch goes on. Fingers that have just drawn do not stop at once, and nobody shall miss who it is. */
  touch: 600 + 2_900 + 1_200,
  end: 600 + 5_600,
} as const;

const SHORTEST = 1_800;

/** A second-grader and a grandmother read aloud at this pace, and the voice of a phone is a little faster. Notes wait as long. */
const PER_LETTER = 85;

/** Time for one sentence: to read it slowly, or to hear it to the end. */
export const pauseFor = (text: string): number => Math.max(SHORTEST, 700 + text.length * PER_LETTER);
