/** A length that a child can see in its head: "as long as 14 buses". Only a picture in words, no rule knows these numbers. */

/** Metres. A giraffe is measured from the ground to its horns. */
const LENGTHS = { giraffe: 5, elephant: 6, bus: 12, whale: 25, pitch: 105 } as const;
export type Length = keyof typeof LENGTHS;
/** Two buses surprise nobody. More than twenty cannot be counted any more, and children do count them. */
const FEWEST = 3;
export const MOST = 20;

/** turn: any whole number, so that two walks of the same length are not always compared with the same thing. null = too short. */
export function longAs(metres: number, turn = 0): { of: Length; count: number } | null {
  const all = (Object.keys(LENGTHS) as Length[]).map((of) => ({ of, count: Math.round(metres / LENGTHS[of]) }));
  const fitting = all.filter(({ count }) => count >= FEWEST && count <= MOST);
  if (fitting.length) return fitting[Math.abs(Math.trunc(turn)) % fitting.length]!;
  const longest = all[all.length - 1]!;
  return longest.count > MOST ? longest : null;
}
