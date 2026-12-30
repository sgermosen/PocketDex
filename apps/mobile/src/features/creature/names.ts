/** Names that a family can give. Nobody types one: a word of a child would be the only free text of the whole game. */

/** The names of one language. They are one text, so that a translator sees them together. */
export const namesOf = (text: string): string[] =>
  text
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);

/** What the dice says: any name except the one that is already there. */
export function surprise(names: readonly string[], current: string, seed: number): string {
  const others = names.filter((name) => name !== current);
  return others[Math.abs(Math.trunc(seed)) % others.length] ?? current;
}
