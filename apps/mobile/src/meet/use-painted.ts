import { useCallback, useEffect, useRef, useState } from 'react';
import { Easing, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import type { StageCue } from '../contracts/stage.ts';
import { playFx } from '../fx/index.ts';
import { useTheme } from '../ui/index.ts';

/** From the cue to the second in which the Mist bursts, as on the stage. */
const BURST_MS = 1_100;

/** Moves of the painted friend. They understand the same cues as the stage, and take the same time. */
export function usePainted() {
  const { calm } = useTheme();
  const jump = useSharedValue(0);
  const shiver = useSharedValue(0);
  const swell = useSharedValue(1);
  const spin = useSharedValue(0);
  const away = useSharedValue(0);
  const [friend, setFriend] = useState(false);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  useEffect(
    () => () => {
      for (const timer of timers.current) clearTimeout(timer);
    },
    [],
  );

  const play = useCallback(
    (cue: StageCue): void => {
      const later = (ms: number, then: () => void) => void timers.current.push(setTimeout(then, ms));
      const hop = (height: number) => {
        if (calm) return;
        jump.value = withSequence(
          withTiming(-height, { duration: 190, easing: Easing.out(Easing.quad) }),
          withSpring(0, { damping: 9, stiffness: 260 }),
        );
      };
      if (cue.cue === 'charm') {
        if (cue.effect === 'soft') later(450, () => hop(46));
        else if (cue.effect === 'plain') later(450, () => hop(18));
        else {
          playFx('puffs');
          const step = { duration: calm ? 240 : 70 };
          shiver.value = withSequence(...[-1, 1, -1, 1, 0].map((to) => withTiming(to, step)));
        }
      } else if (cue.cue === 'mistPuff') {
        playFx('puffs');
        hop(22);
      } else if (cue.cue === 'trueColours') {
        swell.value = withSequence(
          withTiming(calm ? 1 : 0.86, { duration: BURST_MS - 120, easing: Easing.inOut(Easing.quad) }),
          withSpring(1, { damping: 8, stiffness: 170 }),
        );
        later(BURST_MS, () => {
          playFx('burst', { tints: cue.tint });
          setFriend(true);
          later(350, () => hop(56));
          later(1_100, () => playFx('hearts'));
        });
      } else if (cue.cue === 'trick') {
        hop(64);
        if (!calm)
          spin.value = withSequence(withDelay(60, withTiming(1, { duration: 620 })), withTiming(0, { duration: 0 }));
      } else if (cue.cue === 'hearts') {
        playFx('hearts');
        hop(30);
      } else if (cue.cue === 'leave')
        away.value = withTiming(1, { duration: calm ? 900 : 1_700, easing: Easing.in(Easing.quad) });
    },
    [calm, jump, shiver, swell, spin, away],
  );
  return { play, friend, jump, shiver, swell, spin, away };
}
