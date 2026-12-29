/** Two flower lamps and a string of little lights over the doors. In the evening they shine. */
import { writeGlb } from '@game/glb';
import { ViroNode, ViroOmniLight, ViroQuad } from '@reactvision/react-viro';
import { useEffect } from 'react';
import { Made } from '../actors/Model.tsx';
import { lightString } from '../clay/camp.ts';
import { modeller, SOLID } from '../clay/kit.ts';
import { paint } from '../look/materials.ts';
import { spriteMaterial, useSprites } from '../look/sprite-materials.ts';
import type { V3 } from '../math.ts';
import { useQuality } from '../use-quality.ts';
import { Thing } from './Scenery.tsx';

const LAMP_M = 1.55;
/** Lamps bow to the middle of the meadow. */
const LAMPS: ReadonlyArray<{ at: V3; yaw: number; bell: V3 }> = [
  { at: [-2.5, 0, -2.55], yaw: 0, bell: [-2.14, 1.12, -2.55] },
  { at: [2.5, 0, -2.45], yaw: 180, bell: [2.14, 1.12, -2.45] },
];
const STRING: [V3, V3] = [
  [-2.45, 2.02, -3.62],
  [2.4, 1.9, -3.55],
];
const BULBS = ['#ffd166', '#ff8a6b', '#8fe0c0', '#8fc4ff', '#ffb0d0'];

/** `evening` 0 = by day the lamps are only pretty, 1 = they are the light of the garden. */
export function GardenLights({ evening }: { evening: number }) {
  const { level } = useQuality();
  const sprites = useSprites(['glow']);
  const halo = sprites && spriteMaterial('glow', '#ffc46b', 'shine');
  const lit = evening > 0;
  useEffect(() => paint('lamp', 'stage_lamp', [0.42 + 0.6 * evening, 0.03 * evening, 0, 0]), [evening]);
  return (
    <>
      <Made name="garden-string" build={() => writeGlb(lightString(...STRING, BULBS).document('string', SOLID))} />
      <Made
        name="garden-bulbs"
        build={() => writeGlb(lightString(...STRING, BULBS).document('bulbs', ['glow']))}
        material="lamp"
        shadow={false}
      />
      {LAMPS.map(({ at, yaw, bell }) => (
        <ViroNode key={at[0]}>
          <Thing id="garden-lamp" at={at} yaw={yaw} height={LAMP_M} />
          {lit ? (
            <ViroNode position={bell}>
              <Made
                name="garden-bulb"
                build={() =>
                  writeGlb(
                    modeller().ball([0.06, 0.07, 0.06], { finish: 'glow', color: '#ffd98a' }, 10).document('bulb'),
                  )
                }
                material="lamp"
                shadow={false}
              />
              {halo ? (
                <ViroQuad
                  width={1.5}
                  height={1.5}
                  opacity={0.55 * evening}
                  transformBehaviors={['billboard']}
                  materials={[halo]}
                  shadowCastingBitMask={0}
                  renderingOrder={6}
                  ignoreEventHandling
                />
              ) : null}
            </ViroNode>
          ) : null}
          {lit && level !== 'low' ? (
            <ViroOmniLight
              position={[bell[0] * 0.85, bell[1] + 0.2, bell[2] + 0.5]}
              color="#ffb35c"
              intensity={14 * evening}
              attenuationStartDistance={0.5}
              attenuationEndDistance={5}
            />
          ) : null}
        </ViroNode>
      ))}
    </>
  );
}
