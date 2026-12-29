/** Face to face with a creature in the scenery of its globe. The Mist covers it, a charm glows around it, its colours come back. */
import { ViroNode } from '@reactvision/react-viro';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { StageCue, StageScene } from '../../contracts/stage.ts';
import { castMember } from '../actors/cast.ts';
import { Figure } from '../actors/Figure.tsx';
import type { Pose2 } from '../actors/pilot.ts';
import { rig } from '../camera/rig.ts';
import { burst } from '../effects/Effects.tsx';
import { createHeroLight } from '../effects/hero-light.ts';
import type { MistState } from '../effects/Mist.tsx';
import { Mist, NO_MIST } from '../effects/Mist.tsx';
import type { RibbonRun } from '../effects/Ribbon.tsx';
import { Ribbon } from '../effects/Ribbon.tsx';
import { charmRecipe, elementLight, HEARTS, MIST_PUFF, TRUE_COLOURS } from '../effects/recipes.ts';
import { Air } from '../look/Air.tsx';
import { miniature } from '../look/moods.ts';
import { Weather } from '../look/Weather.tsx';
import { loop } from '../loop.ts';
import { createRamp, createTimeline } from '../timeline.ts';
import { useQuality } from '../use-quality.ts';
import { realmOf, themeOf } from './colours.ts';
import { GroundRing } from './GroundRing.tsx';
import { Island } from './Island.tsx';
import { Scenery } from './Scenery.tsx';
import { stageHeight } from './sizes.ts';
import { useCue } from './use-cue.ts';
import { useFit, useShot } from './use-shot.ts';

const HOME: Pose2 = { x: 0, z: 0, yaw: 0 };
const AWAY: Pose2 = { x: 2.6, z: -8, yaw: 160 };
const GROUND = { radius: 10, flat: 1.5, stones: 6 };
const RIBBON_S = 1.35;

export function EncounterScene({ scene }: { scene: Extract<StageScene, { kind: 'encounter' }> }) {
  const { creature, mist, charm } = scene;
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

  const [gone, setGone] = useState(false);
  const [hero] = useState(() => createHeroLight('heroA', creature.prismatic === true));
  const [show] = useState(createTimeline);
  const [wave] = useState(() => createRamp(-0.2));
  const [blast] = useState(() => createRamp(0));
  const veil = useRef<MistState>({ ...NO_MIST, amount: mist, colours: -0.2 });
  const ribbon = useRef<RibbonRun | null>(null);
  const pushed = useRef(-9);
  const free = useRef(false);

  useEffect(() => {
    if (!free.current) veil.current.amount = mist;
  }, [mist]);
  useEffect(
    () =>
      loop.onFrame(({ dt }) => {
        show.step(dt);
        hero.step(dt);
        veil.current.colours = wave.step(dt);
        veil.current.burst = blast.step(dt);
      }),
    [show, hero, wave, blast],
  );

  const actor = () => castMember(creature.key)?.actor();
  function trueColours(tint: [string, string]): void {
    free.current = true;
    ribbon.current = { start: loop.frame.time, seconds: RIBBON_S, color: tint[0] };
    hero.glowIn('#fff1cf', 1.5);
    rig.aim({ distance: rig.shot.distance * 0.88 }, 0.5);
    show.play([
      [RIBBON_S * 0.55, () => hero.cover.go(0.75, 0.3)],
      [
        RIBBON_S * 0.8,
        () => {
          burst({ recipe: TRUE_COLOURS, at: [0, 0, 0], height, tint });
          hero.cover.go(0, 0.7);
          blast.go(1, 0.9);
          wave.go(1.3, 1.5);
          rig.shake(0.35);
        },
      ],
      [RIBBON_S * 0.8 + 0.35, () => actor()?.once('happy')],
      [RIBBON_S * 0.8 + 1.1, () => burst({ recipe: HEARTS, at: [0, 0, 0], height })],
      [
        RIBBON_S * 0.8 + 1.8,
        () => {
          veil.current.amount = 0;
          actor()?.set('idle');
        },
      ],
    ]);
  }

  useCue((cue: StageCue) => {
    if (cue.cue === 'charm') {
      const { main, light } = elementLight(cue.element);
      burst({ recipe: charmRecipe(cue.element, cue.effect), at: [0, 0, 0], height });
      pushed.current = loop.frame.time;
      if (cue.effect === 'prickly') {
        burst({ recipe: MIST_PUFF, at: [0, 0, 0], height });
        rig.shake(0.2);
      } else {
        hero.flash(cue.effect === 'soft' ? light : main, cue.effect === 'soft' ? 1.6 : 1);
        if (cue.effect === 'soft') setTimeout(() => actor()?.hop(), 450);
      }
    } else if (cue.cue === 'mistPuff') {
      burst({ recipe: MIST_PUFF, at: [0, 0, 0], height });
      actor()?.hop();
    } else if (cue.cue === 'trueColours') trueColours(cue.tint);
    else if (cue.cue === 'leave' && cue.key === creature.key) {
      castMember(creature.key)?.pilot.go(AWAY);
      setTimeout(() => setGone(true), 5000);
    }
  });

  return (
    <>
      <Weather mood={mood} shadowWidth={7} shadowMap={quality.shadowMap} />
      <Island theme={theme} id={scene.realm} shape={GROUND} horizon={9.5} />
      {realm ? <Scenery realm={realm} layout="encounter" /> : null}
      {gone ? null : (
        <ViroNode>
          <Figure
            creature={creature}
            height={height}
            at={HOME}
            speed={1.15}
            material="heroA"
            clip={creature.clip ?? (mist > 0.02 && !free.current ? 'misted' : 'idle')}
          />
          <Mist state={veil} height={height} shell="mistA" hero="heroA" covered={mist > 0.3 && !free.current} />
        </ViroNode>
      )}
      <Ribbon run={ribbon} height={height} />
      {charm ? <GroundRing color={elementLight(charm).main} width={height * 2.2} pushed={pushed} /> : null}
      <Air kind={mood.air} room={[2.4, 1.5, 2]} at={[0, 1.3, -0.4]} size={0.055} amount={80} />
    </>
  );
}
