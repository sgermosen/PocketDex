import { useCallback, useEffect, useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { Easing, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { playFx } from '../fx/index.ts';
import { useStageMissing } from '../stage/index.ts';
import { useCue } from '../stage/scenes/use-cue.ts';
import { useTheme } from '../ui/index.ts';
import type { Room } from './Middle.tsx';

/** From the cue to the second in which the Mist bursts, as on the stage. */
const BURST_MS = 1_100;

/**
 * Moves of the painted friend. It hears whatever screens and games ask of the stage, and takes the same time for it. room = where it sits.
 * painted = somebody sees it. Without this word: whenever there is no 3D picture.
 */
export function usePainted(room: Room | null, painted?: boolean) {
  const { calm } = useTheme();
  const { width } = useWindowDimensions();
  /** Hearts come from the friend, wherever the words and buttons have pushed it. */
  const from = room ? { at: { x: width / 2, y: room.middle } } : {};
  const noPicture = useStageMissing();
  const seen = painted ?? noPicture;
  const jump = useSharedValue(0);
  const shiver = useSharedValue(0);
  const swell = useSharedValue(1);
  const spin = useSharedValue(0);
  const away = useSharedValue(0);
  const wave = useSharedValue(0);
  const asleep = useSharedValue(0);
  /** A little Mist is blown away. One cloud at a time: a finger may be faster than it. */
  const [puffs, setPuffs] = useState(false);
  const settled = useCallback(() => setPuffs(false), []);
  const [friend, setFriend] = useState(false);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  useEffect(
    () => () => {
      for (const timer of timers.current) clearTimeout(timer);
    },
    [],
  );

  useCue((cue) => {
    if (!seen) return;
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
        setPuffs(true);
        const step = { duration: calm ? 240 : 70 };
        shiver.value = withSequence(...[-1, 1, -1, 1, 0].map((to) => withTiming(to, step)));
      }
    } else if (cue.cue === 'mistPuff') {
      setPuffs(true);
      hop(34);
    } else if (cue.cue === 'clip') {
      if (cue.clip === 'sleep')
        asleep.value = withSequence(
          withTiming(1, { duration: 420, easing: Easing.inOut(Easing.quad) }),
          withDelay(900, withTiming(0, { duration: 300 })),
        );
      else if (cue.clip === 'wave' && !calm)
        wave.value = withSequence(...[-1, 1, -1, 1, 0].map((to) => withTiming(to, { duration: 150 })));
    } else if (cue.cue === 'trueColours') {
      swell.value = withSequence(
        withTiming(calm ? 1 : 0.86, { duration: BURST_MS - 120, easing: Easing.inOut(Easing.quad) }),
        withSpring(1, { damping: 8, stiffness: 170 }),
      );
      later(BURST_MS, () => {
        playFx('burst', { ...from, tints: cue.tint });
        setFriend(true);
        later(350, () => hop(56));
        later(1_100, () => playFx('hearts', from));
      });
    } else if (cue.cue === 'trick') {
      hop(64);
      if (!calm)
        spin.value = withSequence(withDelay(60, withTiming(1, { duration: 620 })), withTiming(0, { duration: 0 }));
    } else if (cue.cue === 'hearts') {
      playFx('hearts', from);
      hop(30);
    } else if (cue.cue === 'leave')
      away.value = withTiming(1, { duration: calm ? 900 : 1_700, easing: Easing.in(Easing.quad) });
  });
  return { friend, puffs, settled, jump, shiver, swell, spin, away, wave, asleep };
}
