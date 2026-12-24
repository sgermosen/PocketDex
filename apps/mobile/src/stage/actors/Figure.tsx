/** A creature or the keeper with a place on stage. Give it another place and it walks there; touch it and it hops. */
import { ViroNode } from '@reactvision/react-viro';
import { useEffect, useRef, useState } from 'react';
import type { KeeperLook, StageCreature, StageTap } from '../../contracts/stage.ts';
import type { MaterialName } from '../look/materials.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { place, turn } from '../place.ts';
import { useTarget } from '../targets.ts';
import { join } from './cast.ts';
import type { Clip } from './clips.ts';
import type { Actor } from './Body.tsx';
import { Creature } from './Creature.tsx';
import { Keeper } from './Keeper.tsx';
import type { Pilot, Pose2 } from './pilot.ts';
import { createPilot } from './pilot.ts';

export type Who = { creature: StageCreature; keeper?: never } | { keeper: KeeperLook; creature?: never };
/** The keeper's name in the cast. */
export const KEEPER = 'keeper';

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
  /** The set moves it itself, frame by frame, through this. */
  drive?: (pilot: Pilot, dt: number, time: number, actor: Actor | null) => void;
  shadow?: boolean;
  onReady?: () => void;
};
const level = (): number => 0;

export function Figure({ creature, keeper, height, at, from, raised = 0, ground = level, speed, clip, material, tap, drive, shadow, onReady }: FigureProps) {
  const key = creature?.key ?? KEEPER;
  const root = useRef<ViroNode>(null);
  const actor = useRef<Actor | null>(null);
  const pace = speed ?? height * 0.9;
  const [pilot] = useState(() => createPilot(from ?? at, { speed: pace, turn: 320 }));
  const latest = useRef({ drive, ground, clip });
  useEffect(() => {
    latest.current = { drive, ground, clip };
  });
  // the loop moves the node: React must not put it back when something else changes
  const [start] = useState<{ position: V3; rotation: V3 }>(() => {
    const first = from ?? at;
    return { position: [first.x, ground(first.x, first.z), first.z], rotation: [0, first.yaw, 0] };
  });
  const { x, z, yaw } = at;
  useEffect(() => pilot.go({ x, z, yaw }), [pilot, x, z, yaw]);
  useEffect(() => join(key, { actor: () => actor.current, pilot }), [key, pilot]);

  const feet = (): V3 => [pilot.at.x, latest.current.ground(pilot.at.x, pilot.at.z) + raised, pilot.at.z];
  useEffect(() => {
    let walked = false;
    return loop.onFrame(({ dt, time }) => {
      const { drive: steer, ground: hill, clip: base } = latest.current;
      steer?.(pilot, dt, time, actor.current);
      const walks = pilot.step(dt);
      if (walks !== walked) {
        walked = walks;
        actor.current?.set(walks ? 'walk' : (base ?? 'idle'), true);
      }
      place(root, [pilot.at.x, hill(pilot.at.x, pilot.at.z), pilot.at.z]);
      turn(root, [0, pilot.at.yaw, 0]);
    });
  }, [pilot]);

  const touch: StageTap | null = tap === undefined ? (creature ? { on: 'creature', key } : { on: 'keeper' }) : tap;
  useTarget(() => {
    if (!touch) return null;
    const [fx, fy, fz] = feet();
    return { at: [fx, fy + height * 0.5, fz], radius: height * 0.55, tap: touch, onTap: () => actor.current?.hop() };
  });

  const presence = { height, feet, actor, clip: clip ?? 'idle', ...(material ? { material } : {}), ...(shadow === undefined ? {} : { shadow }), ...(onReady ? { onReady } : {}) };
  return (
    <ViroNode ref={root} position={start.position} rotation={start.rotation}>
      {creature ? <Creature creature={creature} {...presence} /> : <Keeper look={keeper!} {...presence} />}
    </ViroNode>
  );
}
