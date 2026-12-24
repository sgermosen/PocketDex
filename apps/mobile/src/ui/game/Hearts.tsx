import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { heart } from '../icons/draw.ts';
import { Icon } from '../icons/Icon.tsx';
import { colours } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { useTheme } from '../theme/theme.tsx';

export interface HeartsProps {
  /** 0-5. The part after the point fills the next heart: 2.4 = two hearts and a bit. */
  value: number;
  of?: number;
  size?: number;
  /** For screen readers, for example "3 of 5 hearts". */
  label: string;
}

const EMPTY = heart(24, 25.4, 42, 38);

/** Five felt hearts that fill up like jars. */
export function Hearts({ value, of = 5, size = 28, label }: HeartsProps) {
  return (
    <View style={styles.row} accessible accessibilityRole="image" accessibilityLabel={label}>
      {Array.from({ length: of }, (_, i) => (
        // a fixed row of five
        // biome-ignore lint/suspicious/noArrayIndexKey: see above
        <OneHeart key={i} size={size} share={Math.min(1, Math.max(0, value - i))} />
      ))}
    </View>
  );
}

function OneHeart({ share, size }: { share: number; size: number }) {
  const { calm } = useTheme();
  const filled = useSharedValue(share);
  const beat = useSharedValue(1);
  const before = useRef(share);
  useEffect(() => {
    filled.value = glide(share, calm, 'settle');
    if (share >= 1 && before.current < 1 && !calm) beat.value = withDelay(220, withSequence(withTiming(1.35, { duration: 120 }), glide(1, calm, 'pop')));
    before.current = share;
  }, [share, calm, filled, beat]);
  // the red heart rises inside a window, so no picture has to be drawn again
  const window = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - filled.value) * size }] }));
  const picture = useAnimatedStyle(() => ({ transform: [{ translateY: (filled.value - 1) * size }] }));
  const pulse = useAnimatedStyle(() => ({ transform: [{ scale: beat.value }] }));
  return (
    <Animated.View style={[{ width: size, height: size }, pulse]}>
      <Svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
        <Path d={EMPTY} fill={colours.paperDeep} stroke="#c9a877" strokeWidth={2.4} strokeDasharray="5 4" strokeLinecap="round" />
      </Svg>
      <Animated.View style={[styles.window, { width: size, height: size }, window]}>
        <Animated.View style={picture}>
          <Icon name="heart" size={size} />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 2 },
  window: { position: 'absolute', overflow: 'hidden' },
});
