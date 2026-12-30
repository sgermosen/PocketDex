/**
 * What happens in an encounter, wherever it is seen: in the scenery of a globe or on the carpet at home. The Mist covers somebody, a charm
 * glows around it, its colours come back. Everything lies around the feet of the place that this is put into.
 */
import { ViroNode } from '@reactvision/react-viro';
import { useEffect, useRef, useState } from 'react';
import type { StageCue, StageScene } from '../../contracts/stage.ts';
import type { Actor } from '../actors/Body.tsx';
import { SoftShadow } from '../actors/Body.tsx';
import { castMember } from '../actors/cast.ts';
import { Figure } from '../actors/Figure.tsx';
import type { Pose2 } from '../actors/pilot.ts';
import { burst } from '../effects/Effects.tsx';
import { Glory } from '../effects/Glory.tsx';
import { createHeroLight } from '../effects/hero-light.ts';
import type { MistState } from '../effects/Mist.tsx';
import { Mist, NO_MIST } from '../effects/Mist.tsx';
import type { RibbonRun } from '../effects/Ribbon.tsx';
import { Ribbon } from '../effects/Ribbon.tsx';
import { charmRecipe, elementLight, HEARTS, MIST_PUFF, SPARKLE, TRUE_COLOURS } from '../effects/recipes.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { mix } from '../math.ts';
import { place } from '../place.ts';
import type { Beat } from '../timeline.ts';
import { createRamp, createTimeline } from '../timeline.ts';
import { useCalm } from '../use-quality.ts';
import { GroundRing } from './GroundRing.tsx';
import { useCue } from './use-cue.ts';

const HOME: Pose2 = { x: 0, z: 0, yaw: 0 };
const RIBBON_S = 1.35;
const GREAT_M = 0.62;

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
  /** No camera can come closer: the friend floats up to this place in its own light when its colours are back, and stays there. */
  floats?: (from: Readonly<Pose2>) => V3;
  /** The screen draws this friend as long as its model is on the way. The drawn one answers every cue, this one only gets ready. */
  painted?: boolean;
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
  floats,
  painted = false,
  onReady,
}: EncounterCastProps) {
  const calm = useCalm();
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
  /** Its way through the air: how far it is, from where, and to where. */
  const [air] = useState(() => createRamp(0));
  const [glory] = useState(() => createRamp(0));
  const way = useRef<{ from: Readonly<Pose2>; to: V3; flies: boolean; y: number }>({
    from: at,
    to: [0, 0, 0],
    flies: false,
    y: 0,
  });
  /** The Mist and the lights go where it goes. */
  const around = useRef<ViroNode>(null);

  const actor = (): Actor | null | undefined => castMember(creature.key)?.actor();
  const feet = (): V3 => {
    const { x, z } = castMember(creature.key)?.pilot.at ?? at;
    return [x, way.current.y, z];
  };

  useEffect(() => {
    if (!free.current) veil.current.amount = mist;
  }, [mist]);
  useEffect(
    () =>
      loop.onFrame(({ dt, time }) => {
        show.step(dt);
        exit.step(dt);
        hero.step(dt);
        veil.current.colours = wave.step(dt);
        veil.current.burst = blast.step(dt);
        const pilot = castMember(creature.key)?.pilot;
        glory.step(dt);
        const high = air.step(dt);
        way.current.y = high * (way.current.to[1] + (calm ? 0 : Math.sin(time * 1.7) * 0.02));
        if (pilot && way.current.flies) {
          pilot.jump({
            x: mix(way.current.from.x, way.current.to[0], high),
            z: mix(way.current.from.z, way.current.to[2], high),
            yaw: pilot.at.yaw,
          });
          // from now on its feet decide again
          way.current.flies = high < 1;
        }
        if (pilot) place(around, [pilot.at.x, way.current.y, pilot.at.z]);
      }),
    [show, exit, hero, wave, blast, creature.key, glory, air, calm],
  );

  /** Sparks for the smallest friend fly as far as for a large one. */
  const great = floats ? Math.max(height, GREAT_M) : height;

  /** What is only for a real room: more light, and the friend comes up to the family. */
  const greatMoment: Beat[] = !floats
    ? []
    : [
        [
          RIBBON_S * 0.8,
          () => {
            glory.go(1, 0.5);
            hero.flash('#ffe2a0', 6, 1.2);
          },
        ],
        [
          // the wave of colours has run through it: the shaders measure from the floor until then
          RIBBON_S * 0.8 + 1.5,
          () => {
            const from = castMember(creature.key)?.pilot.at ?? at;
            way.current = { ...way.current, from: { ...from }, to: floats(from), flies: true };
            air.go(1, 1.4);
          },
        ],
        [RIBBON_S * 0.8 + 2.9, () => burst({ recipe: SPARKLE, at: feet(), height: great })],
        [RIBBON_S * 0.8 + 6, () => glory.go(0.85, 2)],
      ];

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
          burst({ recipe: TRUE_COLOURS, at: feet(), height: great, tint });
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
      ...greatMoment,
    ]);
  }

  function leave(): void {
    way.current.flies = false;
    air.go(0, 0.5);
    glory.go(0, 0.5);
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
    if (painted) return;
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
          // its dark spot stays on the floor when it does not
          {...(floats ? { ground: () => way.current.y, shadow: false } : {})}
          clip={creature.clip ?? (mist > 0.02 && !free.current ? 'misted' : 'idle')}
        />
      )}
      {floats && !gone ? (
        <>
          <Glory share={() => glory.value} feet={feet} height={height} color="#ffc35a" />
          <Under feet={feet} width={height * 0.95} />
        </>
      ) : null}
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

/** The dark spot on the floor below somebody who may be in the air. */
function Under({ feet, width }: { feet(): V3; width: number }) {
  const node = useRef<ViroNode>(null);
  const where = useRef(feet);
  useEffect(() => {
    where.current = feet;
  });
  useEffect(
    () =>
      loop.onFrame(() => {
        const [x, , z] = where.current();
        place(node, [x, 0, z]);
      }),
    [],
  );
  return (
    <ViroNode ref={node}>
      <SoftShadow width={width} />
    </ViroNode>
  );
}
