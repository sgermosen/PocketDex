/** Footprints of the keeper, or what a trail from the wardrobe leaves behind. A fixed number of flat signs that take turns. */
import { ViroNode, ViroQuad } from '@reactvision/react-viro';
import type { RefObject } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../../state/index.ts';
import type { Blend } from '../look/sprite-materials.ts';
import { spriteMaterial, useSprites } from '../look/sprite-materials.ts';
import type { SpriteName } from '../look/sprites.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { place, size, turn } from '../place.ts';
import type { Walk } from './follow.ts';
import { createTrail } from './trail.ts';

interface TrailLook {
  sprite: SpriteName;
  blend: Blend;
  /** Metres across. */
  width: number;
  /** Lies on the ground, or rises and turns to us. */
  flat: boolean;
  stride: number;
  aside: number;
  seconds: number;
  colors: readonly string[];
}
const STEPS: TrailLook = {
  sprite: 'step',
  blend: 'cover',
  width: 0.95,
  flat: true,
  stride: 1.25,
  aside: 0.36,
  seconds: 9,
  colors: ['#ffffff'],
};
const LOOKS: Record<string, Omit<TrailLook, 'colors'>> = {
  leaves: { sprite: 'leaf', blend: 'cover', width: 1, flat: true, stride: 0.9, aside: 0.5, seconds: 9 },
  bubbles: { sprite: 'bubble', blend: 'shine', width: 0.9, flat: false, stride: 0.9, aside: 0.6, seconds: 4 },
  notes: { sprite: 'note', blend: 'cover', width: 0.95, flat: false, stride: 1.2, aside: 0.6, seconds: 4 },
  stars: { sprite: 'star', blend: 'cover', width: 0.9, flat: true, stride: 1.1, aside: 0.4, seconds: 9 },
  rainbow: { sprite: 'dot', blend: 'cover', width: 1.15, flat: true, stride: 0.62, aside: 0.32, seconds: 7 },
  paint: { sprite: 'step', blend: 'cover', width: 1.1, flat: true, stride: 1.25, aside: 0.38, seconds: 14 },
  embers: { sprite: 'glow', blend: 'shine', width: 1.7, flat: false, stride: 0.8, aside: 0.35, seconds: 3.4 },
};
const MARKS = 18;
const HIDDEN: V3 = [0.0001, 0.0001, 0.0001];

function useLook(): TrailLook {
  const id = useGame((state) => state.player?.wardrobe?.equipped?.trail);
  const style = useGame((state) => (id ? state.content.cosmetics.find((one) => one.id === id)?.style : undefined));
  const look = style?.fx ? LOOKS[style.fx] : undefined;
  return look ? { ...look, colors: style?.colors?.length ? style.colors : STEPS.colors } : STEPS;
}

export interface TrailProps {
  walker: RefObject<Readonly<Walk>>;
  ground(x: number, z: number): number;
  steps: string;
}
export function Trail({ walker, ground, steps }: TrailProps) {
  const look = useLook();
  return (
    <Marks
      key={look.sprite + look.colors.join()}
      look={
        look === STEPS || look.sprite === 'step' ? { ...look, colors: look === STEPS ? [steps] : look.colors } : look
      }
      walker={walker}
      ground={ground}
    />
  );
}

function Marks({ look, walker, ground }: { look: TrailLook } & Omit<TrailProps, 'steps'>) {
  const ready = useSprites([look.sprite]);
  const nodes = useRef<Array<ViroNode | null>>([]);
  const [trail] = useState(() => createTrail(MARKS, look));
  const [shown] = useState(() => new Map<number, number>());
  useEffect(
    () =>
      loop.onFrame(({ time }) => {
        const { x, z } = walker.current;
        trail.step(x, z, time);
        trail.marks.forEach((mark, i) => {
          const node = { current: nodes.current[i] ?? null };
          if (!mark || !node.current) return;
          const age = time - mark.born;
          const rise = look.flat ? 0.05 : 0.5 + age * 0.45;
          if (shown.get(i) !== mark.n || !look.flat) {
            shown.set(i, mark.n);
            place(node, [mark.x, ground(mark.x, mark.z) + rise, mark.z]);
            if (look.flat) turn(node, [0, mark.yaw + (look.sprite === 'step' ? 180 : mark.n * 67), 0]);
          }
          const now = trail.size(i, time);
          size(node, now < 0.001 ? HIDDEN : [now, now, now]);
        });
      }),
    [trail, shown, walker, ground, look],
  );
  if (!ready) return null;
  return Array.from({ length: MARKS }, (_, i) => {
    const material = ready && spriteMaterial(look.sprite, look.colors[i % look.colors.length]!, look.blend);
    return (
      <ViroNode
        key={i}
        ref={(node: ViroNode | null) => {
          nodes.current[i] = node;
        }}
        scale={HIDDEN}
        {...(look.flat ? {} : { transformBehaviors: ['billboard'] })}
      >
        {material ? (
          <ViroQuad
            {...(look.flat ? { rotation: [-90, 0, 0] as V3 } : {})}
            width={look.width}
            height={look.width}
            opacity={look === STEPS ? 0.6 : 0.95}
            materials={[material]}
            shadowCastingBitMask={0}
            renderingOrder={2}
            ignoreEventHandling
          />
        ) : null}
      </ViroNode>
    );
  });
}
