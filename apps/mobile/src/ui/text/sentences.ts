/** The lines of a card in one go, for somebody who listens. A headline has no full stop, but a voice needs a breath there. */
export const toSay = (...lines: ReadonlyArray<string | undefined>): string =>
  lines
    .filter((line) => line?.trim())
    .map((line) => (/[.!?…:]["'»”’)]?$/.test(line!) ? line : `${line}.`))
    .join(' ');

/** The same for a list: a goal, how far it is, and what it brings. */
export const inSentences = (parts: ReadonlyArray<string | undefined>): string => toSay(...parts);
