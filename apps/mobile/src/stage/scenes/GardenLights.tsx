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
import { Thing } from './Scenery.tsx';

/** Bowed to the middle. They frame the picture where it is wide. */
const LAMPS: ReadonlyArray<{ at: V3; yaw: number }> = [
  { at: [-2.85, 0, -2.7], yaw: 0 },
  { at: [2.85, 0, -2.6], yaw: 180 },
];
/** Nobody walks here. */
const MUSHROOMS: ReadonlyArray<{ at: V3; yaw: number; size: number }> = [
  { at: [-2.02, 0, 1.72], yaw: 20, size: 1 },
  { at: [2.04, 0, 1.6], yaw: 160, size: 0.9 },
  { at: [-2.28, 0, -0.5], yaw: 80, size: 0.85 },
  { at: [2.3, 0, -0.62], yaw: 210, size: 1 },
  { at: [-0.6, 0, -2.72], yaw: 10, size: 0.85 },
  { at: [0.7, 0, -2.74], yaw: 190, size: 0.8 },
];
const STRING: [V3, V3] = [
  [-2.35, 1.86, -3.42],
  [2.35, 1.8, -3.36],
];
const BULBS = ['#ffd166', '#ff8a6b', '#8fe0c0', '#8fc4ff', '#ffb0d0'];
const CORD = { cord: '#b98a5e', post: '#cf925a', bulb: 1.35 };
const FLAT = { rotation: [-90, 0, 0] as V3, shadowCastingBitMask: 0, ignoreEventHandling: true };

/** `evening` 0 = by day the lamps are only pretty, 1 = they are the light of the garden. */
export function GardenLights({ evening }: { evening: number }) {
  const { level } = useQuality();
  const sprites = useSprites(['glow']);
  const halo = sprites && spriteMaterial('glow', '#ffb45e', 'shine');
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
      {MUSHROOMS.map(({ at, yaw, size }) => (
        <ViroNode key={at.join()} position={at}>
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
      {lit && level !== 'low' ? (
        <>
          <ViroOmniLight
            position={[0, 1.25, 0.9]}
            color="#ffb665"
            intensity={13 * evening}
            attenuationStartDistance={0.8}
            attenuationEndDistance={4.6}
          />
          <ViroOmniLight
            position={[0, 1.9, -2.3]}
            color="#ffc07a"
            intensity={12 * evening}
            attenuationStartDistance={0.6}
            attenuationEndDistance={4.4}
          />
        </>
      ) : null}
    </>
  );
}
