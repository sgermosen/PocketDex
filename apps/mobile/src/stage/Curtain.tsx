/** A wall of soft mist that rolls over the stage while one set is taken away and the next one is built. */
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useStore } from 'zustand';
import { CLOSE_MS, director, OPEN_MS } from './director.ts';
import { curtainColor } from './scenes/colours.ts';

export function Curtain() {
  const phase = useStore(director.store, (state) => state.phase);
  const color = useStore(director.store, (state) => curtainColor(state.next ?? state.scene));
  const { height } = useWindowDimensions();
  const closed = useSharedValue(1);
  const shut = phase === 'closing' || phase === 'building';
  useEffect(() => {
    closed.value = withTiming(shut ? 1 : 0, {
      duration: shut ? CLOSE_MS - 40 : OPEN_MS,
      easing: shut ? Easing.in(Easing.quad) : Easing.inOut(Easing.quad),
    });
  }, [shut, closed]);
  const mist = useAnimatedStyle(() => ({ opacity: closed.value }));
  // the light upper half leaves a little earlier, as if the mist sank to the ground
  const above = useAnimatedStyle(() => ({
    opacity: Math.min(1, closed.value * 1.6) * 0.35,
    transform: [{ translateY: (1 - closed.value) * height * 0.25 }],
  }));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color }, mist]} />
      <Animated.View style={[styles.above, above]} />
    </View>
  );
}

const styles = StyleSheet.create({
  above: {
    position: 'absolute',
    left: '-30%',
    right: '-30%',
    top: '-10%',
    height: '70%',
    borderRadius: 999,
    backgroundColor: '#ffffff',
  },
});
