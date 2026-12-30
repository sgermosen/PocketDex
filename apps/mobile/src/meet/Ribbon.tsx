import type { Vec2 } from '@game/core';
import { useCallback, useLayoutEffect, useRef } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import { Easing, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import type { RibbonPoint } from '../fx/index.ts';
import { RibbonStroke } from '../fx/index.ts';
import type { IconName } from '../ui/index.ts';
import { Glove, Guide, Start } from './Light.tsx';
import { offGlass, onGlass } from './pane.ts';
import { nearestOf } from './tracing.ts';

/** So long does a taken ribbon glide into its shape. */
export const SETTLE_MS = 420;

/**
 * One satin ribbon on the glass. It follows a finger, falls when it is drawn once more, and glides into its shape when it is taken.
 * `size` is the side of the shape on this pane.
 */
export function useRibbon(size: number) {
  const drawn = useSharedValue<RibbonPoint[]>([]);
  const from = useSharedValue<RibbonPoint[]>([]);
  const to = useSharedValue<RibbonPoint[]>([]);
  const way = useSharedValue(0);
  const opacity = useSharedValue(1);
  const points = useDerivedValue((): RibbonPoint[] => {
    if (way.value <= 0) return drawn.value;
    return from.value.map((p, i) => {
      const goal = to.value[i] ?? p;
      return { x: p.x + (goal.x - p.x) * way.value, y: p.y + (goal.y - p.y) * way.value };
    });
  });
  // Somebody has turned the tablet, or a longer sentence needs room: what is drawn already stays on its line. In the same moment as the
  // pane, before a finger draws on with the new measures.
  const before = useRef(0);
  useLayoutEffect(() => {
    const old = before.current;
    if (size <= 0 || old === size) return;
    before.current = size;
    if (old > 0) for (const line of [drawn, from, to]) line.value = onGlass(offGlass(line.value, old), size);
  }, [size, drawn, from, to]);
  const begin = useCallback(() => {
    opacity.value = 1;
  }, [opacity]);
  const fall = useCallback(() => {
    opacity.value = withTiming(0, { duration: 420 }, (finished) => {
      'worklet';
      // a finger that has come back in the meantime draws a new one
      if (!finished) return;
      drawn.value = [];
      opacity.value = 1;
    });
  }, [opacity, drawn]);
  const settle = useCallback(
    (line: readonly Vec2[], hand: readonly Vec2[]) => {
      from.value = nearestOf(line, hand);
      to.value = [...line];
      way.value = withTiming(1, { duration: SETTLE_MS, easing: Easing.out(Easing.cubic) });
    },
    [from, to, way],
  );
  return { drawn, points: points as unknown as SharedValue<RibbonPoint[]>, opacity, begin, fall, settle };
}

export interface RibbonOnGlassProps {
  /** The whole line, and what is missing of it. Points of the pane. */
  line: readonly Vec2[];
  rest: readonly Vec2[];
  points: SharedValue<RibbonPoint[]>;
  opacity?: SharedValue<number>;
  colour: string;
  /** Sign on its light, so that two lights can be told apart without their colour. */
  icon: IconName;
  /** waits = its light calls for a finger, and later the glove shows how. busy = somebody draws. there = it is a ribbon. */
  state: 'waits' | 'busy' | 'there';
}

export function RibbonOnGlass({ line, rest, points, opacity, colour, icon, state }: RibbonOnGlassProps) {
  return (
    <>
      <Guide line={line} colour={colour} gone={state === 'there'} />
      <RibbonStroke points={points} colour={colour} {...(opacity ? { opacity } : {})} />
      {state === 'waits' && rest[0] ? (
        <>
          <Start at={rest[0]} colour={colour} icon={icon} />
          <Glove line={rest} />
        </>
      ) : null}
    </>
  );
}
