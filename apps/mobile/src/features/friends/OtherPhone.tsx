import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Drawn, SPACE, useTheme } from '../../ui/index.ts';
import { isLarge } from './friends.ts';
import { OTHER_PHONE } from './other-phone-art.ts';

/** Smaller than this, nobody would see what is on it. */
const SMALLEST = 104;
const LIFT = 14;

/** What the sentence above it says, for whoever cannot read: another phone, held up to the window. It takes the room that is left. */
export function OtherPhone() {
  const { calm } = useTheme();
  const { width } = useWindowDimensions();
  const [room, setRoom] = useState(0);
  const size = Math.min(isLarge(width) ? 300 : 190, room - LIFT - SPACE.small);

  const lift = useSharedValue(0);
  useEffect(() => {
    if (calm) return;
    const move = (to: number) => withTiming(to, { duration: 900, easing: Easing.inOut(Easing.cubic) });
    lift.value = withRepeat(withSequence(withDelay(700, move(1)), withDelay(1400, move(0))), -1);
    return () => {
      lift.value = 0;
    };
  }, [calm, lift]);
  const held = useAnimatedStyle(() => ({ transform: [{ translateY: (0.5 - lift.value) * LIFT }] }));

  return (
    <View style={styles.room} onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.height)} aria-hidden>
      {size >= SMALLEST ? (
        <Animated.View style={[styles.middle, held]}>
          <Drawn drawing={OTHER_PHONE} size={size} />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  room: { flexGrow: 1 },
  // it never asks for room itself: then the page would grow and could be scrolled
  middle: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
