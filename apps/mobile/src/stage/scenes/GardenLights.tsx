/** The lights of the garden: mushrooms in the grass, a string of little lamps over the doors, two flower lamps at the sides. */
import { writeGlb } from '@game/glb';
import { ViroNode, ViroOmniLight, ViroQuad } from '@reactvision/react-viro';
import { useEffect } from 'react';
import { Made } from '../actors/Model.tsx';
import { lightString } from '../clay/camp.ts';
import { mushrooms } from '../clay/garden.ts';
import { SOLID } from '../clay/kit.ts';
import { paint } from '../look/materials.ts';
import { spriteMaterial, useSprites } from '../look/sprite-materials.ts';
import type { V3 } from '../math.ts';
import { useQuality } from '../use-quality.ts';
import type { Garden } from './garden-places.ts';
import { Thing } from './Scenery.tsx';

/** Bowed to the middle. They frame the picture where it is wide. */
const LAMPS: ReadonlyArray<{ at: V3; yaw: number }> = [
  { at: [-2.85, 0, -2.7], yaw: 0 },
  { at: [2.85, 0, -2.6], yaw: 180 },
];
const STRING: [V3, V3] = [
  [-2.35, 1.86, -3.42],
  [2.35, 1.8, -3.36],
];
const BULBS = ['#ffd166', '#ff8a6b', '#8fe0c0', '#8fc4ff', '#ffb0d0'];
const CORD = { cord: '#b98a5e', post: '#cf925a', bulb: 1.35 };
const FLAT = { rotation: [-90, 0, 0] as V3, shadowCastingBitMask: 0, ignoreEventHandling: true };

/** `evening` 0 = by day the lamps are only pretty, 1 = they are the light of the garden. */
export function GardenLights({ garden, evening }: { garden: Garden; evening: number }) {
  const { level } = useQuality();
  const sprites = useSprites(['glow']);
  const halo = sprites && spriteMaterial('glow', '#ffb45e', 'shine');
  const pool = sprites && spriteMaterial('glow', '#ffe09a', 'shine');
  const lit = evening > 0;
  useEffect(() => paint('lamp', 'stage_lamp', [0.42 + 0.55 * evening, 0.03 * evening, 0, 0]), [evening]);
  return (
    <>
      <Made
        name="garden-string"
        build={() => writeGlb(lightString(...STRING, BULBS, CORD).document('string', SOLID))}
      />
      <Made
        name="garden-bulbs"
        build={() => writeGlb(lightString(...STRING, BULBS, CORD).document('bulbs', ['glow']))}
        material="lamp"
        shadow={false}
      />
      {LAMPS.map(({ at, yaw }) => (
        <Thing key={at[0]} id="garden-lamp" at={at} yaw={yaw} height={1.6} />
      ))}
      {garden.mushrooms.map(({ x, z, yaw, size }) => (
        <ViroNode key={`${x},${z}`} position={[x, 0, z]}>
          <ViroNode rotation={[0, yaw, 0]} scale={[size, size, size]}>
            <Made name="garden-mushrooms" build={() => writeGlb(mushrooms().document('mushrooms', SOLID))} />
            <Made
              name="garden-caps"
              build={() => writeGlb(mushrooms().document('caps', ['glow']))}
              material="lamp"
              shadow={false}
            />
          </ViroNode>
          {lit && halo ? (
            <>
              <ViroQuad
                {...FLAT}
                position={[0, 0.02, 0]}
                width={2.3}
                height={2.3}
                opacity={0.5 * evening}
                materials={[halo]}
                renderingOrder={2}
              />
              <ViroQuad
                position={[0, 0.2, 0.05]}
                width={0.95}
                height={0.95}
                opacity={0.5 * evening}
                transformBehaviors={['billboard']}
                materials={[halo]}
                shadowCastingBitMask={0}
                renderingOrder={6}
                ignoreEventHandling
              />
            </>
          ) : null}
        </ViroNode>
      ))}
      {lit && pool ? (
        <ViroQuad
          {...FLAT}
          position={[0, 0.015, -0.5]}
          width={8}
          height={7}
          opacity={0.3 * evening}
          materials={[pool]}
          renderingOrder={1}
        />
      ) : null}
      {lit ? (
        <ViroOmniLight
          position={[0, 2.7, 3.3]}
          color="#ffb665"
          intensity={16 * evening}
          attenuationStartDistance={2}
          attenuationEndDistance={7}
        />
      ) : null}
      {lit && level !== 'low' ? (
        <ViroOmniLight
          position={[0, 1.9, -2.3]}
          color="#ffc07a"
          intensity={12 * evening}
          attenuationStartDistance={0.6}
          attenuationEndDistance={4.4}
        />
      ) : null}
    </>
  );
}
