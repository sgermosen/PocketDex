/** The garden: everybody who was ever helped lives here, with the dream pots in front of them and the ways to other things behind. */
import { writeGlb } from '@game/glb';
import { ViroNode } from '@reactvision/react-viro';
import type { ReactNode } from 'react';
import { useMemo } from 'react';
import type { StageScene } from '../../contracts/stage.ts';
import { useGame } from '../../state/index.ts';
import { Made } from '../actors/Model.tsx';
import { meadow, photoSpot, stall } from '../clay/garden.ts';
import { hills } from '../clay/hills.ts';
import { Air } from '../look/Air.tsx';
import { miniature } from '../look/moods.ts';
import { Weather } from '../look/Weather.tsx';
import { useGround, useTarget } from '../targets.ts';
import { useBounce } from '../use-bounce.ts';
import { useQuality } from '../use-quality.ts';
import { realmOf, themeOf } from './colours.ts';
import { GardenFriends } from './GardenFriends.tsx';
import { GardenPots } from './GardenPots.tsx';
import { guestsOf } from './garden-guests.ts';
import type { Door } from './garden-places.ts';
import { DOORS } from './garden-places.ts';
import { Scenery, Thing } from './Scenery.tsx';
import { useDaytime } from './use-daytime.ts';
import { useFit, useShot } from './use-shot.ts';

function Way({ to, children }: { to: Door; children: ReactNode }) {
  const { node, bounce } = useBounce();
  const { x, z, yaw, height, radius } = DOORS[to];
  useTarget(() => ({ at: [x, height / 2, z], radius, tap: { on: 'door', to }, onTap: () => bounce() }));
  return (
    <ViroNode position={[x, 0, z]} rotation={[0, yaw, 0]}>
      <ViroNode ref={node}>{children}</ViroNode>
    </ViroNode>
  );
}

export function GardenScene({ scene: _ }: { scene: Extract<StageScene, { kind: 'garden' }> }) {
  const quality = useQuality();
  const { day, part } = useDaytime();
  const creatures = useGame((state) => state.player.creatures);
  const team = useGame((state) => state.player.team);
  const buddy = useGame((state) => state.player.buddy);
  const pots = useGame((state) => state.player.pots);
  const home = useGame((state) => state.player.realm);
  const theme = themeOf(home);
  const realm = realmOf(home);
  const distance = useFit(4.6, 5.2, 42, 0.96);
  const dim = part === 'night' ? 0.8 : part === 'dusk' ? 0.35 : 0;
  const mood = useMemo(() => miniature(theme, 'garden', { dim, clear: distance + 5 }), [theme, dim, distance]);
  const friends = useMemo(
    () => guestsOf({ creatures, team, buddy }, Math.min(quality.lively, 25), day),
    [creatures, team, buddy, quality.lively, day],
  );
  useShot(
    { target: [0, 0.35, -0.75], yaw: 0, pitch: 24, distance, fov: 42 },
    { yaw: 60, pitch: [10, 50], zoom: [0.35, 1.15] },
  );
  useGround((at) => ({ on: 'ground', pos: { x: at[0], y: -at[2] } }));
  const dress = [theme.ground, theme.groundAlt, theme.path, theme.accent, theme.fog].map((c) => c.slice(1)).join('');
  const accent = theme.accent.slice(1);
  return (
    <>
      <Weather mood={mood} shadowWidth={9} shadowAt={[0, 0, -1]} shadowMap={quality.shadowMap} />
      <Made name={`garden-meadow-${dress}`} build={() => writeGlb(meadow(theme).document('meadow'))} />
      <Made
        name={`hills-garden-9.5-${dress}`}
        build={() => writeGlb(hills(theme, 'garden', 9.5).document('hills'))}
        shadow={false}
      />
      {realm ? <Scenery realm={realm} layout="garden" /> : null}
      <Way to="shop">
        <Made
          name={`garden-stall-${accent}`}
          build={() => writeGlb(stall(theme.accent, '#fff3df').document('stall'))}
        />
      </Way>
      <Way to="wardrobe">
        <Thing id="coat-stand" at={[0, 0, 0]} height={DOORS.wardrobe.height} />
      </Way>
      <Way to="photo">
        <Made name={`garden-photo-${accent}`} build={() => writeGlb(photoSpot(theme.accent).document('photo'))} />
      </Way>
      <Thing id="garden-lamp" at={[-2.9, 0, -2.6]} yaw={20} height={1.7} />
      <Thing id="garden-lamp" at={[2.95, 0, -2.2]} yaw={-160} height={1.7} />
      <GardenPots pots={pots} />
      <GardenFriends friends={friends} buddy={buddy} />
      <Air
        kind={part === 'night' ? 'fireflies' : mood.air}
        room={[3.4, 1.4, 3.4]}
        at={[0, 1.4, -0.8]}
        size={0.06}
        amount={40}
      />
    </>
  );
}
