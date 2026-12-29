/** Cheer-Off: two rugs, one friend on each, and cheers that travel as rings of light. Who is tired sits down with a smile. */
import type { ElementId } from '@game/core';
import { writeGlb } from '@game/glb';
import { ViroNode } from '@reactvision/react-viro';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { StageCreature, StageScene } from '../../contracts/stage.ts';
import { castMember } from '../actors/cast.ts';
import type { Clip } from '../actors/clips.ts';
import { Figure } from '../actors/Figure.tsx';
import { Made } from '../actors/Model.tsx';
import type { Pose2 } from '../actors/pilot.ts';
import { rig } from '../camera/rig.ts';
import { bunting } from '../clay/camp.ts';
import { cushion, rug } from '../clay/podium.ts';
import { burst } from '../effects/Effects.tsx';
import { createHeroLight } from '../effects/hero-light.ts';
import { cheerRecipe, elementLight, gustRecipe } from '../effects/recipes.ts';
import { Swarm } from '../effects/Swarm.tsx';
import { CHEER_S, cheerLasts, cheerRing, cheerRings } from '../effects/ways.ts';
import { Air } from '../look/Air.tsx';
import { paint } from '../look/materials.ts';
import { miniature, mixHex } from '../look/moods.ts';
import { Weather } from '../look/Weather.tsx';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { createTimeline } from '../timeline.ts';
import { useQuality } from '../use-quality.ts';
import { realmOf, themeOf } from './colours.ts';
import { GroundRing } from './GroundRing.tsx';
import { Island } from './Island.tsx';
import { Scenery } from './Scenery.tsx';
import { stageHeight } from './sizes.ts';
import { useCue } from './use-cue.ts';
import { useFit, useShot } from './use-shot.ts';

type Side = 'own' | 'foe';
const GROUND = { radius: 10, flat: 2.6 };
const OWN: Pose2 = { x: -0.66, z: 1.0, yaw: 74 };
const FOE: Pose2 = { x: 0.78, z: -1.15, yaw: -30 };
/** Guests come and go here. */
const DOOR: Pose2 = { x: 3.6, z: -4.6, yaw: -40 };
/** Friends who watch: behind their team, on cushions. */
const BENCH: Pose2[] = [
  { x: -1.12, z: -1.95, yaw: 34 },
  { x: -1.86, z: -1.1, yaw: 50 },
  { x: -2.1, z: -2.4, yaw: 36 },
];
const SMALL = 0.7;
const RUG_M = 0.05;
const CUSHION_M = 0.15;
const onRug = (): number => RUG_M;
const onCushion = (): number => CUSHION_M;
const RINGS = 5;
const WHITE = ['#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff'];

interface Cheer {
  start: number;
  side: Side;
  power: number;
  element: ElementId;
}

