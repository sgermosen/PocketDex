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

export interface Placed extends Guest {
  /** Where it stands at first. Later garden-life.ts sends it about. */
  home: Pose2;
  /** Walks in from here. */
  from: Pose2 | null;
  /** Where it goes when it leaves. */
  gate: Pose2 | null;
  /** The curtain waits for it. */
  waits: boolean;
}

/** The light of true colours, without the Mist: nobody was ever sad in a dream pot. */
const HATCH = TRUE_COLOURS.filter(({ sprite }) => sprite !== 'puff');
/** A model that never comes must not keep anybody invisible. */
const PATIENCE_S = 12;
const SMALLEST = 0.001;

export function GardenFriend({
  guest: { friend, comes, leaves, home, from, gate, waits },
  sleeps,
  onGone,
}: {
  guest: Placed;
  sleeps: boolean;
  onGone(uid: string): void;
}) {
  const { uid, speciesId, prismatic, size } = friend;
  const creature: StageCreature = { key: uid, speciesId, prismatic, size };
  const height = friendHeight(creature);
  const hatches = typeof comes === 'number';
  const onThePhone = useModel(speciesId) !== null;
  const [seen] = useState(() => createRamp(0));
  const [show] = useState(createTimeline);
  const [out, setOut] = useState(!from);
  const shown = useRef(false);

  const appear = (): void => {
    if (shown.current) return;
    shown.current = true;
    seen.go(1, hatches ? 0.55 : waits ? 0.15 : 0.5);
    setOut(true);
    if (!hatches) return;
    const tint = speciesOf(speciesId)?.tint;
    burst({ recipe: HATCH, at: [home.x, POT.rim, home.z], height: height * 0.9, ...(tint ? { tint } : {}) });
    show.play([[0.55, () => castMember(uid)?.actor()?.once('happy')]]);
  };
  const latest = useRef(appear);
  useEffect(() => {
    latest.current = appear;
  });
  // an egg stands there as long as the model is not on this phone
  useEffect(() => {
    if (!onThePhone) latest.current();
  }, [onThePhone]);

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
      if (!leaves || !gate) return;
      const at = castMember(uid)?.pilot.at;
      if (!fading && at && Math.hypot(at.x - gate.x, at.z - gate.z) < 0.7) {
        fading = true;
        seen.go(0, 0.8);
      } else if (fading && seen.value === 0) {
        fading = false;
        onGone(uid);
      }
    });
  }, [uid, leaves, gate, seen, show, onGone]);

  return (
    <Figure
      creature={creature}
      height={height}
      at={leaves && gate ? gate : out ? home : (from ?? home)}
      {...(from ? { from } : {})}
      {...(hatches ? { ground: (x, z) => POT.earth * smooth(0.52, 0.16, Math.hypot(x - home.x, z - home.z)) } : {})}
      {...(leaves ? { tap: null } : {})}
      clip={sleeps ? 'sleep' : 'idle'}
      grow={() => Math.max(SMALLEST, hatches ? pop(seen.value) : seen.value)}
      waits={waits}
      onReady={() => latest.current()}
    />
  );
}
