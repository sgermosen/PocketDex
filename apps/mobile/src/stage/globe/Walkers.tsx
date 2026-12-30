/** The keeper who does what the family does outside, the friend that runs along, and the dots of the way ahead. */
import { ViroOmniLight } from '@reactvision/react-viro';
import type { RefObject } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeeperLook, StageCreature } from '../../contracts/stage.ts';
import { useWorld } from '../../state/index.ts';
import type { Actor } from '../actors/Body.tsx';
import { Figure } from '../actors/Figure.tsx';
import type { Pose2 } from '../actors/pilot.ts';
import { cameraNow } from '../camera/now.ts';
import { rig } from '../camera/rig.ts';
import { Swarm } from '../effects/Swarm.tsx';
import { LAMPS } from '../look/groups.ts';
import { loop } from '../loop.ts';
import { seeded } from '../math.ts';
import { stageHeight } from '../scenes/sizes.ts';
import type { Follower, Walk } from './follow.ts';
import { createFollower, yawOfHeading } from './follow.ts';
import { walkSound } from './sound.ts';
import { dotsAlong } from './trail.ts';

export const KEEPER_M = 3.3;
const BUDDY_M = 2.1;
/** Length of the invisible leash: closer than this the buddy does what it likes. */
const LEASH_M = 4.2;
const BESIDE_M = 2.9;
type Ground = (x: number, z: number) => number;

/** Where the player is in the axes of the stage. */
export const playerSpot = (): Pose2 => {
  const { pos, headingDeg } = useWorld.getState();
  return { x: pos.x, z: -pos.y, yaw: yawOfHeading(headingDeg) };
};

/** From far away the keeper is as big as a church: "you are here". */
const markerSize = (): number => Math.max(1, rig.shot.distance / 105);

export function KeeperOutside({ look, follower, ground }: { look: KeeperLook; follower: Follower; ground: Ground }) {
  const [start] = useState(playerSpot);
  const lead = (dt: number): Readonly<Walk> => {
    const goal = playerSpot();
    const walk = follower.step(goal, goal.yaw, dt);
    // from outside of the glass nobody sees a foot
    walkSound.walk(walk.walking && cameraNow.scale >= 1, dt);
    return walk;
  };
  return <Figure keeper={look} height={KEEPER_M} at={start} ground={ground} lead={lead} grow={markerSize} />;
}

export function Buddy({
  creature,
  walker,
  ground,
}: {
  creature: StageCreature;
  walker: RefObject<Readonly<Walk>>;
  ground: Ground;
}) {
  const [start] = useState<Pose2>(() => {
    const { x, z, yaw } = walker.current;
    return { x: x + 2, z: z + 1.6, yaw };
  });
  const [follower] = useState(() => createFollower(start, 0.75));
  const goal = useRef({ x: start.x, z: start.z });
  const [dice] = useState(() => seeded(creature.key));
  const idea = useRef(3);
  const lead = (dt: number): Readonly<Walk> => {
    const { x, z } = walker.current;
    const { now } = follower;
    const [dx, dz] = [x - now.x, z - now.z];
    const away = Math.hypot(dx, dz);
    if (away > LEASH_M || (now.walking && away > BESIDE_M))
      goal.current = { x: x - (dx / away) * BESIDE_M, z: z - (dz / away) * BESIDE_M };
    else if (away < 1.3 && !now.walking)
      goal.current = { x: x - (dx / (away || 1)) * BESIDE_M, z: z - (dz / (away || 1)) * BESIDE_M };
    return follower.step(goal.current, (Math.atan2(dx, dz) * 180) / Math.PI, dt);
  };
  const drive = (_pilot: unknown, dt: number, _time: number, actor: Actor | null): void => {
    if (follower.now.walking) return;
    idea.current -= dt;
    if (idea.current > 0) return;
    idea.current = 5 + dice() * 7;
    if (dice() < 0.4) actor?.hop();
    else actor?.once(dice() < 0.5 ? 'happy' : 'wave');
  };
  return (
    <Figure
      creature={creature}
      height={BUDDY_M * stageHeight(creature)}
      at={start}
      ground={ground}
      lead={lead}
      drive={drive}
    />
  );
}

const DOTS = 34;
const DOT_EVERY_M = 2.6;
/** The way to the place that was tapped. */
export function Way({ ground, color }: { ground: Ground; color: string }) {
  const dots = useRef<Array<{ x: number; y: number }>>([]);
  const seen = useRef<readonly number[]>([]);
  const colors = useMemo(() => Array.from({ length: DOTS }, () => color), [color]);
  return (
    <Swarm
      key={color}
      sprite="dot"
      blend="cover"
      colors={colors}
      turned={[-90, 0, 0]}
      move={(i, time) => {
        if (i === 0) {
          const { route } = useWorld.getState();
          if (route !== seen.current) {
            seen.current = route;
            dots.current = dotsAlong(route, DOT_EVERY_M, DOTS);
          }
        }
        const dot = dots.current[i];
        if (!dot) return null;
        const last = i === dots.current.length - 1;
        return {
          at: [dot.x, ground(dot.x, -dot.y) + 0.09, -dot.y],
          width: (last ? 1.5 : 0.75) * (1 + 0.14 * Math.sin(time * 5 - i * 0.7)),
        };
      }}
    />
  );
}

/** Light of the lantern in the keeper's hand. It moves a few times a second: a soft light has no edge that could jump. */
export function LanternLight({
  walker,
  ground,
  strength,
}: {
  walker: RefObject<Readonly<Walk>>;
  ground: Ground;
  strength: number;
}) {
  const [at, setAt] = useState<[number, number, number]>([0, 3, 0]);
  useEffect(() => {
    let next = 0;
    return loop.onFrame(({ time }) => {
      if (time < next || cameraNow.scale < 1) return;
      next = time + 0.12;
      const { x, z } = walker.current;
      setAt((old) => (Math.hypot(old[0] - x, old[2] - z) < 0.12 ? old : [x, ground(x, z) + 2.6, z]));
    });
  }, [walker, ground]);
  return (
    <ViroOmniLight
      position={at}
      color="#ffa552"
      intensity={strength}
      attenuationStartDistance={3}
      attenuationEndDistance={24}
      influenceBitMask={LAMPS}
    />
  );
}
