/** Springs that respect calm mode. Worklets: they can be called on the UI thread. */
import { withSpring, withTiming } from 'react-native-reanimated';
import type { SpringName } from './tokens.ts';
import { CALM_TIMING, SPRING } from './tokens.ts';

/** Moves a shared value to a place: springy, or straight in calm mode. */
export function glide(to: number, calm: boolean, spring: SpringName = 'pop', done?: () => void): number {
  'worklet';
  const finish = (finished?: boolean) => {
    'worklet';
    if (finished && done) done();
  };
  return calm ? withTiming(to, CALM_TIMING, finish) : withSpring(to, SPRING[spring], finish);
}
