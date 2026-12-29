import { useEffect } from 'react';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { services } from '../../services/index.ts';
import { useTheme } from '../../ui/index.ts';

const FALL_MS = 260;

/** A sticker comes down from above, is pressed onto the page, and stays there a little crooked. */
export function Stuck({ after, size, children }: { after: number; size: number; children: React.ReactNode }) {
  const { calm } = useTheme();
  const down = useSharedValue(0);
  const flat = useSharedValue(1);
  useEffect(() => {
    down.value = withDelay(after, withTiming(1, { duration: FALL_MS, easing: Easing.in(Easing.quad) }));
    if (!calm)
      flat.value = withDelay(
        after + FALL_MS,
        withSequence(withTiming(0.88, { duration: 70 }), withSpring(1, { damping: 7, stiffness: 240 })),
      );
    const timer = setTimeout(() => {
      services.audio.play('sticker-press');
      services.haptics.play('medium');
    }, after + FALL_MS);
    return () => clearTimeout(timer);
  }, [after, calm, down, flat]);
  const move = useAnimatedStyle(() => {
    const up = calm ? 0 : 1 - down.value;
    return {
      opacity: Math.min(1, down.value * 2.5),
      transform: [
        { translateY: -size * 0.5 * up },
        { rotate: `${-5 + 26 * up}deg` },
        { scale: flat.value * (1 + 0.9 * up) },
      ],
    };
  });
  return <Animated.View style={[{ width: size, height: size }, move]}>{children}</Animated.View>;
}
