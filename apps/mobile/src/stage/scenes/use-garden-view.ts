/** Camera of the garden: the whole meadow, or one friend or pot from close by. Follows a friend that walks. */
import type { Pot } from '@game/core';
import { useEffect, useMemo, useState } from 'react';
import { castMember } from '../actors/cast.ts';
import type { Limits } from '../camera/rig.ts';
import { rig } from '../camera/rig.ts';
import type { Shot } from '../camera/shots.ts';
import { loop } from '../loop.ts';
import type { Garden } from './garden-places.ts';
import { away, POT } from './garden-places.ts';
import type { Obstacle, Size } from './garden-view.ts';
import { BLOOM, CLOSE_SHARE, closeUp, FACE, FOV, freeView, wholeGarden } from './garden-view.ts';
import { useFit, useFrameSize, useShot } from './use-shot.ts';

/** The buttons of the screen lie below the pots: whoever has looked around gets the picture back in which they fit. A chat of two friends is over by then. */
const WIDE: Limits = { yaw: 60, pitch: [10, 50], zoom: [0.35, 1.15], returns: 8 };
const NEAR: Limits = { yaw: 45, pitch: [6, 45], zoom: [0.7, 1.8] };
const POT_PITCH = 18;

/** Uid of the friend, or number of the pot, that `focus` means. */
export function lookedAt(focus: string | undefined, pots: readonly Pot[]): { uid: string | null; pot: number } {
  const pot = pots.findIndex(({ id }) => focus === `pot-${id}`);
  return { uid: focus && !focus.startsWith('pot-') ? focus : null, pot };
}

/** Answers how far away the camera stands. `size` = of the friend that we look at. */
export function useGardenView(
  focus: string | undefined,
  size: Size | undefined,
  pots: readonly Pot[],
  garden: Garden,
  others: (uid: string) => readonly Obstacle[],
): number {
  const { uid, pot } = lookedAt(focus, pots);
  const { screen, margins } = useFrameSize();
  const whole = useMemo(() => wholeGarden(garden, screen, margins), [garden, screen, margins]);
  const { tall, wide } = size ?? BLOOM;
  const { width, height } = closeUp({ tall, wide });
  const near = useFit(width, height, FOV, CLOSE_SHARE);
  /** Stays until the view of the next friend is known: between two friends the camera must not start for the whole meadow. */
  const [friend, setFriend] = useState<Shot | null>(null);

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
      const view = freeView({ x, z }, { tall, wide }, others(uid), near, screen, margins);
      setFriend({ target: [x, tall * FACE + raised, z], ...view, distance: near, fov: FOV });
    });
  }, [uid, garden, others, tall, wide, near, screen, margins]);

  const at = garden.pots[pot];
  const shot: Shot = at
    ? { target: [at.x, 0.5, at.z], yaw: 0, pitch: POT_PITCH, distance: near, fov: FOV }
    : (uid && friend) || whole;
  useShot(shot, WIDE);
  const close = at !== undefined || uid !== null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: everybody is seen from a side of their own, not from where a finger has turned the last picture
  useEffect(() => rig.allow(close ? NEAR : WIDE), [close, focus]);
  return shot.distance;
}
