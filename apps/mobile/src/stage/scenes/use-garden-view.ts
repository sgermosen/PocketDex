/** Camera of the garden: the whole meadow, or one friend or pot from close by. Follows a friend that walks. */
import type { Pot } from '@game/core';
import { useEffect, useMemo, useState } from 'react';
import { castMember } from '../actors/cast.ts';
import type { Limits } from '../camera/rig.ts';
import { rig } from '../camera/rig.ts';
import type { Shot } from '../camera/shots.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import type { Garden } from './garden-places.ts';
import { away, POT } from './garden-places.ts';
import type { Obstacle } from './garden-view.ts';
import { FOV, freeView, wholeGarden } from './garden-view.ts';
import { useFit, useFrameSize, useShot } from './use-shot.ts';

const WIDE: Limits = { yaw: 60, pitch: [10, 50], zoom: [0.35, 1.15] };
const NEAR: Limits = { yaw: 45, pitch: [6, 40], zoom: [0.6, 1.5] };
const POT_PITCH = 18;
/** We look at its face, not at its feet. */
const FACE_M = 0.46;

/** Uid of the friend, or number of the pot, that `focus` means. */
export function lookedAt(focus: string | undefined, pots: readonly Pot[]): { uid: string | null; pot: number } {
  const pot = pots.findIndex(({ id }) => focus === `pot-${id}`);
  return { uid: focus && !focus.startsWith('pot-') ? focus : null, pot };
}

/** Answers how far away the camera stands. */
export function useGardenView(
  focus: string | undefined,
  pots: readonly Pot[],
  garden: Garden,
  others: (uid: string) => readonly Obstacle[],
): number {
  const { uid, pot } = lookedAt(focus, pots);
  const { screen, margins } = useFrameSize();
  const whole = useMemo(() => wholeGarden(garden, screen, margins), [garden, screen, margins]);
  const near = useFit(1.6, 1.45, FOV, 0.85);
  const [friend, setFriend] = useState<{ uid: string; target: V3; yaw: number; pitch: number } | null>(null);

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
      const raised = garden.pots.some((at) => away(at, { x, z }) < 0.2) ? POT.earth : 0;
      setFriend({ uid, target: [x, FACE_M + raised, z], ...freeView({ x, z }, 0.7, others(uid)) });
    });
  }, [uid, garden, others]);

  const at = garden.pots[pot];
  const shot: Shot = at
    ? { target: [at.x, 0.5, at.z], yaw: 0, pitch: POT_PITCH, distance: near, fov: FOV }
    : friend && friend.uid === uid
      ? { target: friend.target, yaw: friend.yaw, pitch: friend.pitch, distance: near, fov: FOV }
      : whole;
  useShot(shot, WIDE);
  const close = at !== undefined || uid !== null;
  useEffect(() => rig.allow(close ? NEAR : WIDE), [close]);
  return shot.distance;
}
