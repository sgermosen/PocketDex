/** Dream pots. The metres that somebody has walked light up the little stars around a pot; when all of them shine, it opens. */
import type { Pot as PotState } from '@game/core';
import { writeGlb } from '@game/glb';
import { ViroNode } from '@reactvision/react-viro';
import { useEffect, useRef, useState } from 'react';
import { Made } from '../actors/Model.tsx';
import { dreamPot } from '../clay/garden.ts';
import { Particles } from '../effects/Effects.tsx';
import type { Layer } from '../effects/recipes.ts';
import { Swarm } from '../effects/Swarm.tsx';
import { useSprites } from '../look/sprite-materials.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { clamp } from '../math.ts';
import { size } from '../place.ts';
import { GroundRing } from '../scenes/GroundRing.tsx';
import { Thing } from '../scenes/Scenery.tsx';
import { createSpring } from '../spring.ts';
import { useTarget } from '../targets.ts';

/** The models are one unit high with different plants: these heights make the pots equally wide. */
const LOOKS = [
  { id: 'dream-pot-empty', height: 0.74 },
  { id: 'dream-pot-sprout', height: 0.97 },
  { id: 'dream-pot-bloom', height: 1.34 },
] as const;
const ORIGIN: V3 = [0, 0, 0];
const STARS = 10;
const STAR_RING_M = 0.56;
const DREAMS: Layer = { sprite: 'spark', colors: ['#fff6d6', '#ffc6e4'], count: 12, over: 2, life: [1.3, 2.1], size: [0.13, 0.03], room: [0.32, 0.25, 0.32], height: 0.95, speed: [[-0.08, 0.12, -0.08], [0.08, 0.4, 0.08]], shine: true };
const lit = Array.from({ length: STARS }, () => '#ffd15c');
const dark = Array.from({ length: STARS }, () => '#ffffff');

export function Pot({ pot, at }: { pot: PotState; at: V3 }) {
  const { seed } = pot;
  const share = seed ? clamp(seed.walked / Math.max(1, seed.meters), 0, 1) : 0;
  const grown = !seed ? 0 : share >= 1 ? 2 : 1;
  const look = LOOKS[grown];
  const node = useRef<ViroNode>(null);
  const [spring] = useState(() => createSpring(180, 11));
  const sprites = useSprites(['spark']);
  useTarget(() => ({ at: [at[0], at[1] + 0.5, at[2]], radius: 0.62, tap: { on: 'pot', id: pot.id }, onTap: () => spring.push(4) }));
  // it can hardly wait
  useEffect(
    () =>
      loop.onFrame(({ dt, time }) => {
        const by = spring.step(dt) + (grown === 2 ? Math.max(0, Math.sin(time * 5.2)) * 0.035 * Math.max(0, Math.sin(time * 0.9)) : 0);
        size(node, [1 - by * 0.4, 1 + by, 1 - by * 0.4]);
      }),
    [spring, grown],
  );
  const shining = Math.floor(share * STARS + 0.001);
  const star = (i: number, on: boolean) => (time: number): { at: V3; width: number } | null => {
    if (!seed || i < shining !== on) return null;
    const a = (i / STARS) * Math.PI * 2;
    return { at: [at[0] + Math.sin(a) * STAR_RING_M, at[1] + 0.035, at[2] + Math.cos(a) * STAR_RING_M], width: on ? 0.17 * (1 + 0.12 * Math.sin(time * 3 + i)) : 0.085 };
  };
  return (
    <>
      <ViroNode position={at}>
        <ViroNode ref={node}>
          <Thing id={look.id} at={ORIGIN} yaw={pot.id * 17 - 14} height={look.height}>
            <Made name={`dream-pot-${grown}`} build={() => writeGlb(dreamPot(grown).document('pot'))} />
          </Thing>
        </ViroNode>
        {grown === 2 ? (
          <>
            <GroundRing color="#ffc24d" width={1.75} opacity={0.9} />
            {sprites ? <Particles layer={DREAMS} file={sprites.spark!} height={1} grow={1} endless /> : null}
          </>
        ) : null}
      </ViroNode>
      <Swarm sprite="star" blend="cover" colors={lit} turned={FLAT} move={(i, time) => star(i, true)(time)} />
      <Swarm sprite="dot" blend="cover" colors={dark} turned={FLAT} move={(i, time) => star(i, false)(time)} />
    </>
  );
}
const FLAT: V3 = [-90, 0, 0];
