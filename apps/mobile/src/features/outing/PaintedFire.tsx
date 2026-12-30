/** The campfire on a phone without the 3D picture: a drawn fire whose light breathes. */
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Icon, useTheme } from '../../ui/index.ts';

export function PaintedFire() {
  const { calm } = useTheme();
  const flicker = useSharedValue(0);
  useEffect(() => {
    if (calm) return;
    // uneven lengths look like a fire, even ones would look like a machine
    flicker.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 230 }),
        withTiming(0.35, { duration: 370 }),
        withTiming(0.8, { duration: 290 }),
        withTiming(0, { duration: 480 }),
      ),
      -1,
    );
    return () => {
      flicker.value = 0;
    };
  }, [calm, flicker]);
  const light = useAnimatedStyle(() => ({
    opacity: 0.8 + flicker.value * 0.2,
    transform: [{ scale: 1 + flicker.value * 0.05 }],
  }));
  return (
    <View>
      <Animated.View style={[styles.light, light]} />
      {/* a browser draws what has no place of its own below what has one */}
      <View>
        <Icon name="campfire" size={168} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  light: {
    position: 'absolute',
    left: '-45%',
    right: '-45%',
    top: '-42%',
    bottom: '-48%',
    borderRadius: 999,
    backgroundImage:
      'radial-gradient(circle, rgba(255,214,128,0.95) 0%, rgba(255,184,92,0.5) 38%, rgba(255,160,80,0.14) 58%, rgba(255,160,80,0) 70%)',
  },
});
