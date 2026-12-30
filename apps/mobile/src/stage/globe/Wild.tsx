/** Creatures in the Mist who wait on the map. They peek out when somebody comes, look at the keeper and wave from close by. */

import { writeGlb } from '@game/glb';
import type { Neighbour } from '@game/globe';
import { ViroNode, ViroQuad } from '@reactvision/react-viro';
import type { RefObject } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { StageCreature } from '../../contracts/stage.ts';
import type { Actor } from '../actors/Body.tsx';
import { Figure } from '../actors/Figure.tsx';
import { Made } from '../actors/Model.tsx';
import type { Pose2 } from '../actors/pilot.ts';
import { cameraNow } from '../camera/now.ts';
import { snowHeap } from '../clay/outside.ts';
import { director } from '../director.ts';
import { burst } from '../effects/Effects.tsx';
import { MIST_PUFF } from '../effects/recipes.ts';
import { engineName, materialInUse } from '../look/materials.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { pop, seeded } from '../math.ts';
import { size } from '../place.ts';
import { stageHeight } from '../scenes/sizes.ts';
import { useTarget } from '../targets.ts';
import { createRamp } from '../timeline.ts';
import type { Walk } from './follow.ts';
import { HIDE_M, PEEK_M } from './view.ts';

/** On the map everybody is a giant toy. */
export const CREATURE_M = 2.6;
const LOOK_M = 45;
const WAVE_M = 32;
const HIDDEN: V3 = [0.0001, 0.0001, 0.0001];
/** Low clouds around the feet: [x, y, z, width]. */
const CLOUDS = [
  [-0.95, 0.42, 0.5, 2.3],
  [0.9, 0.36, 0.62, 2.1],
  [0.05, 0.62, -0.8, 2.8],
] as const;

interface WildProps {
  neighbour: Neighbour;
  walker: RefObject<Readonly<Walk>>;
  ground(x: number, z: number): number;
}

export function Wild({ neighbour, walker, ground }: WildProps) {
  const { key, pos, spawn, hidden, windy } = neighbour;
  const [x, z] = [pos.x, -pos.y];
  const y = ground(x, z);
  const [ramp] = useState(() => createRamp(0));
  const [dice] = useState(() => seeded(key));
  const node = useRef<ViroNode>(null);
  const seen = useRef(false);
  /** Nobody peeks out before the model is there, but nobody waits for ever either. */
  const ready = useRef(false);
  const creature = useMemo<StageCreature>(
    () => ({ key, speciesId: spawn.speciesId, prismatic: spawn.prismatic === true, size: spawn.size ?? 'normal' }),
    [key, spawn],
  );
  const height = CREATURE_M * stageHeight(creature);
  const at = useMemo<Pose2>(() => ({ x: 0, z: 0, yaw: dice() * 360 }), [dice]);
  const act = useRef(2 + dice() * 4);

  useEffect(
    () =>
      loop.onFrame(({ dt }) => {
        const { x: kx, z: kz } = walker.current;
        const away = Math.hypot(kx - x, kz - z);
        const wants = ready.current && away < (seen.current ? HIDE_M : PEEK_M);
        if (wants !== seen.current) {
          seen.current = wants;
          ramp.go(wants ? 1 : 0, wants ? 0.7 : 0.35);
          if (wants && director.ready()) burst({ recipe: MIST_PUFF, at: [x, y, z], height });
        }
        const now = ramp.step(dt);
        const scale = now <= 0.001 ? 0 : seen.current ? pop(now) : now;
        size(node, scale ? [scale, scale, scale] : HIDDEN);
      }),
    [ramp, walker, x, y, z, height],
  );
  // whoever goes home with the half hour leaves a little cloud behind
  useEffect(
    () => () => {
      if (seen.current && director.ready() && director.store.getState().scene.kind === 'globe')
        burst({ recipe: MIST_PUFF, at: [x, y, z], height });
    },
    [x, y, z, height],
  );

  const drive = (pilot: { face(at: V3): void }, dt: number, _time: number, actor: Actor | null): void => {
    const { x: kx, z: kz } = walker.current;
    const away = Math.hypot(kx - x, kz - z);
    if (away < LOOK_M) pilot.face([kx - x, 0, kz - z]);
    act.current -= dt;
    if (act.current > 0 || !seen.current) return;
    act.current = (away < WAVE_M ? 3.5 : 7) + dice() * 5;
    if (away < WAVE_M) actor?.once('wave');
    else actor?.hop();
  };
  // the figure stands in a node of its own, so its touch spot is told from here
  useTarget(() =>
    seen.current && cameraNow.scale === 1
      ? { at: [x, y + height * 0.5, z], radius: height * 0.75, tap: { on: 'creature', key } }
      : null,
  );

  const arrived = (): void => {
    ready.current = true;
  };
  return (
    <ViroNode position={[x, y, z]}>
      <ViroNode ref={node} scale={HIDDEN}>
        {hidden ? (
          <ViroNode scale={[2, 2, 2]}>
            <Made
              name="snow-heap"
              build={() => writeGlb(snowHeap().document('heap'))}
              waits={false}
              onReady={arrived}
            />
          </ViroNode>
        ) : (
          <>
            <Figure
              creature={creature}
              height={height}
              at={at}
              material="veiled"
              clip={windy ? 'walk' : 'misted'}
              tap={null}
              drive={drive}
              waits={false}
              onReady={arrived}
            />
            <Clouds />
          </>
        )}
      </ViroNode>
    </ViroNode>
  );
}

function Clouds() {
  useEffect(() => materialInUse('cloud'), []);
  return CLOUDS.map(([cx, cy, cz, width]) => (
    <ViroNode key={cx} position={[cx, cy, cz]} transformBehaviors={['billboard']}>
      <ViroQuad
        width={width}
        height={width * 0.62}
        materials={[engineName('cloud')]}
        shadowCastingBitMask={0}
        renderingOrder={7}
        ignoreEventHandling
      />
    </ViroNode>
  ));
}
