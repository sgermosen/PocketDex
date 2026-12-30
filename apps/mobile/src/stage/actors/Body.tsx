/** Body of anybody on stage: a model with clips that can be asked to do something, and the soft spot under its feet. */

import type { TrickId } from '@game/core';
import type { Viro3DObject } from '@reactvision/react-viro';
import { ViroGameLoopUtils, ViroNode, ViroQuad } from '@reactvision/react-viro';
import type { ReactElement, RefObject } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { AssetSource } from '../../contracts/services.ts';
import { burst } from '../effects/Effects.tsx';
import { HEARTS, TRICK_EFFECTS } from '../effects/recipes.ts';
import type { MaterialName } from '../look/materials.ts';
import { spriteMaterial, useSprites } from '../look/sprite-materials.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { movesOf } from '../moves.ts';
import { size, turn } from '../place.ts';
import { createSpring } from '../spring.ts';
import { useCalm } from '../use-quality.ts';
import type { Clip, ClipPlayer } from './clips.ts';
import { createClipPlayer } from './clips.ts';
import { Model } from './Model.tsx';

/** What a set can ask of somebody. */
export interface Actor {
  set(clip: Clip, hurry?: boolean): void;
  /** Seconds that it takes. */
  once(clip: Clip): number;
  trick(trick: TrickId): void;
  hearts(): void;
  /** A little hop, the answer to a tap. */
  hop(): void;
  /** A warm wind from the front: leans back and swings upright again. strength 0-1. */
  push(strength: number): void;
}

/** What everybody on stage has in common. */
export interface Presence {
  /** Metres on this stage. */
  height: number;
  /** Where its feet are right now; effects need it. */
  feet(): V3;
  actor?: RefObject<Actor | null>;
  material?: MaterialName;
  clip?: Clip;
  shadow?: boolean;
  /** false: the curtain may open before the model is there. */
  waits?: boolean;
  onReady?: () => void;
}
export interface BodyProps extends Presence {
  /** null = still on the way: the placeholder stands there. */
  source: AssetSource | null;
  /** Stands for the model: another name is another body. */
  name: string;
  clips: Record<string, number>;
  skin: MaterialName;
  tint?: [string, string] | undefined;
  /** Something one unit high. */
  placeholder: ReactElement | null;
}

export function Body({
  source,
  name,
  clips,
  height,
  feet,
  actor,
  skin,
  clip = 'idle',
  shadow = true,
  waits = true,
  tint,
  placeholder,
  onReady,
}: BodyProps) {
  const [broken, setBroken] = useState(false);
  const body = useRef<ViroNode>(null);
  const model = useRef<Viro3DObject>(null);
  const { hop, wind } = movesOf(useCalm());
  const [spring] = useState(() => createSpring(190, 13));
  const [sway] = useState(() => createSpring(60, 5));
  const where = useRef(feet);
  useEffect(() => {
    where.current = feet;
  });

  const player = useMemo<ClipPlayer>(
    () =>
      createClipPlayer(clips, {
        play: (wanted, repeat) => ViroGameLoopUtils.playAnimation(model, wanted, { loop: repeat }),
        squash: () => spring.push(-3.2),
      }),
    [clips, spring],
  );
  const [awake, setAwake] = useState<string | null>(null);
  useEffect(() => player.set(clip), [clip, player]);
  useEffect(() => {
    if (awake === name) player.wake();
  }, [awake, name, player]);

  useEffect(() => {
    if (!actor) return;
    const show = (recipe: Parameters<typeof burst>[0]['recipe']): void =>
      burst({ recipe, at: where.current(), height, ...(tint ? { tint } : {}) });
    actor.current = {
      set: (next, hurry) => player.set(next, hurry),
      once: (next) => player.once(next),
      trick: (trick) => {
        player.once('trick');
        show(TRICK_EFFECTS[trick]);
      },
      hearts: () => show(HEARTS),
      hop: () => spring.push(hop),
      push: (strength) => sway.push(-wind * strength),
    };
    return () => {
      actor.current = null;
    };
  }, [actor, player, spring, sway, height, tint, hop, wind]);

  useEffect(
    () =>
      loop.onFrame(({ dt, time }) => {
        player.step(time);
        if (!sway.quiet) turn(body, [sway.step(dt), 0, 0]);
        if (spring.quiet) return;
        const squash = spring.step(dt);
        size(body, [height * (1 - squash * 0.45), height * (1 + squash), height * (1 - squash * 0.45)]);
      }),
    [player, spring, sway, height],
  );

  return (
    <>
      <ViroNode ref={body} scale={[height, height, height]}>
        {source && !broken ? (
          <Model
            key={name}
            name={name}
            source={source}
            node={model}
            material={skin}
            clip="idle"
            waits={waits}
            onReady={() => {
              setAwake(name);
              onReady?.();
            }}
            onFail={() => setBroken(true)}
          />
        ) : (
          placeholder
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
    <ViroQuad
      position={[0, 0.012, 0]}
      rotation={[-90, 0, 0]}
      width={width * 1.5}
      height={width * 1.5}
      opacity={strength}
      materials={[material]}
      shadowCastingBitMask={0}
      renderingOrder={1}
      ignoreEventHandling
    />
  ) : null;
}
