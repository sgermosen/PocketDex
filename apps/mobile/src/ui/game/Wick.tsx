import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { castDrawing } from '../icons/cast.ts';
import type { Face } from '../icons/expression.ts';
import { Icon } from '../icons/Icon.tsx';
import { useTheme } from '../theme/theme.tsx';
import { Drawn } from './Portrait.tsx';

/** The little flame, alive: it sways and flickers. hurt = with a bandage, for pages that went wrong. */
export function Wick({ size = 120, face = 'happy', hurt = false }: { size?: number; face?: Face; hurt?: boolean }) {
  const { calm } = useTheme();
  const sway = useSharedValue(0);
  const flicker = useSharedValue(0);
  useEffect(() => {
    if (calm) return;
    sway.value = withRepeat(
      withSequence(withTiming(1, { duration: 900 }), withTiming(-1, { duration: 1050 })),
      -1,
      true,
    );
    // three uneven lengths look like a flame, two would look like a machine
    flicker.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 130 }),
        withTiming(0.25, { duration: 210 }),
        withTiming(0.8, { duration: 170 }),
        withTiming(0, { duration: 260 }),
      ),
      -1,
    );
    return () => {
      sway.value = 0;
      flicker.value = 0;
    };
  }, [calm, sway, flicker]);
  const drawing = useMemo(() => castDrawing('wick', face), [face]);
  const flame = useAnimatedStyle(() => ({
    transform: [
      { translateY: size * 0.42 },
      { rotate: `${sway.value * 4}deg` },
      { scaleY: 1 + flicker.value * 0.055 },
      { scaleX: 1 - flicker.value * 0.03 },
      { translateY: -size * 0.42 },
    ],
  }));
  const glow = useAnimatedStyle(() => ({
    opacity: 0.5 + flicker.value * 0.22,
    transform: [{ scale: 0.96 + flicker.value * 0.07 }],
  }));
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[styles.glow, glow]} />
      <Animated.View style={flame}>
        {hurt ? <Icon name="wick-hurt" size={size} /> : <Drawn drawing={drawing} size={size} />}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  glow: {
    position: 'absolute',
    left: '-18%',
    right: '-18%',
    top: '-14%',
    bottom: '-22%',
    borderRadius: 999,
    backgroundImage:
      'radial-gradient(circle, rgba(255,206,110,0.85) 0%, rgba(255,190,80,0.32) 42%, rgba(255,190,80,0) 70%)',
  },
});
