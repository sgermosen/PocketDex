/** A handful of little pictures whose way is worked out frame by frame: hearts that fly in, rings of light that travel. */
import { ViroNode, ViroQuad } from '@reactvision/react-viro';
import type { RefObject } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { Blend } from '../look/sprite-materials.ts';
import { spriteMaterial, useSprites } from '../look/sprite-materials.ts';
import type { SpriteName } from '../look/sprites.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { place, size } from '../place.ts';

export interface Spot {
  at: V3;
  /** Width in metres, 0 = not to be seen. */
  width: number;
}
export interface SwarmProps {
  sprite: SpriteName;
  /** One picture for each colour. */
  colors: readonly string[];
  blend: Blend;
  /** Where number i is right now. null = nobody is on the way. */
  move(i: number, time: number): Spot | null;
  /** Degrees; without it the pictures always look at us. */
  turned?: V3;
}
const HIDDEN: V3 = [0.0001, 0.0001, 0.0001];

function One({ i, color, sprite, blend, move, turned }: Omit<SwarmProps, 'colors'> & { i: number; color: string }) {
  const node = useRef<ViroNode>(null);
  const latest = useRef(move);
  useEffect(() => {
    latest.current = move;
  });
  useEffect(
    () =>
      loop.onFrame(({ time }) => {
        const spot = latest.current(i, time);
        if (!spot || spot.width < 0.001) {
          size(node, HIDDEN);
          return;
        }
        place(node, spot.at);
        size(node, [spot.width, spot.width, spot.width]);
      }),
    [i],
  );
  const ready = useSprites([sprite]);
  const material = ready && spriteMaterial(sprite, color, blend);
  return material ? (
    <ViroNode
      ref={node as RefObject<ViroNode>}
      scale={HIDDEN}
      {...(turned ? { rotation: turned } : { transformBehaviors: ['billboard'] })}
    >
      <ViroQuad
        width={1}
        height={1}
        materials={[material]}
        shadowCastingBitMask={0}
        renderingOrder={12}
        ignoreEventHandling
      />
    </ViroNode>
  ) : null;
}

export function Swarm({ colors, ...way }: SwarmProps) {
  const ready = useSprites([way.sprite]);
  const [first] = useState(colors);
  return ready ? (
    <>
      {first.map((color, i) => (
        <One key={i} i={i} color={color} {...way} />
      ))}
    </>
  ) : null;
}
