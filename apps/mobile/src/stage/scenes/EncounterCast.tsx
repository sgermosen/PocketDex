/**
 * What happens in an encounter, wherever it is seen: in the scenery of a globe or on the carpet at home. The Mist covers somebody, a charm
 * glows around it, its colours come back. Everything lies around the feet of the place that this is put into.
 */
import { ViroNode } from '@reactvision/react-viro';
import { useEffect, useRef, useState } from 'react';
import type { StageCue, StageScene } from '../../contracts/stage.ts';
import type { Actor } from '../actors/Body.tsx';
import { castMember } from '../actors/cast.ts';
import { Figure } from '../actors/Figure.tsx';
import type { Pose2 } from '../actors/pilot.ts';
import { burst } from '../effects/Effects.tsx';
import { createHeroLight } from '../effects/hero-light.ts';
import type { MistState } from '../effects/Mist.tsx';
import { Mist, NO_MIST } from '../effects/Mist.tsx';
import type { RibbonRun } from '../effects/Ribbon.tsx';
import { Ribbon } from '../effects/Ribbon.tsx';
import { charmRecipe, elementLight, HEARTS, MIST_PUFF, TRUE_COLOURS } from '../effects/recipes.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { place } from '../place.ts';
import { createRamp, createTimeline } from '../timeline.ts';
import { GroundRing } from './GroundRing.tsx';
import { useCue } from './use-cue.ts';

const HOME: Pose2 = { x: 0, z: 0, yaw: 0 };
const RIBBON_S = 1.35;

export interface EncounterCastProps
  extends Pick<Extract<StageScene, { kind: 'encounter' }>, 'creature' | 'mist' | 'charm'> {
  /** Metres that it is tall here. */
  height: number;
  speed: number;
  /** Where it stands. Another place, and it walks there. */
  at?: Pose2;
  /** Where it wanders off to, and how. */
  leaveTo: Pose2 & {
    /** Seconds until it is gone. */
    after: number;
    /** It is still in sight then: a puff of Mist takes it away. */
    puff?: boolean;
  };
  /** Height of its feet in the world: the shaders measure from there. */
  floor?: number;
  /** On stage the camera plays along. In the real room it is in somebody's hand. */
  camera?: { closer(): void; shake(strength: number): void };
  /** Its model is there. */
  onReady?: () => void;
}

export function EncounterCast({
  creature,
  mist,
  charm,
  height,
  speed,
  at = HOME,
  leaveTo,
  floor = 0,
  camera,
  onReady,
}: EncounterCastProps) {
  const [gone, setGone] = useState(false);
  const [hero] = useState(() => createHeroLight('heroA', creature.prismatic === true));
  const [show] = useState(createTimeline);
  const [exit] = useState(createTimeline);
  const [wave] = useState(() => createRamp(-0.2));
  const [blast] = useState(() => createRamp(0));
  const veil = useRef<MistState>({ ...NO_MIST, amount: mist, colours: -0.2 });
  const ribbon = useRef<RibbonRun | null>(null);
  const pushed = useRef(-9);
  const free = useRef(false);
  /** The Mist and the lights go where it goes. */
  const around = useRef<ViroNode>(null);

  const actor = (): Actor | null | undefined => castMember(creature.key)?.actor();
  const feet = (): V3 => {
    const { x, z } = castMember(creature.key)?.pilot.at ?? at;
    return [x, 0, z];
  };

  useEffect(() => {
    if (!free.current) veil.current.amount = mist;
  }, [mist]);
  useEffect(
    () =>
      loop.onFrame(({ dt }) => {
        show.step(dt);
        exit.step(dt);
        hero.step(dt);
        veil.current.colours = wave.step(dt);
        veil.current.burst = blast.step(dt);
        const pilot = castMember(creature.key)?.pilot;
        if (pilot) place(around, [pilot.at.x, 0, pilot.at.z]);
      }),
    [show, exit, hero, wave, blast, creature.key],
  );

  function trueColours(tint: [string, string]): void {
    free.current = true;
    ribbon.current = { start: loop.frame.time, seconds: RIBBON_S, color: tint[0] };
    hero.glowIn('#fff1cf', 1.5);
    camera?.closer();
    show.play([
      [RIBBON_S * 0.55, () => hero.cover.go(0.75, 0.3)],
      [
        RIBBON_S * 0.8,
        () => {
          burst({ recipe: TRUE_COLOURS, at: feet(), height, tint });
          hero.cover.go(0, 0.7);
          blast.go(1, 0.9);
          wave.go(1.3, 1.5);
          camera?.shake(0.35);
        },
      ],
      [RIBBON_S * 0.8 + 0.35, () => actor()?.once('happy')],
      [RIBBON_S * 0.8 + 1.1, () => burst({ recipe: HEARTS, at: feet(), height })],
      [
        RIBBON_S * 0.8 + 1.8,
        () => {
          veil.current.amount = 0;
          actor()?.set('idle');
        },
      ],
    ]);
  }

  function leave(): void {
    castMember(creature.key)?.pilot.go(leaveTo);
    exit.play([
      [
        leaveTo.after,
        () => {
          if (leaveTo.puff) burst({ recipe: MIST_PUFF, at: feet(), height });
          setGone(true);
        },
      ],
    ]);
  }

  useCue((cue: StageCue) => {
    if (cue.cue === 'charm') {
      const { main, light } = elementLight(cue.element);
      burst({ recipe: charmRecipe(cue.element, cue.effect), at: feet(), height });
      pushed.current = loop.frame.time;
      if (cue.effect === 'prickly') {
        burst({ recipe: MIST_PUFF, at: feet(), height });
        camera?.shake(0.2);
      } else {
        hero.flash(cue.effect === 'soft' ? light : main, cue.effect === 'soft' ? 1.6 : 1);
        if (cue.effect === 'soft') setTimeout(() => actor()?.hop(), 450);
      }
    } else if (cue.cue === 'mistPuff') {
      burst({ recipe: MIST_PUFF, at: feet(), height });
      actor()?.hop();
    } else if (cue.cue === 'trueColours') trueColours(cue.tint);
    else if (cue.cue === 'leave' && cue.key === creature.key) leave();
  });

  return (
    <>
      {gone ? null : (
        <Figure
          creature={creature}
          height={height}
          at={at}
          speed={speed}
          material="heroA"
          {...(onReady ? { onReady } : {})}
          clip={creature.clip ?? (mist > 0.02 && !free.current ? 'misted' : 'idle')}
        />
      )}
      <ViroNode ref={around} position={[at.x, 0, at.z]}>
        {gone ? null : (
          <Mist
            state={veil}
            height={height}
            shell="mistA"
            hero="heroA"
            covered={mist > 0.3 && !free.current}
            floor={floor}
          />
        )}
        <Ribbon run={ribbon} height={height} floor={floor} />
        {charm ? <GroundRing color={elementLight(charm).main} width={height * 2.2} pushed={pushed} /> : null}
      </ViroNode>
    </>
  );
}
