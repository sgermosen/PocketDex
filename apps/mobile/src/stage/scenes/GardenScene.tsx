/** The garden: everybody who was ever helped lives here, with the dream pots in front of them and the ways to other things behind. */
import type { RealmDef } from '@game/core';
import { writeGlb } from '@game/glb';
import { ViroNode } from '@reactvision/react-viro';
import type { ReactNode } from 'react';
import { useEffect, useMemo, useState } from 'react';
import type { StageScene } from '../../contracts/stage.ts';
import { services } from '../../services/index.ts';
import { useDevice, useGame } from '../../state/index.ts';
import { feel } from '../../ui/feel.ts';
import { castMember } from '../actors/cast.ts';
import type { MadeProps } from '../actors/Model.tsx';
import { Made } from '../actors/Model.tsx';
import { blanket, dressingScreen, photoSpot, stall } from '../clay/garden.ts';
import { hills } from '../clay/hills.ts';
import { meadow } from '../clay/meadow.ts';
import { director } from '../director.ts';
import { useModel } from '../files/models.ts';
import { Air } from '../look/Air.tsx';
import { Weather } from '../look/Weather.tsx';
import { useGround, useTarget } from '../targets.ts';
import { useBounce } from '../use-bounce.ts';
import { useQuality } from '../use-quality.ts';
import { Butterflies } from './Butterflies.tsx';
import { realmOf, themeOf } from './colours.ts';
import { friendHeight, friendWidth } from './GardenFriend.tsx';
import { GardenFriends } from './GardenFriends.tsx';
import { GardenLights } from './GardenLights.tsx';
import { GardenPots } from './GardenPots.tsx';
import { guestsOf, knownOf } from './garden-guests.ts';
import { EVENING, GRASS, gardenMood, nightDress } from './garden-mood.ts';
import type { Door } from './garden-places.ts';
import { BALL, BASKET, BLANKET, DOORS, gardenWith, MOST_FRIENDS } from './garden-places.ts';
import type { Obstacle } from './garden-view.ts';
import { thingsInFront } from './garden-view.ts';
import { Thing } from './Scenery.tsx';
import { arrange } from './scenery.ts';
import { useDayOfVisit, useDaytime } from './use-daytime.ts';
import { lookedAt, useGardenView } from './use-garden-view.ts';

const CREAM = '#fff3df';
/** The furniture is a little smaller than it was modelled: the friends are the heroes here. */
const DOLLHOUSE = 0.92;

function Way({ to, children }: { to: Door; children: ReactNode }) {
  const { node, bounce } = useBounce();
  const { x, z, yaw, height, radius } = DOORS[to];
  useTarget(() => ({ at: [x, height / 2, z], radius, tap: { on: 'door', to }, onTap: () => bounce() }));
  return (
    <ViroNode position={[x, 0, z]} rotation={[0, yaw, 0]} scale={[DOLLHOUSE, DOLLHOUSE, DOLLHOUSE]}>
      <ViroNode ref={node}>{children}</ViroNode>
    </ViroNode>
  );
}

/** Lawn and hills. Other clothes are put on when they are there: until then nobody carries the ground away under anybody's feet. */
function Ground({ name, ...made }: MadeProps) {
  const [worn, wear] = useState(name);
  return [...new Set([worn, name])].map((one) => (
    <ViroNode key={one} visible={one === worn}>
      <Made {...made} name={one} lamps={false} onReady={() => wear(one)} />
    </ViroNode>
  ));
}

/** Things of the globe behind the fence. What stands in the garden as a door is not there a second time. */
function Around({ realm, few }: { realm: RealmDef; few: boolean }) {
  const things = useMemo(() => {
    const props = realm.props.filter(({ id }) => id !== 'coat-stand');
    // the first one would grow right out of the wardrobe
    return arrange({ ...realm, props }, 'garden').filter((_, i) => i > 0 && (!few || i % 2 === 1));
  }, [realm, few]);
  return things.map(({ key, ...thing }) => <Thing key={key} {...thing} />);
}

/** A finger is not only seen but heard: friends answer with their voice, things sound like every button. */
function useAnswers(): void {
  useEffect(
    () =>
      director.onTap(({ on }) => {
        // whoever cannot read hears the name of the friend now, and nobody else talks meanwhile
        const listens = useDevice.getState().settings.readAloud;
        if (on === 'pot' || on === 'door' || (on === 'creature' && listens)) return feel.tap();
        if (on !== 'creature') return;
        services.audio.play('voice-happy');
        services.haptics.play('soft');
      }),
    [],
  );
}

