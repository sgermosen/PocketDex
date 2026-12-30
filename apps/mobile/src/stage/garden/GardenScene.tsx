/** The meadow behind Nana's house: all friends, three dream pots, and the doors to the stall, the wardrobe and the picture frame. */
import { writeGlb } from '@game/glb';
import { ViroNode } from '@reactvision/react-viro';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { StageCreature, StageScene, StageTap } from '../../contracts/stage.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import { speciesOf } from '../actors/Creature.tsx';
import type { FigureProps } from '../actors/Figure.tsx';
import { Figure } from '../actors/Figure.tsx';
import { Made } from '../actors/Model.tsx';
import { cameraNow } from '../camera/now.ts';
import type { Limits } from '../camera/rig.ts';
import { rig } from '../camera/rig.ts';
import type { Shot } from '../camera/shots.ts';
import { firePlace, seat } from '../clay/camp.ts';
import { hedge, photoSpot, stall, wardrobe } from '../clay/garden.ts';
import { Air } from '../look/Air.tsx';
import { miniature } from '../look/moods.ts';
import { Weather } from '../look/Weather.tsx';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { clamp } from '../math.ts';
import { size } from '../place.ts';
import type { QualityLevel } from '../quality.ts';
import { realmOf, themeOf } from '../scenes/colours.ts';
import { Fire } from '../scenes/Fire.tsx';
import { Island } from '../scenes/Island.tsx';
import { Scenery, Thing } from '../scenes/Scenery.tsx';
import { stageHeight } from '../scenes/sizes.ts';
import { useFit, useShot } from '../scenes/use-shot.ts';
import { createSpring } from '../spring.ts';
import { useGround, useTarget } from '../targets.ts';
import { useQuality } from '../use-quality.ts';
import type { Life, Thing2 } from './life.ts';
import { createLife } from './life.ts';
import { Pot } from './Pots.tsx';
import { whoIsHere } from './who.ts';

const GROUND = { radius: 10.5, flat: 6.6 };
const FRIEND_M = 0.74;
/** Friends that can be seen at once. */
const MOST: Record<QualityLevel, number> = { high: 25, normal: 17, low: 9 };
const POTS: readonly V3[] = [[-1.55, 0, 3.75], [0, 0, 4.05], [1.55, 0, 3.75]];
const LIMITS: Limits = { yaw: null, pitch: [8, 64], zoom: [0.32, 1.5] };
const DAY_MS = 86_400_000;

type Door = Extract<StageTap, { on: 'door' }>['door'];
interface Place extends Thing2 {
  yaw: number;
}
const FURNITURE = {
  stall: { x: 4.35, z: -2.7, yaw: -40, room: 1.35, nice: true },
  wardrobe: { x: -4.5, z: -2.7, yaw: 40, room: 1.05, nice: true },
  photo: { x: 4.75, z: 1.5, yaw: -66, room: 1.25, nice: true },
  campfire: { x: 0.2, z: -4.5, yaw: 0, room: 0.85, nice: true },
  bench: { x: -4.85, z: 1.3, yaw: 66, room: 0.95 },
  chime: { x: -2.35, z: -5.3, yaw: 20, room: 0.4 },
  basket: { x: 2.9, z: 3.5, yaw: -24, room: 0.55, nice: true },
} as const satisfies Record<string, Place>;
const THINGS: Thing2[] = [...Object.values(FURNITURE), ...POTS.map(([x, , z]) => ({ x, z, room: 0.62, nice: true }))];

/** Something that can be opened: a tap makes it jump for joy, and the screen behind it opens. */
function DoorTo({ door, place, height, children }: { door: Door; place: Place; height: number; children: React.ReactNode }) {
  const node = useRef<ViroNode>(null);
  const [spring] = useState(() => createSpring(170, 11));
  useEffect(
    () =>
      loop.onFrame(({ dt }) => {
        if (spring.quiet) return;
        const by = spring.step(dt);
        size(node, [1 - by * 0.4, 1 + by, 1 - by * 0.4]);
      }),
    [spring],
  );
  useTarget(() => ({ at: [place.x, height * 0.5, place.z], radius: height * 0.58, tap: { on: 'door', door }, onTap: () => spring.push(3) }));
  return (
    <ViroNode position={[place.x, 0, place.z]} rotation={[0, place.yaw, 0]}>
      <ViroNode ref={node}>{children}</ViroNode>
    </ViroNode>
  );
}

