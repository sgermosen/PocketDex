import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { services } from '../../services/index.ts';
import { useTheme } from '../../ui/index.ts';

/** Everybody sees that it is a door before it opens. */
const CLOSED_MS = 420;
const OPENS_MS = 1_250;
const BOARDS = [0, 1, 2] as const;

/** The two wings of the attic door. They open into the light and are gone. */
export function Wings() {
  const { calm } = useTheme();
  const [gone, setGone] = useState(false);
  const way = useSharedValue(0);
  useEffect(() => {
    const over = (): void => setGone(true);
    const sound = setTimeout(() => services.audio.play('lantern-gate'), CLOSED_MS);
    way.value = withDelay(
      CLOSED_MS,
      withTiming(1, { duration: OPENS_MS, easing: Easing.inOut(Easing.cubic) }, () => {
        'worklet';
        scheduleOnRN(over);
      }),
    );
    return () => clearTimeout(sound);
  }, [way]);
  const left = useAnimatedStyle(() =>
    calm ? {} : { transform: [{ perspective: 1100 }, { rotateY: `${-94 * way.value}deg` }] },
  );
  const right = useAnimatedStyle(() =>
    calm ? {} : { transform: [{ perspective: 1100 }, { rotateY: `${94 * way.value}deg` }] },
  );
  const light = useAnimatedStyle(() => ({ opacity: 1 - Math.max(0, way.value - 0.45) / 0.55 }));
  const all = useAnimatedStyle(() => ({ opacity: calm ? 1 - way.value : 1 }));
  if (gone) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.frame, all]} pointerEvents="none" aria-hidden testID="wings">
      <Animated.View style={[StyleSheet.absoluteFill, styles.light, light]} />
      <Animated.View style={[styles.wing, styles.left, left]}>
        <Boards />
        <View style={[styles.knob, { right: 14 }]} />
      </Animated.View>
      <Animated.View style={[styles.wing, styles.right, right]}>
        <Boards />
        <View style={[styles.knob, { left: 14 }]} />
      </Animated.View>
    </Animated.View>
  );
}

const Boards = () => (
  <View style={styles.boards}>
    {BOARDS.map((i) => (
      <View key={i} style={styles.board} />
    ))}
    <View style={[styles.bar, { top: '16%' }]} />
    <View style={[styles.bar, { bottom: '16%' }]} />
  </View>
);

const styles = StyleSheet.create({
  frame: { flexDirection: 'row' },
  light: { backgroundImage: 'radial-gradient(circle, #fffdf2 0%, #ffeab4 46%, #ffc56b 100%)' },
  wing: { width: '50%', backfaceVisibility: 'hidden' },
  left: { transformOrigin: 'left' },
  right: { transformOrigin: 'right' },
  boards: { flex: 1, flexDirection: 'row', backgroundColor: '#8a5637', borderWidth: 3, borderColor: '#54301f' },
  board: {
    flex: 1,
    borderRightWidth: 3,
    borderColor: 'rgba(66,34,20,0.55)',
    backgroundImage: 'linear-gradient(90deg, #a86c45 0%, #96603d 60%, #84502f 100%)',
  },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 46,
    borderTopWidth: 3,
    borderBottomWidth: 4,
    borderColor: 'rgba(66,34,20,0.6)',
    backgroundImage: 'linear-gradient(180deg, #b67a4f 0%, #96603d 100%)',
  },
  knob: {
    position: 'absolute',
    top: '50%',
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 3,
    borderColor: '#7a5418',
    backgroundImage: 'radial-gradient(circle at 36% 30%, #fff0b5 0%, #f0bd4d 46%, #c98a2a 100%)',
  },
});