export function GardenScene({ scene: { focus, painted = false } }: { scene: Extract<StageScene, { kind: 'garden' }> }) {
  const quality = useQuality();
  const time = useDaytime();
  const content = useGame((state) => state.content);
  const all = useGame((state) => state.player.creatures);
  const creatures = useMemo(() => knownOf(all, content), [all, content]);
  const team = useGame((state) => state.player.team);
  const buddy = useGame((state) => state.player.buddy);
  const pots = useGame((state) => state.player.pots);
  const home = useGame((state) => state.player.realm);
  const [theme, realm] = [themeOf(home), realmOf(home)];
  const garden = gardenWith(pots.length);
  const { uid } = lookedAt(focus, pots);
  const watched = uid && creatures[uid] ? uid : null;
  // a phone that finds out right now that it is slow must not send anybody away in front of a child, and neither must midnight
  const [places] = useState(() => Math.min(quality.lively, MOST_FRIENDS));
  const day = useDayOfVisit();
  const friends = useMemo(
    () => guestsOf({ creatures, team, buddy }, places, day, watched ?? undefined),
    [creatures, team, buddy, places, day, watched],
  );
  const others = useMemo(
    () =>
      (seen: string): Obstacle[] => [
        ...friends.flatMap((friend) => {
          const at = friend.uid === seen ? undefined : castMember(friend.uid)?.pilot.goal;
          return at ? [{ x: at.x, z: at.z, height: friendHeight(friend), half: friendWidth(friend) / 2 }] : [];
        }),
        ...thingsInFront(garden, (pot) => !!pots[pot]?.seed),
      ],
    [friends, pots, garden],
  );
  const star = watched ? creatures[watched]! : null;
  // an egg is not as wide as the sofa that comes out of it: the camera steps back when the model arrives
  const model = useModel(star?.speciesId ?? '');
  const tall = star ? friendHeight(star) : 0;
  const size = star ? { tall, wide: tall * (model?.wide ?? 1) } : undefined;
  const distance = useGardenView(watched || !uid ? focus : undefined, size, pots, garden, others);
  const mood = useMemo(() => gardenMood(theme, time.part, distance + 5), [theme, time.part, distance]);
  useGround((at) => ({ on: 'ground', pos: { x: at[0], y: -at[2] } }));
  useAnswers();

  const atNight = time.part === 'night';
  const worn = useMemo(() => (atNight ? nightDress(theme) : theme), [atNight, theme]);
  const grass = atNight ? GRASS.night : GRASS.day;
  const dress = [grass, worn.ground, worn.groundAlt, worn.path, worn.accent, worn.fog, worn.sky[0]]
    .map((color) => color.slice(1))
    .join('');
  const accent = theme.accent.slice(1);
  return (
    <>
      <Weather mood={mood} shadowWidth={8.5} shadowAt={[0, 0, -0.8]} shadowMap={quality.shadowMap} />
      <Ground name={`garden-meadow-${dress}`} build={() => writeGlb(meadow(worn, grass).document('meadow'))} />
      <GardenPots pots={pots} garden={garden} />
      <ViroNode visible={!painted}>
        <GardenFriends friends={friends} buddy={buddy} pots={pots} garden={garden} time={time} watched={watched} />
      </ViroNode>
      <Way to="shop">
        <Made name={`garden-stall-${accent}`} build={() => writeGlb(stall(theme.accent, CREAM).document('stall'))} />
      </Way>
      <Way to="wardrobe">
        <ViroNode position={[0.1, 0, -0.16]}>
          <Made
            name={`garden-screen-${accent}`}
            build={() => writeGlb(dressingScreen(theme.accent).document('screen'))}
          />
        </ViroNode>
        <Thing id="coat-stand" at={[-0.12, 0, 0.12]} height={1.5} />
      </Way>
      <Way to="photo">
        <Made name={`garden-photo-${accent}`} build={() => writeGlb(photoSpot(theme.accent).document('photo'))} />
      </Way>
      <ViroNode position={[BLANKET.x, 0, BLANKET.z]} rotation={[0, BLANKET.yaw, 0]}>
        <Made name={`garden-blanket-${accent}`} build={() => writeGlb(blanket(theme.accent).document('blanket'))} />
      </ViroNode>
      <Thing id="picnic-basket" at={[BASKET.x, 0, BASKET.z]} yaw={BASKET.yaw} height={BASKET.tall} />
      <Thing id="yarn-ball" at={[BALL.x, 0, BALL.z]} yaw={BALL.yaw} height={BALL.tall} />
      <Ground
        name={`garden-hills-${dress}`}
        build={() => writeGlb(hills(worn, 'garden', 10, 100).document('hills'))}
        shadow={false}
      />
      {realm ? <Around realm={realm} few={quality.level === 'low'} /> : null}
      <GardenLights garden={garden} evening={EVENING[time.part]} />
      {time.part === 'night' ? null : <Butterflies garden={garden} count={quality.level === 'low' ? 1 : 3} />}
      <Air
        kind={time.part === 'night' ? 'fireflies' : mood.air}
        room={[3.2, 1.3, 3]}
        at={[0, 1.4, -0.8]}
        size={0.055}
        amount={36}
      />
    </>
  );
}
