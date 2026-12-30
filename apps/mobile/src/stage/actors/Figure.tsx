/** A creature or the keeper with a place on stage. Give it another place and it walks there; touch it and it hops. */
import { ViroNode } from '@reactvision/react-viro';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeeperLook, StageCreature, StageTap } from '../../contracts/stage.ts';
import { cameraNow } from '../camera/now.ts';
import { director } from '../director.ts';
import type { MaterialName } from '../look/materials.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { place, size, turn } from '../place.ts';
import { useTarget } from '../targets.ts';
import { arrivals, KEEPER, nameOf } from './arrivals.ts';
import type { Actor } from './Body.tsx';
import { Creature } from './Creature.tsx';
import { join } from './cast.ts';
import type { Clip } from './clips.ts';
import { Keeper } from './Keeper.tsx';
import type { Pilot, Pose2 } from './pilot.ts';
import { createPilot } from './pilot.ts';

export type Who = { creature: StageCreature; keeper?: never } | { keeper: KeeperLook; creature?: never };

export type FigureProps = Who & {
  height: number;
  at: Pose2;
  /** Comes in from here instead of standing there from the beginning. */
  from?: Pose2;
  /** Height of the podium on which the whole figure stands: effects and touches happen up there. */
  raised?: number;
  /** Height of the ground, for sets with hills or seats. */
  ground?: (x: number, z: number) => number;
  /** Metres per second. */
  speed?: number;
  clip?: Clip;
  material?: MaterialName;
  /** What a touch means. null = cannot be touched. */
  tap?: StageTap | null;
  /** The set gives it ideas, frame by frame: where to go, what to do. */
  drive?: (pilot: Pilot, dt: number, time: number, actor: Actor | null) => void;
  /** Somebody else decides about every step: a real person who walks outside. */
  lead?: (dt: number, time: number) => Readonly<Pose2 & { walking: boolean }>;
  /** Grows and shrinks at its place: the only way to find somebody on a whole globe. */
  grow?: () => number;
  shadow?: boolean;
  waits?: boolean;
  onReady?: () => void;
};
const level = (): number => 0;

export function Figure({
  creature,
  keeper,
  height,
  at,
  from,
  raised = 0,
  ground = level,
  speed,
  clip,
  material,
  tap,
  drive,
  lead,
  grow,
  shadow,
  waits = true,
  onReady,
}: FigureProps) {
  const key = creature?.key ?? KEEPER;
  const root = useRef<ViroNode>(null);
  const actor = useRef<Actor | null>(null);
  const pace = speed ?? height * 0.9;
  const [pilot] = useState(() => createPilot(from ?? at, { speed: pace, turn: 320 }));
  const latest = useRef({ drive, lead, grow, ground, clip });
  useEffect(() => {
    latest.current = { drive, lead, grow, ground, clip };
  });
  // the loop moves the node: React must not put it back when something else changes
  const [start] = useState<{ position: V3; rotation: V3 }>(() => {
    const first = from ?? at;
    return { position: [first.x, ground(first.x, first.z), first.z], rotation: [0, first.yaw, 0] };
  });
  const { x, z, yaw } = at;
  useEffect(() => pilot.go({ x, z, yaw }), [pilot, x, z, yaw]);
  const feet = useCallback(
    (): V3 => [pilot.at.x, latest.current.ground(pilot.at.x, pilot.at.z) + raised, pilot.at.z],
    [pilot, raised],
  );
  useEffect(() => join(key, { actor: () => actor.current, pilot, feet }), [key, pilot, feet]);
  useEffect(() => {
    let walked = false;
    let grown = 1;
    return loop.onFrame(({ dt, time }) => {
      const { drive: steer, lead: leader, grow: tall, ground: hill, clip: base } = latest.current;
      steer?.(pilot, dt, time, actor.current);
      const led = leader?.(dt, time);
      if (led) pilot.jump(led);
      const walks = led ? led.walking : pilot.step(dt);
      if (walks !== walked) {
        walked = walks;
        actor.current?.set(walks ? 'walk' : (base ?? 'idle'), true);
      }
      place(root, [pilot.at.x, hill(pilot.at.x, pilot.at.z), pilot.at.z]);
      turn(root, [0, pilot.at.yaw, 0]);
      const now = tall?.() ?? 1;
      if (now !== grown) size(root, [now, now, now]);
      grown = now;
    });
  }, [pilot]);

  const touch: StageTap | null = tap === undefined ? (creature ? { on: 'creature', key } : { on: 'keeper' }) : tap;
  useTarget(() => {
    // whoever holds the whole globe touches its glass, and not the people in its streets
    if (!touch || cameraNow.scale < 1) return null;
    const [fx, fy, fz] = feet();
    return { at: [fx, fy + height * 0.5, fz], radius: height * 0.55, tap: touch, onTap: () => actor.current?.hop() };
  });

  const presence = {
    height,
    feet,
    actor,
    waits,
    clip: clip ?? 'idle',
    ...(material ? { material } : {}),
    ...(shadow === undefined ? {} : { shadow }),
    onReady: () => {
      arrivals.arrived(nameOf(creature), director.store.getState().visit);
      onReady?.();
    },
  };
  return (
    <ViroNode ref={root} position={start.position} rotation={start.rotation}>
      {creature ? <Creature creature={creature} {...presence} /> : <Keeper look={keeper!} {...presence} />}
    </ViroNode>
  );
}
