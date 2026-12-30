/** The light of a great moment in a real room: a warm glow behind the friend and a pool on the carpet below it, as large as arms can reach. */
import { ViroNode, ViroQuad } from '@reactvision/react-viro';
import { useEffect, useRef } from 'react';
import { spriteMaterial, useSprites } from '../look/sprite-materials.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { place, size } from '../place.ts';
import { useCalm } from '../use-quality.ts';

/** Metres. It does not grow with the friend: the smallest one has the greatest moment too. */
const WIDTH = 1.15;
const HALO = 1.8;

interface GloryProps {
  /** How much of it is there, 0-1. */
  share(): number;
  /** Where the feet of the friend are now, also in the air. */
  feet(): V3;
  height: number;
  color: string;
}
export function Glory({ share, feet, height, color }: GloryProps) {
  const calm = useCalm();
  const glow = useRef<ViroNode>(null);
  const pool = useRef<ViroNode>(null);
  const latest = useRef({ share, feet });
  useEffect(() => {
    latest.current = { share, feet };
  });
  useEffect(
    () =>
      loop.onFrame(({ time }) => {
        const [x, y, z] = latest.current.feet();
        const breath = calm ? 1 : 1 + Math.sin(time * 1.9) * 0.05;
        const wide = Math.max(0.0001, latest.current.share() * breath);
        place(glow, [x, y + height * 0.5, z]);
        place(pool, [x, 0.02, z]);
        size(glow, [wide, wide, wide]);
        size(pool, [wide, 1, wide]);
      }),
    [height, calm],
  );
  const ready = useSprites(['glow', 'ring']);
  // a bright room swallows light that is only added to it, so the heart of it covers what is behind
  const heart = ready && spriteMaterial('glow', '#fff6d8', 'cover');
  const around = ready && spriteMaterial('glow', '#ffd27a', 'cover');
  const ring = ready && spriteMaterial('ring', color, 'shine');
  if (!heart || !around || !ring) return null;
  const quad = { shadowCastingBitMask: 0, ignoreEventHandling: true };
  const flat = { ...quad, rotation: [-90, 0, 0] as V3 };
  return (
    <>
      <ViroNode ref={glow} scale={[0.0001, 0.0001, 0.0001]} transformBehaviors={['billboard']}>
        <ViroNode position={[0, 0, -height * 0.6]}>
          <ViroQuad {...quad} width={HALO} height={HALO} opacity={0.85} materials={[around]} renderingOrder={2} />
          <ViroQuad
            {...quad}
            position={[0, 0, 0.01]}
            width={HALO * 0.7}
            height={HALO * 0.7}
            materials={[heart]}
            renderingOrder={3}
          />
        </ViroNode>
      </ViroNode>
      <ViroNode ref={pool} scale={[0.0001, 1, 0.0001]}>
        <ViroQuad {...flat} width={WIDTH} height={WIDTH} opacity={0.6} materials={[around]} renderingOrder={1} />
        <ViroQuad
          {...flat}
          position={[0, 0.004, 0]}
          width={WIDTH * 0.8}
          height={WIDTH * 0.8}
          opacity={0.8}
          materials={[ring]}
          renderingOrder={2}
        />
      </ViroNode>
    </>
  );
}
