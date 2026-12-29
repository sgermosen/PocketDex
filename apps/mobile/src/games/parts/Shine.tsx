import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import type { Spot } from '../room.ts';

/** calls = it comes and goes until somebody touches the thing in front of it. */
export type Shining = 'off' | 'on' | 'calls';

export function useShining(mood: Shining): SharedValue<number> {
  const light = useSharedValue(0);
  useEffect(() => {
    light.value =
      mood === 'calls'
        ? withRepeat(withSequence(withTiming(1, { duration: 420 }), withTiming(0.1, { duration: 560 })), -1)
        : withTiming(mood === 'on' ? 1 : 0, { duration: mood === 'on' ? 90 : 260 });
  }, [mood, light]);
  return light;
}

/** Warm light behind something round. */
export function Shine({ at, size, light }: { at: Spot; size: number; light: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: light.value }));
  const place = { left: at.x - size / 2, top: at.y - size / 2, width: size, height: size };
  return <Animated.View style={[styles.shine, place, style]} pointerEvents="none" />;
}

const styles = StyleSheet.create({
  shine: {
    position: 'absolute',
    backgroundImage:
      'radial-gradient(circle, rgba(255,240,170,1) 0%, rgba(255,214,110,0.85) 46%, rgba(255,190,80,0) 70%)',
  },
});
