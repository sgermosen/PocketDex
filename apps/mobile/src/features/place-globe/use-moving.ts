/** Moving the map under the glass: with one finger, with two of them, with an arrow or by the size of the globe. */
import type { LatLng, Vec2 } from '@game/core';
import { BALANCE, project } from '@game/core';
import { useEffect, useRef } from 'react';
import { usePanGesture, usePinchGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { glide, useTheme } from '../../ui/index.ts';
import type { Direction, Frame, Size } from './placing.ts';
import { covers, isFresh, moved, placeAt, radiusAt, scaleFor, sizeNear, step } from './placing.ts';
import type { Streets } from './use-streets.ts';

const { minGlobeM, maxGlobeM } = BALANCE.reach;
/** The slider goes in steps, the map follows it in one movement. */
const FOLLOW_MS = 160;
/** After the last step of the slider. */
const QUIET_MS = 220;

export interface MovingOptions {
  ground: LatLng;
  radiusM: number;
  size: Size;
  /** The globe stands, or is just being put down: nobody moves the map any more. */
  still: boolean;
  streets: Streets;
  /** A finger has touched the map. */
  onHeld(): void;
  /** The map has come to rest with this place in the middle, or is on its last few points there. */
  onRest(center: LatLng): void;
  onRadius(radiusM: number): void;
}

export function useMoving({ ground, radiusM, size, still, streets, onHeld, onRest, onRadius }: MovingOptions) {
  const { calm } = useTheme();
  const { width, height } = size;
  const side = Math.min(width, height);
  const { shown, busy, last, paint } = streets;
  /** The middle in metres on the flat ground. */
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const scale = useSharedValue(0);
  /** 1 = a finger has the map. */
  const held = useSharedValue(0);
  /** Where the arrows have sent it: whoever drums on them does not wait. */
  const goal = useRef<Vec2>({ x: 0, y: 0 });
  const pinching = useRef(false);
  /** For a finger that is still on the map while somebody puts the globe down. */
  const fixed = useRef(still);
  fixed.current = still;

  /** The map rests. A picture for a size or a place that is over already would otherwise be laid down last, and stay. */
  const freshen = (middle: Vec2): void => {
    const window: Frame = { middle, scale: scaleFor(radiusM, side), width, height };
    const picture = last();
    if (!picture || !isFresh(picture, window)) void paint(window);
  };
  /** Back to the place that was meant. */
  const home = (): void => {
    x.value = glide(goal.current.x, calm, 'settle');
    y.value = glide(goal.current.y, calm, 'settle');
    freshen(goal.current);
  };
  const rest = (middle: Vec2): void => {
    if (fixed.current) return home();
    const center = placeAt(ground, middle);
    const at = project(ground, center);
    goal.current = at;
    // beyond the edge of all maps it comes back
    if (Math.abs(at.y - middle.y) > 1) y.value = glide(at.y, calm, 'settle');
    onRest(center);
    freshen(at);
  };
  const go = (direction: Direction): void => {
    const center = step(placeAt(ground, goal.current), direction, radiusM);
    const to = project(ground, center);
    goal.current = to;
    onRest(center);
    const arrived = (): void => freshen(to);
    x.value = glide(to.x, calm, 'settle');
    y.value = glide(to.y, calm, 'settle', () => {
      'worklet';
      scheduleOnRN(arrived);
    });
  };

  /** Asks for the next picture before the finger has pushed this one out of the window. */
  const look = (): void => {
    'worklet';
    const window = { middle: { x: x.value, y: y.value }, scale: scale.value, width, height };
    if (busy.value || (shown.value && covers(shown.value, window))) return;
    busy.value = true;
    scheduleOnRN(paint, window);
  };
  const pan = usePanGesture({
    enabled: !still,
    minDistance: 3,
    onBegin: () => {
      'worklet';
      // it stays where the finger has caught it
      x.value = x.value + 0;
      y.value = y.value + 0;
      held.value = glide(1, calm, 'pop');
      scheduleOnRN(onHeld);
    },
    onUpdate: ({ changeX, changeY }) => {
      'worklet';
      const to = moved({ x: x.value, y: y.value }, changeX, changeY, scale.value);
      x.value = to.x;
      y.value = to.y;
      look();
    },
    onFinalize: () => {
      'worklet';
      held.value = glide(0, calm, 'pop');
      scheduleOnRN(rest, { x: x.value, y: y.value });
    },
  });

  const tell = (points: number): void => {
    pinching.current = true;
    onRadius(sizeNear(radiusAt(points, side)));
  };
  const release = (): void => {
    pinching.current = false;
    scale.value = withTiming(scaleFor(radiusM, side), { duration: FOLLOW_MS });
    freshen(goal.current);
  };
  const [closest, widest] = [scaleFor(minGlobeM, side), scaleFor(maxGlobeM, side)];
  const pinch = usePinchGesture({
    enabled: !still,
    onUpdate: ({ scaleChange }) => {
      'worklet';
      scale.value = Math.min(closest, Math.max(widest, scale.value * scaleChange));
      scheduleOnRN(tell, scale.value);
      look();
    },
    onDeactivate: () => {
      'worklet';
      scheduleOnRN(release);
    },
  });
  const gesture = useSimultaneousGestures(pan, pinch);

  // biome-ignore lint/correctness/useExhaustiveDependencies: only another size of the globe or of the window calls for this
  useEffect(() => {
    if (side <= 0) return;
    const next = scaleFor(radiusM, side);
    if (scale.value === 0) scale.value = next;
    else if (!pinching.current) scale.value = withTiming(next, { duration: FOLLOW_MS });
    const window: Frame = { middle: goal.current, scale: next, width, height };
    if (!shown.value || !covers(shown.value, window)) void paint(window);
    const timer = setTimeout(() => freshen(goal.current), QUIET_MS);
    return () => clearTimeout(timer);
  }, [radiusM, width, height]);

  return { x, y, scale, held, gesture, go };
}
export type Moving = ReturnType<typeof useMoving>;
