/** A Brumigo on stage: model, clips, soft shadow, prismatic skin, and a friendly shape while its model is still on the way. */
import type { Viro3DObject } from '@reactvision/react-viro';
import { ViroGameLoopUtils, ViroNode, ViroQuad } from '@reactvision/react-viro';
import type { SizeClass, Species, TrickId } from '@game/core';
import type { RefObject } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Clip, StageCreature } from '../../contracts/stage.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import { burst } from '../effects/Effects.tsx';
import { HEARTS, TRICK_EFFECTS } from '../effects/recipes.ts';
import type { MaterialName } from '../look/materials.ts';
import { spriteMaterial, useSprites } from '../look/sprite-materials.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { size } from '../place.ts';
import type { ClipPlayer } from './clips.ts';
import { createClipPlayer } from './clips.ts';
import { egg } from './egg.ts';
import { Made, Model } from './Model.tsx';

const SIZES: Record<SizeClass, number> = { tiny: 0.72, normal: 1, big: 1.32 };
/** Until a model says how long its clips are. */
const USUAL: Record<Clip, number> = { idle: 3, happy: 1.6, misted: 3, trick: 2, walk: 1, sleep: 4, talk: 2, wave: 1.6 };
const EGG_HEIGHT = 0.5;

export function speciesOf(id: string): Species | undefined {
  return useGame.getState().content.species.find((species) => species.id === id);
}
/** Height in metres when it stands in a real room. */
export function trueHeight(creature: StageCreature): number {
  return (services.assets.info(creature.speciesId)?.height ?? EGG_HEIGHT) * SIZES[creature.size ?? 'normal'];
}

/** What a set can ask of a creature. */
export interface Actor {
  set(clip: Clip, hurry?: boolean): void;
  /** Seconds that it takes. */
  once(clip: Clip): number;
  trick(trick: TrickId): void;
  hearts(): void;
  /** A little hop, the answer to a tap. */
  hop(): void;
}

export interface CreatureProps {
  creature: StageCreature;
  /** Metres on this stage. */
  height: number;
  /** Where its feet are right now; effects need it. */
  feet(): V3;
  actor?: RefObject<Actor | null>;
  material?: MaterialName;
  clip?: Clip;
  shadow?: boolean;
  onReady?: () => void;
}

export function Creature({ creature, height, feet, actor, material, clip = 'idle', shadow = true, onReady }: CreatureProps) {
  const { speciesId, prismatic } = creature;
  const [, look] = useState(0);
  const source = services.assets.model(speciesId);
  const info = services.assets.info(speciesId);
  const [broken, setBroken] = useState(false);
  const body = useRef<ViroNode>(null);
  const model = useRef<Viro3DObject>(null);
  const spring = useRef({ squash: 0, speed: 0 });
  const where = useRef(feet);
  useEffect(() => {
    where.current = feet;
  });

  // the pack of a later globe may still be on its way
  useEffect(() => {
    if (source) return;
    const species = speciesOf(speciesId);
    if (species) services.assets.ensure(species.eventId ?? species.realm).catch(() => undefined);
    return services.assets.onChange(() => look((n) => n + 1));
  }, [source, speciesId]);

  const player = useMemo<ClipPlayer>(
    () =>
      createClipPlayer(info?.clips ?? USUAL, {
        play: (name, repeat) => ViroGameLoopUtils.playAnimation(model, name, { loop: repeat }),
        squash: () => {
          spring.current.speed = -3.2;
        },
      }),
    [info],
  );
  const [awake, setAwake] = useState(false);
  useEffect(() => {
    if (awake) player.set(clip);
  }, [awake, clip, player]);

  const tint = speciesOf(speciesId)?.tint;
  useEffect(() => {
    if (!actor) return;
    const show = (recipe: Parameters<typeof burst>[0]['recipe']): void => burst({ recipe, at: where.current(), height, ...(tint ? { tint } : {}) });
    actor.current = {
      set: (next, hurry) => player.set(next, hurry),
      once: (next) => player.once(next),
      trick: (trick) => {
        player.once('trick');
        show(TRICK_EFFECTS[trick]);
      },
      hearts: () => show(HEARTS),
      hop: () => {
        spring.current.speed = 4.5;
      },
    };
    return () => {
      actor.current = null;
    };
  }, [actor, player, height, tint]);

  const grow = height / (source && !broken ? (info?.height ?? EGG_HEIGHT) : EGG_HEIGHT);
  useEffect(
    () =>
      loop.onFrame(({ dt, time }) => {
        player.step(time);
        const s = spring.current;
        if (s.squash === 0 && s.speed === 0) return;
        s.speed += (-190 * s.squash - 13 * s.speed) * dt;
        s.squash += s.speed * dt;
        if (Math.abs(s.squash) < 0.002 && Math.abs(s.speed) < 0.02) s.squash = s.speed = 0;
        size(body, [grow * (1 - s.squash * 0.45), grow * (1 + s.squash), grow * (1 - s.squash * 0.45)]);
      }),
    [player, grow],
  );

  const skin = material ?? (prismatic ? 'prismatic' : 'creature');
  return (
    <>
      <ViroNode ref={body} scale={[grow, grow, grow]}>
        {source && !broken ? (
          <Model
            key={JSON.stringify(source)}
            source={source}
            node={model}
            material={skin}
            clip="idle"
            onReady={() => {
              setAwake(true);
              onReady?.();
            }}
            onFail={() => setBroken(true)}
          />
        ) : (
          <Made name="egg" build={egg} material="veiled" />
        )}
      </ViroNode>
      {shadow ? <SoftShadow width={height * 0.95} /> : null}
    </>
  );
}

/** Dark spot under the feet. It keeps figures on the ground where the shadow of the sun is weak or switched off. */
export function SoftShadow({ width, strength = 0.55 }: { width: number; strength?: number }) {
  const ready = useSprites(['glow']);
  const material = ready && spriteMaterial('glow', '#2b1f45', 'cover');
  return material ? (
    <ViroQuad position={[0, 0.012, 0]} rotation={[-90, 0, 0]} width={width * 1.5} height={width * 1.5} opacity={strength} materials={[material]} shadowCastingBitMask={0} renderingOrder={1} ignoreEventHandling />
  ) : null;
}
