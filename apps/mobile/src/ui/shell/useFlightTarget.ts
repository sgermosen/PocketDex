import { useCallback, useEffect, useRef } from 'react';
import { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { glide } from '../theme/motion.ts';
import { useTheme } from '../theme/theme.tsx';
import type { FlightTarget, Place } from './flights.ts';
import { registerTarget, useFlights } from './flights.ts';

/**
 * A place where rewards land. It hops when one arrives:
 * const bag = useFlightTarget('bag'); <Animated.View ref={bag.place} collapsable={false} style={bag.style}>
 */
export function useFlightTarget(target: FlightTarget) {
  const { calm } = useTheme();
  const hop = useSharedValue(1);
  const count = useFlights((state) => state.arrived[target] ?? 0);
  const seen = useRef(count);
  useEffect(() => {
    if (count !== seen.current && !calm)
      hop.value = withSequence(withTiming(1.16, { duration: 60 }), glide(1, calm, 'pop'));
    seen.current = count;
  }, [count, calm, hop]);
  const place = useCallback((view: Place | null) => registerTarget(target, view), [target]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: hop.value }] }));
  return { place, style };
}
