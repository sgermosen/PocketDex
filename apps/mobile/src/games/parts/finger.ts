import { useEffect, useRef } from 'react';
import type { ManualGesture } from 'react-native-gesture-handler';
import { useManualGesture } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';
import { useInFront } from '../../nav/index.ts';
import type { Aim, Finger } from '../fingers.ts';
import { goesOn, takesOver } from '../fingers.ts';
import type { Room, Spot } from '../room.ts';

/** What a finger does. All three are worklets, and their spots are points of the room. */
export interface Hand {
  /** It has come down, maybe while another one still rests on the glass. */
  down(at: Spot): void;
  /** `way` = since the last time. */
  move?(at: Spot, way: Spot): void;
  /** It has gone, or another one plays now. Not `lifted`: the phone took it away, because something else has come. */
  up?(lifted: boolean): void;
}

/**
 * Follows the finger that plays. On a real phone there are often two on the glass: thumbs that tap in turn, or one that only holds the
 * phone. This gesture never becomes active: one that does switches off all ordinary buttons on Android as long as the finger rests.
 */
export function useFinger({ top }: Room, { down, move, up }: Hand, aim: Aim | null = null): ManualGesture {
  const plays = useSharedValue<Finger | null>(null);

  const letGo = (lifted: boolean): void => {
    'worklet';
    if (!plays.value) return;
    plays.value = null;
    up?.(lifted);
  };
  // something lies over the game: whatever the finger below it does, it has let go
  const inFront = useInFront();
  const latest = useRef(letGo);
  latest.current = letGo;
  useEffect(() => {
    if (!inFront) scheduleOnUI(latest.current, false);
  }, [inFront]);

  return useManualGesture({
    onTouchesDown: ({ changedTouches, allTouches }) => {
      'worklet';
      for (const { id, x, y } of changedTouches) {
        const finger = { id, x, y: y + top };
        if (!takesOver(plays.value, finger, allTouches, aim)) continue;
        letGo(true);
        plays.value = finger;
        down({ x: finger.x, y: finger.y });
      }
    },
    onTouchesMove: ({ changedTouches }) => {
      'worklet';
      const before = plays.value;
      const touch = changedTouches.find(({ id }) => id === before?.id);
      if (!before || !touch) return;
      const at = { x: touch.x, y: touch.y + top };
      plays.value = { id: touch.id, ...at };
      move?.(at, { x: at.x - before.x, y: at.y - before.y });
    },
    onTouchesUp: ({ changedTouches, allTouches }) => {
      'worklet';
      const now = plays.value;
      const isGone = (id: number): boolean => changedTouches.some((one) => one.id === id);
      if (!now || !isGone(now.id)) return;
      const others = allTouches.filter(({ id }) => !isGone(id)).map(({ id, x, y }) => ({ id, x, y: y + top }));
      const next = goesOn(others, aim);
      if (!next) return letGo(true);
      plays.value = next;
      move?.({ x: next.x, y: next.y }, { x: 0, y: 0 });
    },
    onTouchesCancel: () => {
      'worklet';
      letGo(false);
    },
  });
}
