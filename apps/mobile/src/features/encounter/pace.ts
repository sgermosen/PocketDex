/** Milliseconds of the meeting. Whoever cannot wait touches the picture, and nobody else is ever hurried. */

/** Somebody giggles in the Mist. */
export const MEET_MS = 1_600;
/** The right face was found. */
export const FOUND_MS = 900;
/** The charm is lifted, then its game begins. */
export const CHOSEN_MS = 650;

/** The first hint: how long somebody may think before Wick helps. null = only when somebody asks. */
export const HELP_MS = { little: 0, classic: 6_000, explorer: null } as const;
/** And after that the charm itself begins to shine, for a child that cannot read. */
export const GLOW_MS = { little: 2_000, classic: null, explorer: null } as const;
