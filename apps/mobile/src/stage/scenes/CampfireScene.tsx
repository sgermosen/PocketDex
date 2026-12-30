/** The end of the day: a fire, a tent and everybody who was there today. */
import { writeGlb } from '@game/glb';
import { ViroNode, ViroOmniLight, ViroQuad } from '@reactvision/react-viro';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { StageScene } from '../../contracts/stage.ts';
import { useGame } from '../../state/index.ts';
import { castMember } from '../actors/cast.ts';
import type { Clip } from '../actors/clips.ts';
import { Figure } from '../actors/Figure.tsx';
import { Made } from '../actors/Model.tsx';
import type { Pose2 } from '../actors/pilot.ts';
import { firePlace, lightString, seat, tent, tongue } from '../clay/camp.ts';
import { SOLID } from '../clay/kit.ts';
import { Particles } from '../effects/Effects.tsx';
import type { Layer } from '../effects/recipes.ts';
import { Air } from '../look/Air.tsx';
import { paint } from '../look/materials.ts';
import { campNight } from '../look/moods.ts';
import { spriteMaterial, useSprites } from '../look/sprite-materials.ts';
import { Weather } from '../look/Weather.tsx';
import { loop } from '../loop.ts';
import { seeded } from '../math.ts';
import { size, turn } from '../place.ts';
import { useQuality } from '../use-quality.ts';
import { ring } from './camp-ring.ts';
import { realmOf, themeOf } from './colours.ts';
import { Island } from './Island.tsx';
import { Scenery } from './Scenery.tsx';
import { stageHeight } from './sizes.ts';
import { useFit, useShot } from './use-shot.ts';

/** On a low phone the card of the day sends the camera 15 m away: the edge has to lie below the picture there as well. */
const GROUND = { radius: 14, flat: 2.2 };
const SPARKS: Layer = {
  sprite: 'glow',
  colors: ['#ffb54d', '#ff7a2e'],
  count: 26,
  over: 2,
  life: [1.2, 2.2],
  size: [0.07, 0.01],
  room: [0.12, 0.05, 0.12],
  height: 0.3,
  speed: [
    [-0.14, 0.5, -0.14],
    [0.14, 1.05, 0.14],
  ],
  shine: true,
};
const TONGUES = [
  { at: [0, 0.1, 0], width: 0.62, height: 0.74, turn: 0 },
  { at: [-0.1, 0.08, 0.06], width: 0.42, height: 0.5, turn: 14 },
  { at: [0.11, 0.08, 0.04], width: 0.44, height: 0.46, turn: -16 },
  { at: [0.02, 0.08, -0.1], width: 0.42, height: 0.56, turn: -6 },
] as const;
const FRIEND = 0.66;
const KEEPER_M = 1.02;

function Fire() {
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
        turn(latest.current[i]!, [
          Math.sin(time * 3.1 + i) * 5,
          time * 40 * (i % 2 ? 1 : -1),
          lean + Math.sin(time * 4.3 + i * 1.7) * 5,
        ]);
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
      <ViroOmniLight
        position={[0, 0.85, 0.15]}
        color="#ff9a48"
        intensity={13 * glow}
        attenuationStartDistance={0.6}
        attenuationEndDistance={7}
      />
      {halo ? (
        <ViroQuad
          position={[0, 0.5, -0.1]}
          width={3.4 * glow}
          height={3 * glow}
          opacity={0.5}
          transformBehaviors={['billboard']}
          materials={[halo]}
          shadowCastingBitMask={0}
          renderingOrder={6}
          ignoreEventHandling
        />
      ) : null}
      {sprites ? <Particles layer={SPARKS} file={sprites.glow!} height={1} grow={1} endless /> : null}
    </>
  );
}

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
  useShot(
    { target: [0, 0.62, -0.25], yaw: 0, pitch: 15, distance, fov: 40 },
    { yaw: 35, pitch: [7, 34], zoom: [0.6, 1.2] },
  );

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
        <Made
          name={`camp-tent-${theme.accent.slice(1)}`}
          build={() => writeGlb(tent(theme.accent, '#fff3df').document('tent'))}
        />
      </ViroNode>
      <Made
        name="camp-string"
        build={() =>
          writeGlb(
            lightString([-0.7, 2.15, -3], [2.5, 1.95, -2.2], ['#ffd166', '#ff8a6b', '#8fe0c0', '#8fc4ff']).document(
              'string',
              SOLID,
            ),
          )
        }
      />
      <Made
        name="camp-lights"
        build={() =>
          writeGlb(
            lightString([-0.7, 2.15, -3], [2.5, 1.95, -2.2], ['#ffd166', '#ff8a6b', '#8fe0c0', '#8fc4ff']).document(
              'lights',
              ['glow'],
            ),
          )
        }
        material="lamp"
        shadow={false}
      />
      <ViroNode position={[1.02, 0, 0.38]} rotation={[0, -112, 0]}>
        <Made name="camp-seat" build={() => writeGlb(seat().document('seat'))} />
      </ViroNode>
      <Figure keeper={scene.keeper} height={KEEPER_M} at={KEEPER_AT} ground={onSeat} clip="sit" raised={0} />
      {scene.friends.slice(0, places.length).map((friend, i) => (
        <Figure
          key={friend.key}
          creature={friend}
          height={FRIEND * stageHeight(friend)}
          at={places[i]!}
          clip={friend.clip ?? (i % 5 === 3 ? 'sleep' : 'idle')}
        />
      ))}
      <Air kind="fireflies" room={[2.6, 1.1, 1.6]} at={[0, 1.2, -1.2]} size={0.05} amount={46} />
    </>
  );
}
const KEEPER_AT: Pose2 = { x: 1.04, z: 0.36, yaw: -62 };
const onSeat = (): number => 0.17;
