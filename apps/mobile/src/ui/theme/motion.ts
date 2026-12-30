/** Springs that respect calm mode. Worklets: they can be called on the UI thread. */
import { withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { SpringName } from './tokens.ts';
import { CALM_TIMING, SPRING } from './tokens.ts';

/**
 * Moves a shared value to a place: springy, or straight in calm mode. `done` is any function of the app: it is called where the app
 * lives, never on the UI thread. A function that only the app knows ends the whole app when the UI thread calls it by itself.
 */
export function glide(to: number, calm: boolean, spring: SpringName = 'pop', done?: () => void): number {
  'worklet';
  const finish = (finished?: boolean) => {
    'worklet';
    if (finished && done) scheduleOnRN(done);
  };
  return calm ? withTiming(to, CALM_TIMING, finish) : withSpring(to, SPRING[spring], finish);
}
