/** Who can get a present, a trade or a question: the own family first, then friends of other families. */
import type { AvatarLook, FamilyInfo, FriendInfo } from '@game/core';

export interface Person {
  playerId: string;
  /** The English pair that is stored. People see t.nickname(nickname). */
  nickname: string;
  avatar: AvatarLook;
  family: boolean;
}

/** Everybody once and without me. The server names the family among the friends as well: here it does not matter. */
export function peopleOf(
  family: Pick<FamilyInfo, 'members'> | null,
  me: string | null,
  friends: readonly FriendInfo[],
): Person[] {
  const people = new Map<string, Person>();
  const add = ({ playerId, nickname, avatar }: Omit<Person, 'family'>, isFamily: boolean): void => {
    if (playerId !== me && !people.has(playerId))
      people.set(playerId, { playerId, nickname, avatar, family: isFamily });
  };
  for (const member of family?.members ?? []) add(member, true);
  for (const friend of friends) if (!friend.family && friend.status === 'friend') add(friend, false);
  return [...people.values()];
}
