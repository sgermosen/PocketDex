/** The clock of a round. It runs on the UI thread, where the picture is drawn, and tells every step to the rules. */
import { useCallback, useEffect } from 'react';
import type { FrameInfo, SharedValue } from 'react-native-reanimated';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useStore } from 'zustand';
import { useInFront } from '../nav/index.ts';
import type { Timed } from './models/model.ts';
import { FRAME } from './numbers.ts';
import type { Round } from './round.ts';

/** Seconds of the game. It stands still while nobody plays yet, while something lies over the game, and at the end. */
export function useClock<State extends Timed, Input>(
  { store, tick }: Round<State, Input>,
  /** The game can be seen. */
  seen: boolean,
): SharedValue<number> {
  const inFront = useInFront();
  const over = useStore(store, ({ phase }) => phase === 'over');
  const clock = useSharedValue(0);
  const plays = useSharedValue(store.getState().phase === 'plays');
  const longest = FRAME.longestFrame * 1000;

  // the same function for the whole round: a new one would begin to count from zero
  const frame = useCallback(
    ({ timeSincePreviousFrame }: FrameInfo) => {
      'worklet';
      const ms = Math.min(longest, timeSincePreviousFrame ?? 16);
      const counts = plays.value;
      if (counts) clock.value += ms / 1000;
      scheduleOnRN(tick, ms, counts);
    },
    [clock, plays, tick, longest],
  );
  const loop = useFrameCallback(frame, false);
  useEffect(() => {
    loop.setActive(seen && inFront && !over);
  }, [loop, seen, inFront, over]);
  useEffect(
    () =>
      store.subscribe(({ phase }, before) => {
        if (phase !== before.phase) plays.value = phase === 'plays';
      }),
    [store, plays],
  );
  return clock;
}
