/** A creature with a place on stage. Give it another place and it walks there; touch it and it hops. */
import { ViroNode } from '@reactvision/react-viro';
import { useEffect, useRef, useState } from 'react';
import type { Clip, StageCreature, StageTap } from '../../contracts/stage.ts';
import type { MaterialName } from '../look/materials.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { place, turn } from '../place.ts';
import { useTarget } from '../targets.ts';
import { join } from './cast.ts';
import type { Actor } from './Creature.tsx';
import { Creature } from './Creature.tsx';
import type { Pilot, Pose2 } from './pilot.ts';
import { createPilot } from './pilot.ts';

export interface FigureProps {
  creature: StageCreature;
  height: number;
  at: Pose2;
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
}
const level = (): number => 0;

export function Figure({ creature, height, at, ground = level, speed, clip, material, tap, drive, shadow, onReady }: FigureProps) {
  const root = useRef<ViroNode>(null);
  const actor = useRef<Actor | null>(null);
  const pace = speed ?? height * 0.9;
  const [pilot] = useState(() => createPilot(at, { speed: pace, turn: 320 }));
  const latest = useRef({ drive, ground, clip });
  useEffect(() => {
    latest.current = { drive, ground, clip };
  });
  const { x, z, yaw } = at;
  useEffect(() => pilot.go({ x, z, yaw }), [pilot, x, z, yaw]);
  useEffect(() => join(creature.key, { actor: () => actor.current, pilot }), [creature.key, pilot]);

  const feet = (): V3 => [pilot.at.x, latest.current.ground(pilot.at.x, pilot.at.z), pilot.at.z];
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

  const touch = tap === undefined ? ({ on: 'creature', key: creature.key } as const) : tap;
  useTarget(() => {
    if (!touch) return null;
    const [fx, fy, fz] = feet();
    return { at: [fx, fy + height * 0.5, fz], radius: height * 0.55, tap: touch, onTap: () => actor.current?.hop() };
  });

  return (
    <ViroNode ref={root} position={[x, ground(x, z), z]} rotation={[0, yaw, 0]}>
      <Creature
        creature={creature}
        height={height}
        feet={feet}
        actor={actor}
        clip={clip ?? 'idle'}
        {...(material ? { material } : {})}
        {...(shadow === undefined ? {} : { shadow })}
        {...(onReady ? { onReady } : {})}
      />
    </ViroNode>
  );
}
