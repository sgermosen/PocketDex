/** Camera of the garden: the whole meadow, or one friend or pot from close by. Follows a friend that walks. */
import type { Pot } from '@game/core';
import { useEffect, useState } from 'react';
import { castMember } from '../actors/cast.ts';
import type { Limits } from '../camera/rig.ts';
import { rig } from '../camera/rig.ts';
import type { Shot } from '../camera/shots.ts';
import { loop } from '../loop.ts';
import type { Obstacle } from './garden-places.ts';
import { freeSide, potPlace } from './garden-places.ts';
import { useFit, useShot } from './use-shot.ts';

export const FOV = 42;
/** The whole garden: metres that have to fit into the free part of the picture. */
export const WHOLE = { width: 4.55, height: 4.75, share: 0.97, target: [0, 0.5, -0.62], pitch: 25 } as const;
const WIDE: Limits = { yaw: 60, pitch: [10, 50], zoom: [0.35, 1.15] };
const NEAR: Limits = { yaw: 45, pitch: [6, 40], zoom: [0.6, 1.5] };
const NEAR_PITCH = 15;

/** Uid of the friend, or number of the pot, that `focus` means. */
export function lookedAt(focus: string | undefined, pots: readonly Pot[]): { uid: string | null; pot: number } {
  const pot = pots.findIndex(({ id }) => focus === `pot-${id}`);
  return { uid: focus && !focus.startsWith('pot-') ? focus : null, pot };
}

/** Answers how far away the camera stands. */
export function useGardenView(
  focus: string | undefined,
  pots: readonly Pot[],
  others: (uid: string) => readonly Obstacle[],
): number {
  const { uid, pot } = lookedAt(focus, pots);
  const whole = useFit(WHOLE.width, WHOLE.height, FOV, WHOLE.share);
  const near = useFit(2, 1.75, FOV, 0.8);
  const [friend, setFriend] = useState<{ uid: string; x: number; y: number; z: number; yaw: number } | null>(null);

  useEffect(() => {
    if (!uid) return setFriend(null);
    let last = '';
    return loop.onFrame(() => {
      const member = castMember(uid);
      if (!member) return;
      const { x, z } = member.pilot.goal;
      const place = `${x.toFixed(2)},${z.toFixed(2)}`;
      if (place === last) return;
      last = place;
      setFriend({ uid, x, y: 0.46, z, yaw: freeSide({ x, z }, 0.7, others(uid), NEAR_PITCH) });
    });
  }, [uid, others]);

  const at = pot >= 0 ? potPlace(pot, pots.length) : null;
  const shot: Shot = at
    ? { target: [at.x, 0.5, at.z], yaw: 0, pitch: 18, distance: near, fov: FOV }
    : friend && friend.uid === uid
      ? { target: [friend.x, friend.y, friend.z], yaw: friend.yaw, pitch: NEAR_PITCH, distance: near, fov: FOV }
      : { target: [...WHOLE.target], yaw: 0, pitch: WHOLE.pitch, distance: whole, fov: FOV };
  useShot(shot, WIDE);
  const close = at !== null || uid !== null;
  useEffect(() => rig.allow(close ? NEAR : WIDE), [close]);
  return shot.distance;
}
