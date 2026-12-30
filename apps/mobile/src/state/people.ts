/** The people around a player: import { peopleOf, useFriends } from '../../state/people.ts'. */
import type { FriendInfo } from '@game/core';
import { services } from '../services/index.ts';
import type { Loaded } from './loaded.ts';
import { createLoaded } from './loaded.ts';
import { useLoaded } from './use-loaded.ts';

export type { Person } from './people-of.ts';
export { peopleOf } from './people-of.ts';

/** One list for all screens, so that the second one shows it at once. */
const friends = createLoaded<readonly FriendInfo[]>([], () => services.net.call('GET /v1/friends'));

export interface Friends extends Pick<Loaded<unknown>, 'state' | 'error'> {
  /** Everybody whom the server names: the own family too, and questions that are still open. */
  friends: readonly FriendInfo[];
  again(): void;
}

/** A guest has no friends yet: ready and empty. */
export function useFriends(): Friends {
  const { value, ...rest } = useLoaded(friends, 'friend');
  return { friends: value, ...rest };
}
