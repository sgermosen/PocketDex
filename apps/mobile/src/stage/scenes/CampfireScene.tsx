/** The end of the day: a fire, a tent and everybody who was there today. */
import { writeGlb } from '@game/glb';
import { ViroNode } from '@reactvision/react-viro';
import { useEffect, useMemo } from 'react';
import type { StageScene } from '../../contracts/stage.ts';
import { useGame } from '../../state/index.ts';
import { castMember } from '../actors/cast.ts';
import type { Clip } from '../actors/clips.ts';
import { Figure } from '../actors/Figure.tsx';
import { Made } from '../actors/Model.tsx';
import type { Pose2 } from '../actors/pilot.ts';
import { SOLID } from '../clay/kit.ts';
import { lightString, seat, tent } from '../clay/camp.ts';
import { Air } from '../look/Air.tsx';
import { campNight } from '../look/moods.ts';
import { Weather } from '../look/Weather.tsx';
import { loop } from '../loop.ts';
import { seeded } from '../math.ts';
import { useQuality } from '../use-quality.ts';
import { ring } from './camp-ring.ts';
import { realmOf, themeOf } from './colours.ts';
import { Fire } from './Fire.tsx';
import { Island } from './Island.tsx';
import { Scenery } from './Scenery.tsx';
import { stageHeight } from './sizes.ts';
import { useFit, useShot } from './use-shot.ts';

const GROUND = { radius: 9, flat: 2.2 };
const FRIEND = 0.66;
const KEEPER_M = 1.02;

/** Now and then somebody laughs, waves or tells something. */
const IDEAS: Clip[] = ['happy', 'wave', 'talk', 'wave', 'talk'];

export function CampfireScene({ scene }: { scene: Extract<StageScene, { kind: 'campfire' }> }) {
  const quality = useQuality();
  const home = useGame((state) => state.player?.realm);
  const theme = themeOf(home);
  const realm = home ? realmOf(home) : undefined;
  const mood = useMemo(() => campNight(theme), [theme]);
  const places = useMemo(() => ring(scene.friends.length), [scene.friends.length]);
  const distance = useFit(3.5, 2.6, 40, 0.94);
  useShot({ target: [0, 0.62, -0.25], yaw: 0, pitch: 15, distance, fov: 40 }, { yaw: 35, pitch: [7, 34], zoom: [0.6, 1.2] });

  const keys = scene.friends.map((friend) => friend.key).join();
  useEffect(() => {
    const dice = seeded(keys);
    const names = keys.split(',');
    let next = 1.5;
    return loop.onFrame(({ dt }) => {
      next -= dt;
      if (next > 0) return;
      next = 1.6 + dice() * 2.2;
      const actor = castMember(names[Math.floor(dice() * names.length)] ?? '')?.actor();
      if (dice() < 0.25) actor?.hop();
      else actor?.once(IDEAS[Math.floor(dice() * IDEAS.length)]!);
    });
  }, [keys]);

  return (
    <>
      <Weather mood={mood} shadowWidth={6} shadowMap={quality.shadowMap} />
      <Island theme={theme} id="camp" shape={GROUND} horizon={8.5} />
      {realm ? <Scenery realm={realm} layout="camp" /> : null}
      <Fire />
      <ViroNode position={[-1.75, 0, -2.5]} rotation={[0, 32, 0]}>
        <Made name={`camp-tent-${theme.accent.slice(1)}`} build={() => writeGlb(tent(theme.accent, '#fff3df').document('tent'))} />
      </ViroNode>
      <Made name="camp-string" build={() => writeGlb(lightString([-0.7, 2.15, -3], [2.5, 1.95, -2.2], ['#ffd166', '#ff8a6b', '#8fe0c0', '#8fc4ff']).document('string', SOLID))} />
      <Made name="camp-lights" build={() => writeGlb(lightString([-0.7, 2.15, -3], [2.5, 1.95, -2.2], ['#ffd166', '#ff8a6b', '#8fe0c0', '#8fc4ff']).document('lights', ['glow']))} material="lamp" shadow={false} />
      <ViroNode position={[1.02, 0, 0.38]} rotation={[0, -112, 0]}>
        <Made name="camp-seat" build={() => writeGlb(seat().document('seat'))} />
      </ViroNode>
      <Figure keeper={scene.keeper} height={KEEPER_M} at={KEEPER_AT} ground={onSeat} clip="sit" raised={0} />
      {scene.friends.slice(0, places.length).map((friend, i) => (
        <Figure key={friend.key} creature={friend} height={FRIEND * stageHeight(friend)} at={places[i]!} clip={friend.clip ?? (i % 5 === 3 ? 'sleep' : 'idle')} />
      ))}
      <Air kind="fireflies" room={[2.6, 1.1, 1.6]} at={[0, 1.2, -1.2]} size={0.05} amount={46} />
    </>
  );
}
const KEEPER_AT: Pose2 = { x: 1.04, z: 0.36, yaw: -62 };
const onSeat = (): number => 0.17;