function Friend({ creature, life, held }: { creature: StageCreature; life: Life; held: boolean }) {
  const { key, speciesId } = creature;
  const [start] = useState(() => life.start(key));
  const begun = useRef(false);
  const drive: NonNullable<FigureProps['drive']> = (pilot, _dt, time, actor) => {
    if (!begun.current && actor) {
      begun.current = true;
      if (start.clip === 'sleep') actor.set('sleep');
    }
    const wish = life.step(key, time, pilot.at, pilot.walking);
    const mate = life.mateOf(key);
    const other = mate ? life.placeOf(mate) : undefined;
    if (held) pilot.face(cameraNow.position);
    else if (other && !pilot.walking) pilot.face([other.x, 0, other.z]);
    if (!wish) return;
    if (wish.go) {
      actor?.set('idle');
      pilot.go(wish.go);
      return;
    }
    actor?.set(wish.clip);
    if (wish.act === 'hop') actor?.hop();
    else if (wish.act === 'trick') actor?.trick(speciesOf(speciesId)?.trick.id ?? 'sparks');
    else if (wish.act) actor?.once(wish.act);
  };
  return <Figure creature={creature} height={FRIEND_M * stageHeight(creature)} speed={0.62} at={start.at} drive={drive} />;
}

export function GardenScene({ scene }: { scene: Extract<StageScene, { kind: 'garden' }> }) {
  const { focus } = scene;
  const quality = useQuality();
  const player = useGame((state) => state.player);
  const home = player?.realm;
  const theme = themeOf(home);
  const realm = home ? realmOf(home) : undefined;
  const { creatures, buddy, pots } = player ?? {};

  const [{ day, late }] = useState(() => {
    const local = services.clock.now() + services.clock.tz() * 60_000;
    const hour = Math.floor((local % DAY_MS) / 3_600_000);
    return { day: Math.floor(local / DAY_MS), late: hour >= 20 || hour < 6 };
  });
  const mood = useMemo(() => miniature(theme, 'garden', { dim: late ? 0.72 : 0 }), [theme, late]);

  const most = MOST[quality.level];
  const friends = useMemo(
    () => whoIsHere(Object.values(creatures ?? {}), { most, buddy, focus, day }).map(({ uid, speciesId, prismatic, size: tall }): StageCreature => ({ key: uid, speciesId, prismatic, size: tall })),
    [creatures, most, buddy, focus, day],
  );
  const names = friends.map((friend) => friend.key).join();
  const life = useMemo(() => createLife(names ? names.split(',') : [], { wide: 5.4, deep: 5, things: THINGS, sleepy: late ? 0.55 : 0.14, walkers: quality.lively }, `${day}:${names}`), [names, late, quality.lively, day]);

  // ---------------------------------------------------------------- camera
  const wide = useFit(6.1, 5.4, 40, 0.98);
  const close = useFit(1.35, 1.35, 40, 0.6);
  const [spot, setSpot] = useState<V3>([0, 0.35, 0.2]);
  const shot = useMemo<Shot>(() => ({ target: spot, yaw: 0, pitch: 27, distance: wide, fov: 40 }), [spot, wide]);
  useShot(shot, LIMITS);
  const latest = useRef(shot);
  useEffect(() => {
    latest.current = shot;
  });
  const chosen = friends.find((friend) => friend.key === focus);
  const tall = chosen ? FRIEND_M * stageHeight(chosen) : 0;
  useEffect(() => {
    if (!focus || !tall) return;
    life.hold(focus, loop.frame.time);
    rig.settleYaw(rig.yaw);
    rig.allow({ yaw: null, pitch: [4, 40], zoom: [0.7, 1.6] });
    const stop = loop.onFrame(() => {
      const at = life.placeOf(focus);
      if (at) rig.aim({ target: [at.x, tall * 0.55, at.z], pitch: 11, distance: close }, 0.24);
    });
    return () => {
      stop();
      life.hold(undefined, loop.frame.time);
      rig.allow(LIMITS);
      rig.aim(latest.current, 0.3);
    };
  }, [focus, tall, life, close]);
  const fog = useRef<[number, number]>([20, 40]);
  useEffect(
    () =>
      loop.onFrame(() => {
        fog.current = [rig.shot.distance + 5, rig.shot.distance + 17];
      }),
    [],
  );
  // a tap on the grass: let us look over there
  useGround(([x, , z]) => {
    const away = Math.hypot(x, z);
    const inside = away > 4 ? 4 / away : 1;
    if (!focus) setSpot([clamp(x * inside, -4, 4), 0.35, clamp(z * inside, -4, 4)]);
    return null;
  });

  return (
    <>
      <Weather mood={mood} shadowWidth={13} shadowMap={quality.shadowMap} fogAt={fog} />
      <Island theme={theme} id="garden" shape={GROUND} horizon={11} />
      <Made name={`hedge-${theme.ground.slice(1)}-${theme.accent.slice(1)}`} build={() => writeGlb(hedge(theme.ground, theme.accent, 7.4).document('hedge'))} />
      {realm ? <Scenery realm={realm} layout="garden" /> : null}
      <DoorTo door="stall" place={FURNITURE.stall} height={2.6}>
        <Made name={`stall-${theme.accent.slice(1)}`} build={() => writeGlb(stall(theme.accent).document('stall'))} />
      </DoorTo>
      <DoorTo door="wardrobe" place={FURNITURE.wardrobe} height={2.3}>
        <Made name={`wardrobe-${theme.accent.slice(1)}`} build={() => writeGlb(wardrobe(theme.accent).document('wardrobe'))} />
      </DoorTo>
      <DoorTo door="photo" place={FURNITURE.photo} height={1.9}>
        <Made name={`photo-${theme.accent.slice(1)}`} build={() => writeGlb(photoSpot(theme.accent).document('photo'))} />
      </DoorTo>
      <DoorTo door="campfire" place={FURNITURE.campfire} height={1}>
        {late ? <Fire light={16} /> : <Made name="camp-fire" build={() => writeGlb(firePlace().document('fire'))} />}
      </DoorTo>
      <ViroNode position={[-1.15, 0, -4.7]} rotation={[0, 82, 0]}>
        <Made name="camp-seat" build={() => writeGlb(seat().document('seat'))} />
      </ViroNode>
      <Thing id="garden-bench" at={[FURNITURE.bench.x, 0, FURNITURE.bench.z]} yaw={FURNITURE.bench.yaw} height={1.05} />
      <Thing id="wind-chime" at={[FURNITURE.chime.x, 0, FURNITURE.chime.z]} yaw={FURNITURE.chime.yaw} height={2.1} />
      <Thing id="picnic-basket" at={[FURNITURE.basket.x, 0, FURNITURE.basket.z]} yaw={FURNITURE.basket.yaw} height={0.62} />
      <Thing id="garden-lamp" at={[-6.3, 0, -0.8]} yaw={70} height={2.1} />
      <Thing id="garden-lamp" at={[2.6, 0, -5.9]} yaw={-10} height={2.3} />
      {(pots ?? []).slice(0, POTS.length).map((pot, i, all) => (
        <Pot key={pot.id} pot={pot} at={POTS[all.length === 1 ? 1 : i]!} />
      ))}
      {friends.map((friend) => (
        <Friend key={`${friend.key}-${names.length}`} creature={friend} life={life} held={friend.key === focus} />
      ))}
      <Air kind={late ? 'fireflies' : mood.air} room={[6, 2.2, 5]} at={[0, 2, 0]} size={0.085} amount={90} />
    </>
  );
}
