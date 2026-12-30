/** Which things of the globe are built around the player, and which of them are so near that one can see them move. Pure. */
import type { PropPlacement } from '@game/globe';

/** Behind this they are in the fog. */
const SEEN_M = 125;
/** A yarn ball is a dot on the screen long before an armchair is one. So there may be more small things around for the same work. */
const sightOf = (size: number): number => Math.min(SEEN_M, 25 + 24 * size);
/** A lamp that sways is a few pixels wide from here on. */
export const MOVES_M = 55;

export interface Nearby {
  /** Places in the list of all things, always in the same order: React keeps what stays. */
  seen: number[];
  moving: number[];
}

/** x = east, z = south, in metres. most = as many as the phone can do. */
export function nearby(props: readonly PropPlacement[], { x, z }: { x: number; z: number }, most: number): Nearby {
  const around = props
    .map((prop, i) => ({ i, away: Math.hypot(prop.pos.x - x, -prop.pos.y - z), sight: sightOf(prop.size) }))
    .filter(({ away, sight }) => away < sight)
    .sort((a, b) => a.away - b.away)
    .slice(0, most);
  const within = (metres: number): number[] =>
    around
      .filter(({ away }) => away < metres)
      .map(({ i }) => i)
      .sort((a, b) => a - b);
  return { seen: within(SEEN_M), moving: within(MOVES_M) };
}
