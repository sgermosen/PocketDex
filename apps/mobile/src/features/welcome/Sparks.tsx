import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon, useTheme } from '../../ui/index.ts';

const MS = 950;

/** Sparks jump off where somebody strikes a light. A new key plays it again. */
export function Sparks({ count }: { count: number }) {
  const { calm } = useTheme();
  const way = useSharedValue(0);
  useEffect(() => {
    way.value = withTiming(1, { duration: MS, easing: Easing.out(Easing.quad) });
  }, [way]);
  const many = calm ? Math.ceil(count / 3) : count;
  return (
    <View style={styles.middle} pointerEvents="none" aria-hidden>
      {Array.from({ length: many }, (_, i) => (
        <Spark key={i} turn={i} share={i / many} way={way} />
      ))}
    </View>
  );
}

function Spark({ turn, share, way }: { turn: number; share: number; way: SharedValue<number> }) {
  // uneven on purpose: a ring of equal sparks would look like a wheel
  const angle = share * Math.PI * 2 + (turn % 3) * 0.34 - Math.PI / 2;
  const far = 62 + ((turn * 47) % 66);
  const fly = useAnimatedStyle(() => ({
    opacity: Math.min(1, (1 - way.value) * 2.2),
    transform: [
      { translateX: Math.cos(angle) * far * way.value },
      { translateY: Math.sin(angle) * far * way.value + 46 * way.value * way.value },
      { rotate: `${(turn % 2 ? 1 : -1) * 90 * way.value}deg` },
      { scale: 1.1 - way.value * 0.7 },
    ],
  }));
  return (
    <Animated.View style={[styles.spark, fly]}>
      <Icon name="spark" size={18 + ((turn * 7) % 16)} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  middle: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  spark: { position: 'absolute' },
});
