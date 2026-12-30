/** Parcels: what is in the bag to give, how a finger shakes, how the paper opens. Nothing here knows React. */
import type { GameContent, GiftInfo, ItemDef, PlayerState } from '@game/core';
import { BALANCE, EMOTES } from '@game/core';

export interface Treat {
  item: ItemDef;
  count: number;
}
/** What is there, most first: nobody gives the last one away by accident. */
export const treatsOf = (content: Pick<GameContent, 'items'>, bag: PlayerState['bag']): Treat[] =>
  content.items
    .filter(({ kind }) => kind === 'treat')
    .map((item) => ({ item, count: bag[item.id] ?? 0 }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count);

const PICTURES: ReadonlySet<string> = new Set(EMOTES);
/**
 * Oldest first, and without those that this phone has opened or put away: the list of the server may be older than that. A parcel with a picture
 * of a newer game stays with the server until this phone knows it: opened now, nobody would ever see what it says.
 */
export const lyingThere = (parcels: readonly GiftInfo[], away: ReadonlySet<string>): GiftInfo[] =>
  parcels.filter(({ id, emote }) => PICTURES.has(emote) && !away.has(id)).sort((a, b) => a.createdAt - b.createdAt);

// ---------------------------------------------------------------- shaking

/** Less than this is a finger that trembles. */
const TURN = 30;
export interface Shake {
  /** The furthest place of the finger on its way in this direction. */
  edge: number;
  way: -1 | 0 | 1;
  turns: number;
}
export const STILL: Shake = { edge: 0, way: 0, turns: 0 };

/** x = how far the finger is from where it came down. Counts how often it turned round. */
export function shake(state: Shake, x: number): Shake {
  'worklet';
  const { edge, way, turns } = state;
  const step = x - edge;
  if (way !== 0 && step * way >= 0) return { edge: x, way, turns };
  if (Math.abs(step) < TURN) return state;
  return { edge: x, way: step > 0 ? 1 : -1, turns: way === 0 ? turns : turns + 1 };
}

// ---------------------------------------------------------------- opening

/**
 * closed -> loose (the bow is gone, the server is asked) -> ready (it has answered) -> open.
 * wait = shaken twice, and the answer is not there yet.
 */
export type Opening = 'closed' | 'loose' | 'ready' | 'wait' | 'open';
export function opening(state: Opening, action: 'shake' | 'answer' | 'problem'): Opening {
  if (state === 'open') return state;
  switch (action) {
    case 'shake':
      return state === 'closed' ? 'loose' : state === 'loose' ? 'wait' : state === 'ready' ? 'open' : state;
    case 'answer':
      return state === 'wait' ? 'open' : state === 'loose' ? 'ready' : state;
    case 'problem':
      return 'closed';
  }
}

// ---------------------------------------------------------------- giving

export const limitPerDay = BALANCE.limits.giftsPerDay;
/** Who got a parcel from this phone today. The server decides, this only says it before somebody has packed for nothing. */
export interface Given {
  /** One page for each player and day. */
  page: string;
  to: readonly string[];
}
export const NOTHING_GIVEN: Given = { page: '', to: [] };
export const giveTo = (given: Given, page: string, to: string): Given => ({
  page,
  to: [...(given.page === page ? given.to : []), to],
});
export const hadEnough = (given: Given, page: string, to: string): boolean =>
  given.page === page && (given.to.includes(to) || given.to.length >= limitPerDay);
