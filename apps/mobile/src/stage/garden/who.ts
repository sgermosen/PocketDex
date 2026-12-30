/** Who is in the garden today? A meadow full of friends, but never so many that nobody is seen. Pure. */
import type { Creature } from '@game/core';
import { seeded } from '../math.ts';

export interface Guests {
  /** How many have room. */
  most: number;
  buddy?: string | null | undefined;
  /** Friend that a screen wants to show: it is always there. */
  focus?: string | undefined;
  /** Changes once a day, so that everybody gets their turn. */
  day: number;
}

export function whoIsHere(creatures: readonly Creature[], { most, buddy, focus, day }: Guests): Creature[] {
  const rank = (friend: Creature): number => {
    if (friend.uid === buddy) return -3;
    if (friend.uid === focus) return -2;
    const turn = seeded(`${day}:${friend.uid}`)();
    return friend.favourite ? turn - 1 : turn;
  };
  return creatures
    .map((friend) => ({ friend, rank: rank(friend) }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, most)
    .map(({ friend }) => friend)
    .sort((a, b) => (a.uid < b.uid ? -1 : 1));
}
