/** Who can be seen in the garden today. A family may have hundreds of friends, and everybody gets a turn. Pure. */
import type { Creature, Daypart, PlayerState, Species } from '@game/core';
import { hash32 } from '@game/core';

type Home = Pick<PlayerState, 'creatures' | 'buddy' | 'team'>;
const NEWEST = 3;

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
  for (const uid of [focus, buddy, ...team]) if (uid && creatures[uid]) wanted.add(uid);
  for (const friend of all) if (friend.favourite) wanted.add(friend.uid);
  for (const friend of [...newest, ...others]) wanted.add(friend.uid);
  return [...wanted]
    .slice(0, count)
    .map((uid) => creatures[uid]!)
    .sort((a, b) => a.metAt - b.metAt || (a.uid < b.uid ? -1 : 1));
}

/** Some stay up a little longer. */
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
