/** Light that lies over a whole picture. Only gradients that are moved or faded: no canvas, nothing to draw again. */
import { useEffect, useRef } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSize } from '../ui/surfaces/use-size.ts';
import { useTheme } from '../ui/theme/theme.tsx';

export interface SunsetWashProps {
  /** 0 = day, 1 = the sun is down. Changes slowly, whatever happens. */
  amount: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * The light of the globe turns golden and then blue when an outing comes to its end. No clock, no countdown. The gold is thin: the 3D picture has
 * an evening light of its own, and under more of it snow looks like sand.
 */
export function SunsetWash({ amount, style }: SunsetWashProps) {
  const now = useSharedValue(amount);
  useEffect(() => {
    now.value = withTiming(amount, { duration: 2600, easing: Easing.inOut(Easing.quad) });
  }, [amount, now]);
  const gold = useAnimatedStyle(() => ({
    opacity: Math.min(1, now.value / 0.6) * (1 - Math.max(0, now.value - 0.75) * 1.8),
  }));
  const night = useAnimatedStyle(() => ({ opacity: Math.max(0, now.value - 0.72) / 0.28 }));
  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none" aria-hidden>
      <Animated.View style={[StyleSheet.absoluteFill, styles.gold, gold]} />
      <Animated.View style={[StyleSheet.absoluteFill, styles.night, night]} />
    </View>
  );
}

export interface PageShineProps {
  /** Every new number lets the light run over once. */
  run: number;
  delay?: number;
  onDone?: () => void;
  /** Corners of the thing below it. */
  round?: number;
}

/** A band of light glides over a page or a sticker. Put it as last child into the thing that shall shine. */
export function PageShine({ run, delay = 0, onDone, round = 0 }: PageShineProps) {
  const { calm } = useTheme();
  const [{ width }, view] = useSize();
  const way = useSharedValue(0);
  // a new function of the parent is no reason to shine again
  const after = useRef(onDone);
  after.current = onDone;
  useEffect(() => {
    if (!run || !width) return;
    const done = (): void => after.current?.();
    way.value = 0;
    way.value = withDelay(
      delay,
      withTiming(1, { duration: calm ? 1400 : 850, easing: Easing.inOut(Easing.cubic) }, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(done);
      }),
    );
  }, [run, width, delay, calm, way]);
  const band = width * 0.6;
  const move = useAnimatedStyle(() => ({
    opacity: way.value > 0 && way.value < 1 ? (calm ? 0.5 : 1) : 0,
    transform: [{ translateX: -band * 1.5 + way.value * (width + band * 2) }, { skewX: '-18deg' }],
  }));
  return (
    <View
      {...view}
      style={[StyleSheet.absoluteFill, styles.window, { borderRadius: round }]}
      pointerEvents="none"
      aria-hidden
    >
      <Animated.View style={[styles.band, { width: band }, move]} />
    </View>
  );
}

const styles = StyleSheet.create({
  gold: {
    backgroundImage:
      'linear-gradient(180deg, rgba(255,116,96,0.20) 0%, rgba(255,176,66,0.16) 48%, rgba(255,140,48,0.14) 100%)',
  },
  night: {
    backgroundImage:
      'linear-gradient(180deg, rgba(24,34,92,0.66) 0%, rgba(44,58,122,0.50) 50%, rgba(36,44,96,0.44) 100%)',
  },
  window: { overflow: 'hidden' },
  band: {
    position: 'absolute',
    top: -20,
    bottom: -20,
    left: 0,
    backgroundImage:
      'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,246,214,0.55) 38%, rgba(255,255,255,0.78) 52%, rgba(255,246,214,0.4) 64%, rgba(255,255,255,0) 100%)',
  },
});