export function MatchScene({ scene }: { scene: Extract<StageScene, { kind: 'match' }> }) {
  const { own, ownActive, foe, resting } = scene;
  const quality = useQuality();
  const theme = themeOf(scene.realm);
  const realm = realmOf(scene.realm);
  const distance = useFit(2.9, 2.9, 40, 0.96);
  useShot(
    { target: [0.02, 0.52, -0.1], yaw: 0, pitch: 17, distance, fov: 40 },
    { yaw: 24, pitch: [8, 34], zoom: [0.75, 1.15] },
  );
  const clear = Math.round(distance + 2.5);
  const mood = useMemo(() => miniature(theme, scene.realm, { clear }), [theme, scene.realm, clear]);

  const active = own[ownActive];
  const [show] = useState(createTimeline);
  const [ownLight] = useState(() => createHeroLight('heroA', false));
  const [foeLight] = useState(() => createHeroLight('heroB', false));
  const cheer = useRef<Cheer | null>(null);
  const [tone, setTone] = useState<ElementId | null>(null);
  const pushed = { own: useRef(-9), foe: useRef(-9) };

  useEffect(
    () =>
      loop.onFrame(({ dt }) => {
        show.step(dt);
        ownLight.step(dt);
        foeLight.step(dt);
        paint('heroA', 'stage_mist', [0, 0, 1, -0.2]);
        paint('heroB', 'stage_mist', [0, 0, 1, -0.2]);
      }),
    [show, ownLight, foeLight],
  );

  const mouth = (side: Side): V3 =>
    side === 'own'
      ? [OWN.x, RUG_M + (active ? stageHeight(active) : 1) * 0.55, OWN.z]
      : [FOE.x, RUG_M + (foe ? stageHeight(foe) : 1) * 0.55, FOE.z];
  const who = (side: Side): StageCreature | null | undefined => (side === 'own' ? active : foe);

  useCue((cue) => {
    if (cue.cue === 'leave' && foe && cue.key === foe.key) {
      castMember(foe.key)?.pilot.go(DOOR);
      return;
    }
    if (cue.cue !== 'cheer') return;
    const { side, element } = cue;
    const other: Side = side === 'own' ? 'foe' : 'own';
    const power = Math.min(1, Math.max(0, cue.power));
    const [from, to] = [who(side), who(other)];
    const { main, light } = elementLight(element);
    cheer.current = { start: loop.frame.time + 0.18, side, power, element };
    setTone(element);
    pushed[side].current = loop.frame.time;
    castMember(from?.key ?? '')
      ?.actor()
      ?.once('happy');
    burst({
      recipe: cheerRecipe(element, power),
      at: side === 'own' ? [OWN.x, RUG_M, OWN.z] : [FOE.x, RUG_M, FOE.z],
      height: from ? stageHeight(from) : 1,
    });
    (side === 'own' ? ownLight : foeLight).flash(light, 0.7, 1.2);
    show.play([
      [
        0.18 + CHEER_S,
        () => {
          // the cheer arrives like a warm wind: whoever gets it holds on tight, nobody falls over
          (other === 'own' ? ownLight : foeLight).flash(main, 0.9, 1 + power);
          pushed[other].current = loop.frame.time;
          burst({
            recipe: gustRecipe(element, power),
            at: other === 'own' ? [OWN.x, RUG_M, OWN.z] : [FOE.x, RUG_M, FOE.z],
            height: to ? stageHeight(to) : 1,
          });
          castMember(to?.key ?? '')
            ?.actor()
            ?.push(0.35 + 0.65 * power);
          if (power > 0.6) rig.shake((power - 0.6) * 0.9);
        },
      ],
    ]);
  });

  const [main, light] = tone ? [elementLight(tone).main, elementLight(tone).light] : ['#ffffff', '#ffffff'];
  const colors = useMemo(() => WHITE.map((_, i) => (i % 2 ? light : main)), [main, light]);
  const clipOf = (creature: StageCreature): Clip =>
    resting.includes(creature.key) ? 'sleep' : (creature.clip ?? 'idle');
  const [cool, warm] = [mixHex(theme.sky[0], '#8fb0e8', 0.55), theme.accent];
  const waiting = own.filter((_, i) => i !== ownActive);
  return (
    <>
      <Weather mood={mood} shadowWidth={6.5} shadowMap={quality.shadowMap} />
      <Island theme={theme} id={`match-${scene.realm}`} shape={GROUND} horizon={9} />
      {realm ? <Scenery realm={realm} layout="match" /> : null}
      <ViroNode position={[OWN.x, 0, OWN.z]}>
        <Made name={`rug-${warm.slice(1)}`} build={() => writeGlb(rug(warm, '#fff3df').document('rug'))} />
      </ViroNode>
      <ViroNode position={[FOE.x, 0, FOE.z]}>
        <Made name={`rug-${cool.slice(1)}`} build={() => writeGlb(rug(cool, '#fff3df').document('rug'))} />
      </ViroNode>
      <Made
        name={`bunting-${warm.slice(1)}-${cool.slice(1)}`}
        build={() =>
          writeGlb(
            bunting([-2.5, 2.5, -3.6], [2.7, 2.35, -3.9], [warm, '#fff3df', cool, '#ffd166']).document('bunting'),
          )
        }
      />
      {own.slice(1).map((friend, i) => (
        <ViroNode key={friend.key} position={[BENCH[i % BENCH.length]!.x, 0, BENCH[i % BENCH.length]!.z]}>
          <Made
            name={`cushion-${warm.slice(1)}`}
            build={() => writeGlb(cushion(warm, '#fff3df').document('cushion'))}
          />
        </ViroNode>
      ))}

      {own.map((friend, i) => {
        const place = i === ownActive ? OWN : BENCH[waiting.indexOf(friend) % BENCH.length]!;
        const isActive = i === ownActive;
        return (
          <Figure
            key={friend.key}
            creature={friend}
            height={stageHeight(friend) * (isActive ? 1 : SMALL)}
            at={place}
            speed={1.7}
            ground={isActive ? onRug : onCushion}
            {...(isActive ? { material: 'heroA' as const } : {})}
            clip={clipOf(friend)}
          />
        );
      })}
      {foe ? (
        <Figure
          key={foe.key}
          creature={foe}
          height={stageHeight(foe)}
          at={FOE}
          from={DOOR}
          speed={2}
          ground={onRug}
          material="heroB"
          clip={clipOf(foe)}
        />
      ) : null}

      <GroundRing
        color={mixHex(warm, '#fff0c9', 0.5)}
        width={1.9}
        at={[OWN.x, 0.04, OWN.z]}
        opacity={0.55}
        pushed={pushed.own}
      />
      <GroundRing
        color={mixHex(cool, '#ffffff', 0.4)}
        width={1.9}
        at={[FOE.x, 0.04, FOE.z]}
        opacity={foe ? 0.55 : 0.2}
        pushed={pushed.foe}
      />
      <Swarm
        key={main}
        sprite="ring"
        blend="shine"
        colors={colors}
        turned={[0, 33, 0]}
        move={(i, time) => {
          const now = cheer.current;
          if (!now || i >= Math.min(RINGS, cheerRings(now.power)) || time - now.start > cheerLasts(now.power))
            return null;
          return cheerRing(i, time - now.start, mouth(now.side), mouth(now.side === 'own' ? 'foe' : 'own'), now.power);
        }}
      />
      <Air kind={mood.air} room={[2.4, 1.5, 2]} at={[0, 1.4, -0.4]} size={0.05} amount={60} />
    </>
  );
}
