/** Face to face with a creature in the scenery of its globe. */
import { ViroNode } from '@reactvision/react-viro';
import { useMemo } from 'react';
import type { StageScene } from '../../contracts/stage.ts';
import { rig } from '../camera/rig.ts';
import { Air } from '../look/Air.tsx';
import { miniature } from '../look/moods.ts';
import { Weather } from '../look/Weather.tsx';
import { useQuality } from '../use-quality.ts';
import { realmOf, themeOf } from './colours.ts';
import type { EncounterCastProps } from './EncounterCast.tsx';
import { EncounterCast } from './EncounterCast.tsx';
import { Island } from './Island.tsx';
import { Scenery } from './Scenery.tsx';
import { stageHeight } from './sizes.ts';
import { useFit, useShot } from './use-shot.ts';

/** Out of the picture, into the fog behind the hills. */
const AWAY: EncounterCastProps['leaveTo'] = { x: 2.6, z: -8, yaw: 160, after: 5 };
const GROUND = { radius: 10, flat: 1.5, stones: 6 };
const CAMERA: EncounterCastProps['camera'] = {
  closer: () => rig.aim({ distance: rig.shot.distance * 0.88 }, 0.5),
  shake: (strength) => rig.shake(strength),
};

export function EncounterScene({ scene }: { scene: Extract<StageScene, { kind: 'encounter' }> }) {
  const { creature, mist, charm, painted = false } = scene;
  const quality = useQuality();
  const realm = realmOf(scene.realm);
  const theme = themeOf(scene.realm);
  const height = stageHeight(creature);
  const distance = useFit(1.35 * height, 1.45 * height, 36, 0.8);
  useShot(
    { target: [0, height * 0.54, 0], yaw: 0, pitch: 9, distance, fov: 36 },
    { yaw: 40, pitch: [4, 30], zoom: [0.72, 1.25] },
  );
  const clear = Math.round(distance + 1.5);
  const mood = useMemo(() => miniature(theme, scene.realm, { clear }), [theme, scene.realm, clear]);

  return (
    <>
      <Weather mood={mood} shadowWidth={7} shadowMap={quality.shadowMap} />
      <Island theme={theme} id={scene.realm} shape={GROUND} horizon={9.5} />
      {realm ? <Scenery realm={realm} layout="encounter" meeting={creature.key} /> : null}
      <ViroNode visible={!painted}>
        <EncounterCast
          creature={creature}
          mist={mist}
          painted={painted}
          {...(charm ? { charm } : {})}
          height={height}
          speed={1.15}
          leaveTo={AWAY}
          camera={CAMERA}
        />
      </ViroNode>
      <Air kind={mood.air} room={[2.4, 1.5, 2]} at={[0, 1.3, -0.4]} size={0.055} amount={80} />
    </>
  );
}
