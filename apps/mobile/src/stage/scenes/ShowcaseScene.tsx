/** One thing on a small podium that a finger can turn: a friend, the keeper with a new hat, a lantern. */
import { writeGlb } from '@game/glb';
import { ViroNode } from '@reactvision/react-viro';
import { useEffect, useMemo, useRef } from 'react';
import type { StageScene } from '../../contracts/stage.ts';
import { Figure } from '../actors/Figure.tsx';
import { Made } from '../actors/Model.tsx';
import type { Pose2 } from '../actors/pilot.ts';
import { rig } from '../camera/rig.ts';
import { PODIUM, podium } from '../clay/podium.ts';
import { Air } from '../look/Air.tsx';
import { miniature } from '../look/moods.ts';
import { Weather } from '../look/Weather.tsx';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { turn } from '../place.ts';
import { useQuality } from '../use-quality.ts';
import { realmOf, themeOf } from './colours.ts';
import { Island } from './Island.tsx';
import { Scenery, Thing } from './Scenery.tsx';
import { stageHeight } from './sizes.ts';
import { useFit, useShot } from './use-shot.ts';

const MIDDLE: Pose2 = { x: 0, z: 0, yaw: 0 };
const GROUND = { radius: 9, flat: 1.7 };
const TOP: V3 = [0, PODIUM.height, 0];
const KEEPER_M = 1.25;

export function ShowcaseScene({ scene }: { scene: Extract<StageScene, { kind: 'showcase' }> }) {
  const { subject, painted = false } = scene;
  const quality = useQuality();
  const theme = themeOf(scene.realm);
  const id = scene.realm ?? realmOf('')?.id ?? 'home';
  const realm = scene.realm ? realmOf(scene.realm) : undefined;
  const table = useRef<ViroNode>(null);
  const height = 'creature' in subject ? stageHeight(subject.creature) : 'keeper' in subject ? KEEPER_M : 0.9;
  const tall = height + PODIUM.height;
  const distance = useFit(1.62, tall * 1.1, 34, 0.86);
  useShot(
    { target: [0, tall * 0.5, 0], yaw: 0, pitch: 9, distance, fov: 34 },
    { yaw: null, pitch: [3, 32], zoom: [0.6, 1.2], table: true },
  );
  const clear = Math.round(distance + 1.5);
  const mood = useMemo(() => miniature(theme, `show-${id}`, { clear }), [theme, id, clear]);
  useEffect(() => loop.onFrame(() => turn(table, [0, rig.table, 0])), []);

  return (
    <>
      <Weather mood={mood} shadowWidth={5} shadowMap={quality.shadowMap} />
      <Island theme={theme} id={`show-${id}`} shape={GROUND} horizon={9} />
      {realm ? <Scenery realm={realm} layout="encounter" /> : null}
      <ViroNode ref={table} position={TOP}>
        <Made
          name={`podium-${theme.accent.slice(1)}`}
          build={() => writeGlb(podium(theme.accent).document('podium'))}
        />
        <ViroNode visible={!painted}>
          {'creature' in subject ? (
            <Figure
              key={subject.creature.key + subject.creature.speciesId}
              creature={subject.creature}
              height={height}
              at={MIDDLE}
              raised={PODIUM.height}
              clip={subject.creature.clip ?? 'idle'}
            />
          ) : 'keeper' in subject ? (
            <Figure keeper={subject.keeper} height={height} at={MIDDLE} raised={PODIUM.height} />
          ) : (
            <Thing id={subject.model} at={[0, 0.01, 0]} height={height} />
          )}
        </ViroNode>
      </ViroNode>
      <Air kind={mood.air} room={[2.2, 1.4, 1.8]} at={[0, 1.4, 0]} size={0.05} amount={60} />
    </>
  );
}
