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
  /** It has gone, or another one plays now. */
  up?(): void;
}

/**
 * Follows the finger that plays. On a real phone there are often two on the glass: thumbs that tap in turn, or one that only holds the
 * phone. This gesture never becomes active: one that does switches off all ordinary buttons on Android as long as the finger rests.
 */
export function useFinger({ top }: Room, { down, move, up }: Hand, aim: Aim | null = null): ManualGesture {
  const plays = useSharedValue<Finger | null>(null);

  const letGo = (): void => {
    'worklet';
    if (!plays.value) return;
    plays.value = null;
    up?.();
  };
  // something lies over the game: whatever the finger below it does, it has let go
  const inFront = useInFront();
  const latest = useRef(letGo);
  latest.current = letGo;
  useEffect(() => {
    if (!inFront) scheduleOnUI(latest.current);
  }, [inFront]);

  const lifted = (gone: readonly Finger[], all: readonly Finger[]): void => {
    'worklet';
    const now = plays.value;
    if (!now || !gone.some(({ id }) => id === now.id)) return;
    const others = all.filter(({ id }) => !gone.some((one) => one.id === id));
    const next = goesOn(
      others.map(({ id, x, y }) => ({ id, x, y: y + top })),
      aim,
    );
    if (!next) return letGo();
    plays.value = next;
    move?.({ x: next.x, y: next.y }, { x: 0, y: 0 });
  };
  return useManualGesture({
    onTouchesDown: ({ changedTouches, allTouches }) => {
      'worklet';
      for (const { id, x, y } of changedTouches) {
        const finger = { id, x, y: y + top };
        if (!takesOver(plays.value, finger, allTouches, aim)) continue;
        letGo();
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
      lifted(changedTouches, allTouches);
    },
    onTouchesCancel: ({ changedTouches, allTouches }) => {
      'worklet';
      lifted(changedTouches, allTouches);
    },
  });
}
