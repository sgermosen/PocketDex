/** A friend grows up: the lights go down, hearts fly in, light wraps it, and somebody new steps out of the light. */
import { ViroNode, ViroQuad } from '@reactvision/react-viro';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { StageCreature, StageScene } from '../../contracts/stage.ts';
import { speciesOf } from '../actors/Creature.tsx';
import { castMember } from '../actors/cast.ts';
import { Figure } from '../actors/Figure.tsx';
import type { Pose2 } from '../actors/pilot.ts';
import { rig } from '../camera/rig.ts';
import { burst } from '../effects/Effects.tsx';
import { createHeroLight } from '../effects/hero-light.ts';
import type { RibbonRun } from '../effects/Ribbon.tsx';
import { Ribbon } from '../effects/Ribbon.tsx';
import { CONFETTI, GLOW_UP, HEARTS, TRUE_COLOURS } from '../effects/recipes.ts';
import { Swarm } from '../effects/Swarm.tsx';
import { GATHER_S, gather } from '../effects/ways.ts';
import { Air } from '../look/Air.tsx';
import { paint } from '../look/materials.ts';
import { miniature } from '../look/moods.ts';
import { spriteMaterial, useSprites } from '../look/sprite-materials.ts';
import { Weather } from '../look/Weather.tsx';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { pop } from '../math.ts';
import { size } from '../place.ts';
import { createRamp, createTimeline } from '../timeline.ts';
import { useCalm, useQuality } from '../use-quality.ts';
import { themeOf } from './colours.ts';
import { GroundRing } from './GroundRing.tsx';
import { Island } from './Island.tsx';
import { stageHeight } from './sizes.ts';
import { useFit, useShot } from './use-shot.ts';

const HOME: Pose2 = { x: 0, z: 0, yaw: 0 };
const GROUND = { radius: 9, flat: 1.6 };
const PINKS = [
  '#ff7a9c',
  '#ffb3c4',
  '#ff8fae',
  '#ffd1dd',
  '#ff7a9c',
  '#ffc2d0',
  '#ff9fb6',
  '#ffb3c4',
  '#ff7a9c',
  '#ffd1dd',
  '#ff8fae',
  '#ffb3c4',
];
/** Somebody grown up is a little taller. */
const GROWN = 1.14;
const none = (i: number): V3 => [i, i, i];

