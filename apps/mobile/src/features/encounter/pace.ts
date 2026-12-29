/** Milliseconds of the meeting. Whoever cannot wait touches the picture, and nobody else is ever hurried. */

/** Somebody giggles in the Mist. */
export const MEET_MS = 1_600;
/** The right face was found. */
export const FOUND_MS = 900;
/** The charm is lifted, then its game begins. */
export const CHOSEN_MS = 650;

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

/** The first hint: how long somebody may think before Wick helps. null = only when somebody asks. */
export const HELP_MS = { little: 0, classic: 6_000, explorer: null } as const;
/** And after that the charm itself begins to shine, for a child that cannot read. */
export const GLOW_MS = { little: 2_000, classic: null, explorer: null } as const;

const SHORTEST = 1_800;

/** Time for one sentence: to read it slowly, or to hear it to the end. */
export const pauseFor = (text: string, aloud: boolean): number =>
  Math.max(SHORTEST, 700 + text.length * (aloud ? 85 : 50));
