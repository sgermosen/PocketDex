/** Everybody who lives in the garden. */
import type { Creature } from '@game/core';
import { useMemo } from 'react';
import { Figure } from '../actors/Figure.tsx';
import { placesFor, SPOTS } from './garden-places.ts';
import { stageHeight } from './sizes.ts';

export const FRIEND_M = 0.62;

export function GardenFriends({ friends, buddy }: { friends: readonly Creature[]; buddy: string | null }) {
  const places = useMemo(
    () =>
      placesFor(
        friends.map(({ uid }) => uid),
        buddy ?? undefined,
      ),
    [friends, buddy],
  );
  return (
    <>
      {friends.map(({ uid, speciesId, prismatic, size }) => {
        const creature = { key: uid, speciesId, prismatic, size };
        const spot = places.get(uid) ?? 0;
        return (
          <Figure
            key={uid}
            creature={creature}
            height={FRIEND_M * stageHeight(creature)}
            at={SPOTS[spot]!}
            waits={spot < 6}
          />
        );
      })}
    </>
  );
}
