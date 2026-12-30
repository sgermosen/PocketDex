import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { colours, Icon, useTheme } from '../../ui/index.ts';
import type { Grade } from './beats.ts';

/** So many stars jump out of the seam. A soft cheer has none, and nobody says a word about it. */
const STARS: Record<Grade, number> = { miss: 0, nice: 3, great: 5, perfect: 8 };
const LASTS_MS = 620;

export interface BloomProps {
  grade: Grade;
  /** Diameter of the toy, and from the lower edge of the screen to its middle. */
  size: number;
  middle: number;
}

/** The answer to a finger in the very moment in which it comes down: light, and the better the touch the more stars. */
export function Bloom({ grade, size, middle }: BloomProps) {
  const { calm } = useTheme();
  const way = useSharedValue(0);
  useEffect(() => {
    way.value = withTiming(1, { duration: LASTS_MS, easing: Easing.out(Easing.cubic) });
  }, [way]);
  const light = useAnimatedStyle(() => ({
    opacity: 1 - way.value,
    transform: [{ scale: calm ? 1.12 : 1.1 + way.value * 0.45 }],
  }));
  const stars = calm ? 0 : STARS[grade];
  if (grade === 'miss') return null;
  return (
    <View
      style={[styles.place, { width: size, height: size, bottom: middle - size / 2 }]}
      pointerEvents="none"
      aria-hidden
    >
      <Animated.View style={[styles.light, light]} />
      {Array.from({ length: stars }, (_, i) => (
        <Star key={i} way={way} turn={(i / stars) * 2 * Math.PI - Math.PI / 2} far={size} best={grade === 'perfect'} />
      ))}
    </View>
  );
}

const SIZE = 26;
function Star({ way, turn, far, best }: { way: SharedValue<number>; turn: number; far: number; best: boolean }) {
  const fly = useAnimatedStyle(() => {
    const out = far * (0.5 + 0.42 * way.value);
    return {
      opacity: Math.min(1, (1 - way.value) * 2.4),
      transform: [
        { translateX: Math.cos(turn) * out },
        { translateY: Math.sin(turn) * out },
        { rotate: `${way.value * 90}deg` },
        { scale: 0.6 + Math.sin(way.value * Math.PI) * 0.6 },
      ],
    };
  });
  return (
    <Animated.View style={[styles.star, fly]}>
      <Icon name={best ? 'spark' : 'star'} size={SIZE} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', alignSelf: 'center', alignItems: 'center', justifyContent: 'center', zIndex: 3 },
  light: { ...StyleSheet.absoluteFill, borderRadius: 999, borderWidth: 7, borderColor: colours.honey },
  star: { position: 'absolute', width: SIZE, height: SIZE },
});
