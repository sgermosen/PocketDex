import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Drawn, useTheme } from '../../ui/index.ts';
import { PHONE_WITH_CODE } from './phone-with-code.ts';

const SOON_MS = 300;
const MOVE_MS = 600;
const STAYS_MS = 2800;
/** Long enough to look for the other phone, and to see in the picture of the camera where it is. */
const AWAY_MS = 6000;
/** The stitches in the corners need so much of the window. */
const STITCHES = 70;

/**
 * What to hold in front of the window, for whoever cannot read: a phone with a code on it comes up into the picture, stays for a moment and goes
 * again. In calm mode it comes once and does not move.
 */
export function Example({ side }: { side: number }) {
  const { calm } = useTheme();
  const here = useSharedValue(0);
  useEffect(() => {
    const move = (to: number) => withTiming(to, { duration: MOVE_MS, easing: Easing.inOut(Easing.cubic) });
    const visit = withSequence(withDelay(SOON_MS, move(1)), withDelay(STAYS_MS, move(0)), withDelay(AWAY_MS, move(0)));
    here.value = withRepeat(visit, calm ? 1 : -1);
    return () => cancelAnimation(here);
  }, [calm, here]);
  const rise = calm ? 0 : side * 0.12;
  const look = useAnimatedStyle(() => ({
    opacity: here.value,
    transform: [{ translateY: (1 - here.value) * rise }],
  }));
  return (
    <Animated.View style={[styles.middle, look]} aria-hidden testID="scan-example">
      <Drawn drawing={PHONE_WITH_CODE} size={Math.round(Math.min(side * 0.72, side - STITCHES))} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  middle: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
});
