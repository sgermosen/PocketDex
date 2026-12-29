/** One friend in the garden: stands there, walks in, climbs out of a dream pot, or says goodbye. */
import { useEffect, useRef, useState } from 'react';
import type { StageCreature } from '../../contracts/stage.ts';
import { speciesOf } from '../actors/Creature.tsx';
import { castMember } from '../actors/cast.ts';
import { Figure } from '../actors/Figure.tsx';
import type { Pose2 } from '../actors/pilot.ts';
import { burst } from '../effects/Effects.tsx';
import { TRUE_COLOURS } from '../effects/recipes.ts';
import { useModel } from '../files/models.ts';
import { loop } from '../loop.ts';
import { pop, smooth } from '../math.ts';
import { createRamp, createTimeline } from '../timeline.ts';
import type { Guest } from './garden-guests.ts';
import { POT } from './garden-places.ts';
import { stageHeight } from './sizes.ts';

/** Metres. They are the stars of this place: the pots reach up to their eyes, the stall is only twice as tall. */
const FRIEND_M = 0.74;
export const friendHeight = (creature: Pick<StageCreature, 'size'>): number =>
  FRIEND_M * stageHeight(creature as StageCreature);

/** A model that never comes must not keep anybody invisible. */
const PATIENCE_S = 12;
const SMALLEST = 0.001;

interface Props {
  guest: Guest;
  /** Where it stands when everybody is there. */
  home: Pose2;
  /** Where it comes from: the edge of the lawn, or the pot. */
  from: Pose2 | null;
  /** Where it goes when it leaves. */
  gate: Pose2;
  sleeps: boolean;
  /** The curtain waits for it. */
  first: boolean;
  onGone(uid: string): void;
}

export function GardenFriend({ guest, home, from, gate, sleeps, first, onGone }: Props) {
  const { uid, speciesId, prismatic, size } = guest.friend;
  const creature: StageCreature = { key: uid, speciesId, prismatic, size };
  const height = friendHeight(creature);
  const hatches = typeof guest.comes === 'number';
  const onThePhone = useModel(speciesId) !== null;
  const waits = first && !from;
  const [seen] = useState(() => createRamp(0));
  const [show] = useState(createTimeline);
  const [out, setOut] = useState(!from);
  const shown = useRef(false);

  const appear = (): void => {
    if (shown.current) return;
    shown.current = true;
    seen.go(1, hatches ? 0.55 : waits ? 0.15 : 0.5);
    if (!from) return;
    if (!hatches) return setOut(true);
    const tint = speciesOf(speciesId)?.tint;
    burst({ recipe: TRUE_COLOURS, at: [from.x, POT.rim, from.z], height: height * 0.9, ...(tint ? { tint } : {}) });
    show.play([
      [0.55, () => castMember(uid)?.actor()?.once('happy')],
      [1.5, () => setOut(true)],
      [1.6, () => castMember(uid)?.actor()?.hop()],
    ]);
  };
  const latest = useRef(appear);
  useEffect(() => {
    latest.current = appear;
  });
  // an egg stands there as long as the model is not on this phone
  useEffect(() => {
    if (!onThePhone) latest.current();
  }, [onThePhone]);

  const { leaves } = guest;
  useEffect(() => {
    let left = PATIENCE_S;
    let fading = false;
    return loop.onFrame(({ dt }) => {
      seen.step(dt);
      show.step(dt);
      if (left > 0) {
        left -= dt;
        if (left <= 0) latest.current();
      }
      if (!leaves) return;
      const at = castMember(uid)?.pilot.at;
      if (!fading && at && Math.hypot(at.x - gate.x, at.z - gate.z) < 0.7) {
        fading = true;
        seen.go(0, 0.8);
      } else if (fading && seen.value === 0) {
        fading = false;
        onGone(uid);
      }
    });
  }, [uid, leaves, gate.x, gate.z, seen, show, onGone]);

  return (
    <Figure
      creature={creature}
      height={height}
      at={leaves ? gate : out ? home : (from ?? home)}
      {...(from ? { from } : {})}
      {...(hatches && from
        ? { ground: (x, z) => POT.rim * smooth(0.52, 0.16, Math.hypot(x - from.x, z - from.z)) }
        : {})}
      {...(leaves ? { tap: null } : {})}
      clip={sleeps ? 'sleep' : 'idle'}
      grow={() => Math.max(SMALLEST, hatches ? pop(seen.value) : seen.value)}
      waits={waits}
      onReady={() => latest.current()}
    />
  );
}
