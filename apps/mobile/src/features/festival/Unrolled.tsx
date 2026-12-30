import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { colours, feel, mix, SHADOW } from '../../ui/index.ts';
import { PAPER } from './PosterPaper.tsx';

const UNROLL_MS = 1_300;
const ROLL = 30;

export interface UnrolledProps {
  /** false: the poster simply hangs there. */
  rolled: boolean;
  /** Height of the window that shows it. What lies below is unrolled out of sight. */
  window: number;
  onOpen: () => void;
  children: React.ReactNode;
}

/**
 * Unrolls a poster from top to bottom. The paper itself stands still: a window glides down over it, and the roll with the window. So nothing has
 * to be drawn anew on the way.
 */
export function Unrolled({ rolled, window, onOpen, children }: UnrolledProps) {
  const [height, setHeight] = useState(0);
  const [open, setOpen] = useState(!rolled);
  const shown = useSharedValue(0);
  const full = Math.min(height, window);
  const latest = useRef(onOpen);
  latest.current = onOpen;
  useEffect(() => {
    if (open || !full) return;
    const finish = (): void => {
      setOpen(true);
      latest.current();
    };
    feel.page();
    shown.value = withTiming(full, { duration: UNROLL_MS, easing: Easing.bezier(0.45, 0.05, 0.4, 1) }, (whole) => {
      'worklet';
      if (whole) scheduleOnRN(finish);
    });
  }, [open, full, shown]);
  const glides = useAnimatedStyle(() => ({ transform: [{ translateY: shown.value - height }] }));
  const stays = useAnimatedStyle(() => ({ transform: [{ translateY: height - shown.value }] }));
  const rolls = useAnimatedStyle(() => ({ transform: [{ translateY: shown.value - ROLL / 2 }] }));
  return (
    <View>
      <Animated.View style={open ? undefined : [styles.window, !height && styles.hidden, glides]}>
        <Animated.View
          style={open ? undefined : stays}
          onLayout={({ nativeEvent }) => setHeight(Math.round(nativeEvent.layout.height))}
        >
          {children}
        </Animated.View>
      </Animated.View>
      {open ? null : <Animated.View style={[styles.roll, !height && styles.hidden, rolls]} aria-hidden />}
    </View>
  );
}

const styles = StyleSheet.create({
  window: { overflow: 'hidden' },
  hidden: { opacity: 0 },
  roll: {
    position: 'absolute',
    top: 0,
    left: -5,
    right: -5,
    height: ROLL,
    borderRadius: ROLL / 2,
    pointerEvents: 'none',
    boxShadow: SHADOW.high,
    backgroundImage: `linear-gradient(180deg, ${mix(PAPER, colours.stitch, 0.7)}, ${PAPER} 34%, ${colours.paperLight} 48%, ${mix(PAPER, colours.stitch, 0.8)} 82%, ${mix(colours.stitch, '#7a4a20', 0.5)})`,
  },
});