export function GlowupScene({ scene }: { scene: Extract<StageScene, { kind: 'glowup' }> }) {
  const { from, to, step } = scene;
  const quality = useQuality();
  const calm = useCalm();
  const species = speciesOf(to);
  const theme = themeOf(species?.realm);
  const small = stageHeight(from);
  const tall = small * GROWN;
  const distance = useFit(1.55 * tall, 1.6 * tall, 36, 0.84);
  useShot(
    { target: [0, tall * 0.5, 0], yaw: 0, pitch: 7, distance, fov: 36 },
    { yaw: 30, pitch: [3, 26], zoom: [0.75, 1.2] },
  );
  const clear = Math.round(distance + 1.5);
  const dim = step === 'after' ? 0.25 : 0.85;
  const mood = useMemo(
    () => miniature(theme, species?.realm ?? 'home', { dim, clear }),
    [theme, species?.realm, dim, clear],
  );

  const [hero] = useState(() => createHeroLight('heroA', from.prismatic === true));
  const [show] = useState(createTimeline);
  const [oldSize] = useState(() => createRamp(step === 'after' ? 0 : 1));
  const [newSize] = useState(() => createRamp(step === 'after' ? 1 : 0));
  const [orb] = useState(() => createRamp(0));
  const hearts = useRef(-9);
  const ribbon = useRef<RibbonRun | null>(null);
  /** The new form is there and shines, but nobody has seen its colours yet. */
  const waiting = useRef(false);
  const wanted = useRef(step);
  const [young, setYoung] = useState(step !== 'after');
  // calls and touches mean the new form as soon as the old one is gone
  const grown = useMemo<StageCreature>(
    () => ({ ...from, key: young ? `${from.key}+` : from.key, speciesId: to, clip: 'idle' }),
    [from, to, young],
  );
  const newcomer = () => (castMember(`${from.key}+`) ?? castMember(from.key))?.actor();

  const youngNode = useRef<ViroNode>(null);
  const grownNode = useRef<ViroNode>(null);
  const orbNode = useRef<ViroNode>(null);

  const reveal = (): void => {
    waiting.current = false;
    const tint = species?.tint;
    burst({ recipe: TRUE_COLOURS, at: [0, 0, 0], height: tall, ...(tint ? { tint } : {}) });
    hero.cover.go(0, 0.9);
    orb.go(0, 0.3);
    rig.shake(0.3);
    show.play([
      [0.35, () => newcomer()?.once('happy')],
      [0.7, () => burst({ recipe: CONFETTI, at: [0, 0, 0], height: tall })],
      [1.4, () => burst({ recipe: HEARTS, at: [0, 0, 0], height: tall })],
    ]);
  };
  const glow = (): void => {
    const tint = species?.tint;
    hearts.current = loop.frame.time;
    hero.glowIn('#fff1cf', 1.7);
    castMember(from.key)?.actor()?.once('happy');
    show.play([
      [0.5, () => burst({ recipe: GLOW_UP, at: [0, 0, 0], height: small, ...(tint ? { tint } : {}) })],
      [
        GATHER_S * 0.55,
        () => {
          hero.cover.go(1, 0.8);
          ribbon.current = { start: loop.frame.time, seconds: 1.5, color: tint?.[1] ?? '#ffe9b0' };
        },
      ],
      [GATHER_S + 0.35, () => orb.go(1, 0.5)],
      [GATHER_S + 0.45, () => oldSize.go(0, 0.45)],
      [GATHER_S + 0.95, () => (calm ? newSize.set(1) : newSize.go(1, 0.65))],
      [
        GATHER_S + 1.05,
        () => {
          orb.go(0.55, 0.6);
          burst({ recipe: GLOW_UP, at: [0, 0, 0], height: tall, ...(tint ? { tint } : {}) });
        },
      ],
      [
        GATHER_S + 1.7,
        () => {
          setYoung(false);
          waiting.current = true;
          if (wanted.current === 'after') reveal();
        },
      ],
    ]);
  };
  const latest = useRef({ glow, reveal });
  useEffect(() => {
    latest.current = { glow, reveal };
  });

  const [first] = useState(step);
  const before = useRef<typeof step>(step === 'glow' ? 'before' : step);
  useEffect(() => {
    wanted.current = step;
    if (step === before.current) return;
    // a screen may also jump from the first step to the last one: the moment itself is never left out
    if (before.current === 'before') latest.current.glow();
    else if (waiting.current) latest.current.reveal();
    before.current = step;
  }, [step]);

  useEffect(
    () =>
      loop.onFrame(({ dt, time }) => {
        show.step(dt);
        hero.step(dt);
        size(youngNode, none(Math.max(0.0001, oldSize.step(dt))));
        const grownNow = newSize.step(dt);
        size(grownNode, none(Math.max(0.0001, grownNow < 1 && grownNow > 0 ? pop(grownNow) : grownNow)));
        size(orbNode, none(Math.max(0.0001, orb.step(dt) * (1 + Math.sin(time * 9) * 0.05))));
        paint('heroA', 'stage_mist', [0, 0, tall, -0.2]);
      }),
    [show, hero, oldSize, newSize, orb, tall],
  );

  const sprites = useSprites(['glow']);
  const light = sprites && spriteMaterial('glow', '#fff0c4', 'shine');
  return (
    <>
      <Weather mood={mood} shadowWidth={6} shadowMap={quality.shadowMap} />
      <Island theme={theme} id={`glow-${species?.realm ?? 'home'}`} shape={GROUND} horizon={9} />
      <GroundRing color={species?.tint[1] ?? '#ffe9b0'} width={tall * 2.1} opacity={0.75} />
      {young ? (
        <ViroNode ref={youngNode}>
          <Figure creature={from} height={small} at={HOME} material="heroA" clip="idle" tap={null} />
        </ViroNode>
      ) : null}
      <ViroNode ref={grownNode} scale={first === 'after' ? [1, 1, 1] : [0.0001, 0.0001, 0.0001]}>
        <Figure creature={grown} height={tall} at={HOME} material="heroA" clip="idle" />
      </ViroNode>
      {light ? (
        <ViroNode
          ref={orbNode}
          position={[0, tall * 0.5, 0.1]}
          scale={[0.0001, 0.0001, 0.0001]}
          transformBehaviors={['billboard']}
        >
          <ViroQuad
            width={tall * 2.6}
            height={tall * 2.6}
            materials={[light]}
            shadowCastingBitMask={0}
            renderingOrder={14}
            ignoreEventHandling
          />
        </ViroNode>
      ) : null}
      <Swarm
        sprite="heart"
        blend="cover"
        colors={PINKS}
        move={(i, time) => gather(i, PINKS.length, time - hearts.current, tall)}
      />
      <Ribbon run={ribbon} height={tall} />
      <Air kind="stars" room={[2.4, 1.6, 1.6]} at={[0, 1.4, -0.6]} size={0.055} amount={70} />
    </>
  );
}
