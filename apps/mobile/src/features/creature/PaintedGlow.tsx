/** The Glow-Up on a phone without the 3D picture: two stickers and a light that grows around the first and lets go of the second. */
import type { Species } from '@game/core';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { glide, Portrait, useTheme } from '../../ui/index.ts';
import { usePaintedSize } from './Painted.tsx';

/** Somebody grown up is a little taller. */
const GROWN = 1.12;

export function PaintedGlow({
  from,
  to,
  prismatic,
  step,
  seconds,
}: {
  from: Species;
  to: Species;
  prismatic: boolean;
  step: 'before' | 'glow' | 'after';
  seconds: number;
}) {
  const { calm } = useTheme();
  const size = usePaintedSize();
  const light = useSharedValue(step === 'before' ? 0.25 : 1);
  const breath = useSharedValue(0);
  const grown = useSharedValue(step === 'after' ? 1 : 0);
  useEffect(() => {
    if (step === 'glow') {
      light.value = withTiming(1, { duration: seconds * 1_000, easing: Easing.in(Easing.quad) });
      if (!calm)
        breath.value = withRepeat(
          withSequence(withTiming(1, { duration: 260 }), withTiming(0, { duration: 320 })),
          Math.ceil(seconds / 0.58),
        );
    }
    if (step === 'after') {
      breath.value = withTiming(0, { duration: 120 });
      grown.value = glide(1, calm, 'pop');
      light.value = withDelay(250, withTiming(0.45, { duration: 900 }));
    }
  }, [step, seconds, calm, light, breath, grown]);

  const halo = useAnimatedStyle(() => ({
    opacity: 0.35 + 0.65 * light.value,
    transform: [{ scale: 0.7 + 0.75 * light.value + 0.06 * breath.value }],
  }));
  const wrap = useAnimatedStyle(() => ({ opacity: Math.max(0, light.value * 1.15 - 0.25) }));
  const young = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.05 * breath.value + 0.08 * light.value }] }));
  const old = useAnimatedStyle(() => ({ transform: [{ scale: 0.6 + (GROWN - 0.6) * grown.value }] }));
  return (
    <View style={[styles.room, { width: size * 1.2, height: size * 1.2 }]}>
      <Animated.View style={[styles.halo, { width: size * 1.6, height: size * 1.6, borderRadius: size }, halo]} />
      {step === 'after' ? (
        <Animated.View key={to.id} style={old}>
          <Portrait species={to} prismatic={prismatic} size={size} />
        </Animated.View>
      ) : (
        <Animated.View key={from.id} style={young}>
          <Portrait species={from} prismatic={prismatic} size={size} />
          <Animated.View style={[styles.wrap, { borderRadius: size }, wrap]} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  room: { alignItems: 'center', justifyContent: 'center' },
  halo: {
    position: 'absolute',
    backgroundImage:
      'radial-gradient(circle, rgba(255,247,220,1) 0%, rgba(255,222,140,0.85) 38%, rgba(255,200,90,0.3) 58%, rgba(255,200,90,0) 70%)',
  },
  // the coat of light: at the end nobody can see who is in it
  wrap: {
    ...StyleSheet.absoluteFill,
    backgroundImage: 'radial-gradient(circle, #ffffff 0%, #fff6d8 55%, #ffe29a 100%)',
  },
});
