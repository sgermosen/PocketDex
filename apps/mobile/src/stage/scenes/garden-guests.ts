/** Who can be seen in the garden today, and how they come and go. A family may have hundreds of friends, everybody gets a turn. Pure. */
import type { Creature, Daypart, GameContent, PlayerState, Species } from '@game/core';
import { hash32 } from '@game/core';

type Home = Pick<PlayerState, 'creatures' | 'buddy' | 'team'>;
const NEWEST = 3;

/** Whoever this version of the game does not know is not shown, and nothing happens to it: the same rule as in the list of everybody. */
export const knownOf = (
  creatures: PlayerState['creatures'],
  { speciesById }: Pick<GameContent, 'speciesById'>,
): PlayerState['creatures'] =>
  Object.fromEntries(Object.entries(creatures).filter(([, { speciesId }]) => speciesById.has(speciesId)));

/**
 * At most `count` friends: the one we look at, the buddy, the team, the favourites and the newest ones are always there. The others take
 * turns from day to day. The oldest friend comes first, so that a new day moves as few as possible.
 */
export function guestsOf({ creatures, buddy, team }: Home, count: number, day: string, focus?: string): Creature[] {
  const all = Object.values(creatures);
  const newest = [...all].sort((a, b) => b.metAt - a.metAt || (a.uid < b.uid ? 1 : -1)).slice(0, NEWEST);
  const turn = new Map(all.map(({ uid }) => [uid, hash32(day, uid)]));
  const others = [...all].sort((a, b) => turn.get(a.uid)! - turn.get(b.uid)!);
  const wanted = new Set<string>();
  // the very newest one before all favourites: perhaps it is just climbing out of its pot
  for (const uid of [focus, buddy, ...team, newest[0]?.uid]) if (uid && creatures[uid]) wanted.add(uid);
  for (const friend of all) if (friend.favourite) wanted.add(friend.uid);
  for (const friend of [...newest, ...others]) wanted.add(friend.uid);
  return [...wanted]
    .slice(0, count)
    .map((uid) => creatures[uid]!)
    .sort((a, b) => a.metAt - b.metAt || (a.uid < b.uid ? -1 : 1));
}

export interface Guest {
  friend: Creature;
  /** here = was there before us. aside = walks in. A number = climbs out of the pot with this id. */
  comes: 'here' | 'aside' | number;
  /** Is on its way out. */
  leaves: boolean;
}
export const atHome = (friends: readonly Creature[]): Guest[] =>
  friends.map((friend) => ({ friend, comes: 'here', leaves: false }));

/** The guests after a change. `opened` = pots that have become empty since then: whoever is new and grew from a seed was in there. */
export function changed(before: readonly Guest[], friends: readonly Creature[], opened: readonly number[]): Guest[] {
  const known = new Set(before.map(({ friend }) => friend.uid));
  const now = new Map(friends.map((friend) => [friend.uid, friend]));
  const pots = [...opened];
  const stay = before.map((guest): Guest => {
    const friend = now.get(guest.friend.uid);
    return friend ? { ...guest, friend, leaves: false } : { ...guest, leaves: true };
  });
  const fresh = friends
    .filter(({ uid }) => !known.has(uid))
    .map(
      (friend): Guest => ({
        friend,
        comes: (friend.origin === 'seed' ? pots.shift() : undefined) ?? 'aside',
        leaves: false,
      }),
    );
  return [...stay, ...fresh];
}

/** Every sixth one stays up a little longer. */
const NIGHT_OWLS = 6;
/** Who sleeps at this time of the day. Friends of the night are awake when all others sleep, and the other way round. */
export function sleepsAt(
  part: Daypart,
  species: Pick<Species, 'daypart'> | undefined,
  uid: string,
  day: string,
): boolean {
  const ofTheNight = species?.daypart === 'night';
  if (part === 'night') return !ofTheNight && hash32('awake', day, uid) % NIGHT_OWLS !== 0;
  return part === 'day' && ofTheNight;
}
