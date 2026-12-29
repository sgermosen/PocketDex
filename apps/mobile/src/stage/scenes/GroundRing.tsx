/** A ring of light on the ground around somebody. It breathes, and it runs outwards when it is pushed. */
import { ViroNode, ViroQuad } from '@reactvision/react-viro';
import type { RefObject } from 'react';
import { useEffect, useRef } from 'react';
import { spriteMaterial, useSprites } from '../look/sprite-materials.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { size, turn } from '../place.ts';

interface GroundRingProps {
  color: string;
  /** Metres across. */
  width: number;
  at?: V3;
  opacity?: number;
  /** Time of the loop when it was pushed last. */
  pushed?: RefObject<number>;
}

export function GroundRing({ color, width, at = [0, 0, 0], opacity = 0.75, pushed }: GroundRingProps) {
  const ready = useSprites(['ring', 'glow']);
  const node = useRef<ViroNode>(null);
  useEffect(
    () =>
      loop.onFrame(({ time }) => {
        const since = pushed ? time - pushed.current : 9;
        const push = since < 0.7 ? Math.sin((since / 0.7) * Math.PI) * 0.35 : 0;
        const wide = 1 + Math.sin(time * 1.6) * 0.03 + push;
        size(node, [wide, 1, wide]);
        turn(node, [0, time * 14, 0]);
      }),
    [pushed],
  );
  const [ring, glow] = [
    ready && spriteMaterial('ring', color, 'shine'),
    ready && spriteMaterial('glow', color, 'shine'),
  ];
  if (!ring || !glow) return null;
  const flat = { rotation: [-90, 0, 0] as V3, shadowCastingBitMask: 0, ignoreEventHandling: true };
  return (
    <ViroNode position={[at[0], at[1] + 0.03, at[2]]}>
      <ViroNode ref={node}>
        <ViroQuad {...flat} width={width} height={width} opacity={opacity} materials={[ring]} renderingOrder={3} />
        <ViroQuad
          {...flat}
          position={[0, -0.01, 0]}
          width={width * 1.25}
          height={width * 1.25}
          opacity={opacity * 0.45}
          materials={[glow]}
          renderingOrder={2}
        />
      </ViroNode>
    </ViroNode>
  );
}
