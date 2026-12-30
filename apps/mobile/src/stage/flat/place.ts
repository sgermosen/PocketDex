/** What moves on the flat globe, on the thread that draws. */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import { Easing, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useDevice, useWorld } from '../../state/index.ts';
import { glide, useTheme } from '../../ui/index.ts';
import { TOO_FAR_M } from '../globe/follow.ts';
import { clamp, turnBetween } from '../math.ts';
import type { FlatView } from './flat.ts';
import { SIZE } from './flat.ts';

export type Kind = 'follow' | 'overview';
/** A panel that grows moves the map aside, and does not make it jump. */
const ASIDE_MS = 300;
/** Sensors speak once a second, a figure on the sofa ten times: whoever walks arrives when the next word is due. */
const STEP_MS = [150, 900] as const;

export const keeperOf = (kind: Kind): number => (kind === 'follow' ? SIZE.keeper : SIZE.small);

/** Everything that moves, on the thread that draws. Nothing of it renders React. */
export interface Place {
  /** The keeper in metres, y to the north. */
  x: SharedValue<number>;
  y: SharedValue<number>;
  /** Compass, never turned the long way round. */
  heading: SharedValue<number>;
  /** 1 = the picture follows the keeper, 0 = it lies still and the keeper stands somewhere in it. */
  follows: 0 | 1;
  /** Of the view. */
  left: SharedValue<number>;
  top: SharedValue<number>;
  scale: SharedValue<number>;
}

export function usePlace(view: FlatView, kind: Kind): Place {
  const saver = useDevice((state) => state.settings.batterySaver);
  const [start] = useState(() => useWorld.getState());
  const x = useSharedValue(start.pos.x);
  const y = useSharedValue(start.pos.y);
  const heading = useSharedValue(start.headingDeg);
  const left = useSharedValue(view.x);
  const top = useSharedValue(view.y);
  const scale = useSharedValue(view.scale);

  const last = useRef(kind);
  useEffect(() => {
    // another view is another picture: it fades in and does not fly there
    const jumps = last.current !== kind;
    last.current = kind;
    const move = (to: number): number => (jumps ? to : withTiming(to, { duration: ASIDE_MS }));
    left.value = move(view.x);
    top.value = move(view.y);
    scale.value = move(view.scale);
  }, [view, kind, left, top, scale]);

  useEffect(() => {
    let when = performance.now();
    let wished = useWorld.getState().headingDeg;
    return useWorld.subscribe((now, before) => {
      if (now.headingDeg !== before.headingDeg) {
        wished += turnBetween(wished, now.headingDeg);
        heading.value = saver ? wished : withTiming(wished, { duration: 260 });
      }
      if (now.pos === before.pos) return;
      const since = performance.now() - when;
      when = performance.now();
      const far = Math.hypot(now.pos.x - before.pos.x, now.pos.y - before.pos.y) > TOO_FAR_M;
      const duration = clamp(since * 1.1, ...STEP_MS);
      const go = (to: number): number => (saver || far ? to : withTiming(to, { duration, easing: Easing.linear }));
      x.value = go(now.pos.x);
      y.value = go(now.pos.y);
    });
  }, [x, y, heading, saver]);
  return useMemo(
    () => ({ x, y, heading, follows: kind === 'follow' ? 1 : 0, left, top, scale }),
    [x, y, heading, kind, left, top, scale],
  );
}

export type OnHop = (key: string, jump: (() => void) | null) => void;
/** A drawing that is touched jumps a little. */
export function useHop(key: string, onHop: OnHop): SharedValue<number> {
  const { calm } = useTheme();
  const size = useSharedValue(1);
  useEffect(() => {
    onHop(key, () => {
      size.value = withSequence(withTiming(1.15, { duration: 90 }), glide(1, calm));
    });
    return () => onHop(key, null);
  }, [key, onHop, size, calm]);
  return size;
}
