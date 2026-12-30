import { StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { colours, mix, SHADOW } from '../../ui/index.ts';
import type { Spot } from '../room.ts';

export interface PadProps {
  /** Middle. */
  at: Spot;
  size: number;
  /** 0-1: how much it glows because the hand does the right thing. */
  glow: SharedValue<number>;
  /** 0-1: how far it is pressed into the ground. */
  down: SharedValue<number>;
  /** Colour of the felt. */
  colour?: string;
  children?: React.ReactNode;
}

/** A round patch of felt for a hand. */
export function Pad({ at, size, glow, down, colour = colours.paper, children }: PadProps) {
  const light = useAnimatedStyle(() => ({ opacity: glow.value, transform: [{ scale: 0.9 + glow.value * 0.12 }] }));
  const patch = useAnimatedStyle(() => ({ transform: [{ scale: 1 - down.value * 0.05 }] }));
  const round = { borderRadius: size / 2 };
  return (
    <View
      style={[styles.pad, { left: at.x - size / 2, top: at.y - size / 2, width: size, height: size }]}
      pointerEvents="none"
    >
      <Animated.View style={[styles.glow, light]} />
      <Animated.View
        style={[styles.patch, round, { backgroundColor: colour, borderColor: mix(colour, '#6b3d1c', 0.45) }, patch]}
        testID="pad"
      >
        <View style={[styles.seam, round, { borderColor: mix(colour, '#6b3d1c', 0.28) }]} />
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { position: 'absolute' },
  glow: {
    position: 'absolute',
    top: '-26%',
    right: '-26%',
    bottom: '-26%',
    left: '-26%',
    borderRadius: 999,
    backgroundImage:
      'radial-gradient(circle, rgba(255,226,150,1) 0%, rgba(255,200,96,0.75) 52%, rgba(255,190,80,0) 71%)',
  },
  patch: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 3, boxShadow: SHADOW.float },
  seam: { ...StyleSheet.absoluteFill, margin: 6, borderWidth: 2, borderStyle: 'dashed' },
});
