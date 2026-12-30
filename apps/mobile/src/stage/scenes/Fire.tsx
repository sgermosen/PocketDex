/** A fire that lives: tongues that lick, sparks that rise, light that is never still. */
import { writeGlb } from '@game/glb';
import { ViroNode, ViroOmniLight, ViroQuad } from '@reactvision/react-viro';
import { useEffect, useRef, useState } from 'react';
import { Made } from '../actors/Model.tsx';
import { firePlace, tongue } from '../clay/camp.ts';
import { Particles } from '../effects/Effects.tsx';
import type { Layer } from '../effects/recipes.ts';
import { paint } from '../look/materials.ts';
import { spriteMaterial, useSprites } from '../look/sprite-materials.ts';
import { loop } from '../loop.ts';
import { size, turn } from '../place.ts';

const SPARKS: Layer = { sprite: 'glow', colors: ['#ffb54d', '#ff7a2e'], count: 26, over: 2, life: [1.2, 2.2], size: [0.07, 0.01], room: [0.12, 0.05, 0.12], height: 0.3, speed: [[-0.14, 0.5, -0.14], [0.14, 1.05, 0.14]], shine: true };
const TONGUES = [
  { at: [0, 0.1, 0], width: 0.62, height: 0.74, turn: 0 },
  { at: [-0.1, 0.08, 0.06], width: 0.42, height: 0.5, turn: 14 },
  { at: [0.11, 0.08, 0.04], width: 0.44, height: 0.46, turn: -16 },
  { at: [0.02, 0.08, -0.1], width: 0.42, height: 0.56, turn: -6 },
] as const;

/** `light` = how much it lights up its surroundings; the night needs more than the evening. */
export function Fire({ light = 13 }: { light?: number }) {
  const nodes = [useRef<ViroNode>(null), useRef<ViroNode>(null), useRef<ViroNode>(null), useRef<ViroNode>(null)];
  const latest = useRef(nodes);
  const [glow, setGlow] = useState(1);
  const sprites = useSprites(['glow']);
  const halo = sprites && spriteMaterial('glow', '#ff8a34', 'shine');
  useEffect(() => {
    let next = 0;
    paint('lamp', 'stage_lamp', [1, 0.06, 0, 0]);
    return loop.onFrame(({ time }) => {
      TONGUES.forEach(({ width, height, turn: lean }, i) => {
        const beat = Math.sin(time * (7 + i) + i * 2) * 0.09 + Math.sin(time * (12.7 - i) + i) * 0.06;
        size(latest.current[i]!, [width * (1 - beat * 0.6), height * (1 + beat * 1.5), width * (1 - beat * 0.6)]);
        turn(latest.current[i]!, [Math.sin(time * 3.1 + i) * 5, time * 40 * (i % 2 ? 1 : -1), lean + Math.sin(time * 4.3 + i * 1.7) * 5]);
      });
      if (time < next) return;
      // light of a fire is never still, but a lamp that changes sixty times a second is only noise
      next = time + 0.11;
      setGlow(1 + Math.sin(time * 9) * 0.07 + Math.sin(time * 14.3) * 0.06);
    });
  }, []);
  return (
    <>
      <Made name="camp-fire" build={() => writeGlb(firePlace().document('fire'))} />
      {TONGUES.map(({ at, width, height }, i) => (
        <ViroNode key={i} ref={nodes[i]!} position={[...at]} scale={[width, height, width]}>
          <Made name="camp-tongue" build={() => writeGlb(tongue().document('tongue'))} material="lamp" shadow={false} />
        </ViroNode>
      ))}
      <ViroOmniLight position={[0, 0.85, 0.15]} color="#ff9a48" intensity={light * glow} attenuationStartDistance={0.6} attenuationEndDistance={7} />
      {halo ? <ViroQuad position={[0, 0.5, -0.1]} width={3.4 * glow} height={3 * glow} opacity={0.5} transformBehaviors={['billboard']} materials={[halo]} shadowCastingBitMask={0} renderingOrder={6} ignoreEventHandling /> : null}
      {sprites ? <Particles layer={SPARKS} file={sprites.glow!} height={1} grow={1} endless /> : null}
    </>
  );
}
