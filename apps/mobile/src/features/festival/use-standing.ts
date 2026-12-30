import { useEffect } from 'react';
import {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../../ui/index.ts';

const LOOP_MS = 4_400;
/** The two hops belong to this first part of the loop. Then a while of standing and looking. */
const HOPS = 0.3;

/**
 * Whoever stands on a poster is not a picture: it moves from one foot to the other, and hops when it is glad.
 * @param after 0-1, so that not all of them move at the same time.
 */
export function useStanding({ glad = false, after = 0 }: { glad?: boolean; after?: number }) {
  const { calm } = useTheme();
  const time = useSharedValue(0);
  useEffect(() => {
    if (calm) return;
    time.value = withRepeat(withTiming(1, { duration: LOOP_MS, easing: Easing.linear }), -1);
    return () => {
      cancelAnimation(time);
      time.value = 0;
    };
  }, [calm, time]);
  return useAnimatedStyle(() => {
    const now = (time.value + after) % 1;
    const turn = calm ? 0 : Math.sin(now * Math.PI * 4) * 1.8;
    const hop = glad && !calm && now < HOPS ? Math.abs(Math.sin((now / HOPS) * Math.PI * 2)) : 0;
    return { transform: [{ translateY: -9 * hop }, { rotate: `${turn}deg` }] };
  });
}
