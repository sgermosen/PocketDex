import { useEffect, useRef } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Pressable } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { feel } from '../feel.ts';
import { glide } from '../theme/motion.ts';
import { useTheme } from '../theme/theme.tsx';
import { say } from '../voice.ts';

export interface HeardProps {
  text: string;
  /** Somebody of the cast says it: 'wick'. */
  who?: string;
  onHear?: () => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Whoever cannot read touches it and hears it. What lies in it says the same to a screen reader, without a touch, and keeps its own
 * buttons and switches.
 */
export function Heard({ text, who, onHear, style, children }: HeardProps) {
  const { calm, language } = useTheme();
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);
  /** It gives way a little under the finger, like felt. */
  const down = useSharedValue(0);
  const felt = useAnimatedStyle(() => ({ transform: [{ scale: 1 - down.value * 0.03 }] }));
  return (
    <Pressable
      accessible={false}
      style={style}
      onPressIn={() => {
        down.value = glide(1, calm, 'press');
      }}
      onPressOut={() => {
        down.value = glide(0, calm, 'pop');
      }}
      onPress={() => {
        feel.tap();
        onHear?.();
        stop.current = say({ text, language, ...(who ? { who } : {}) });
      }}
    >
      <Animated.View style={felt}>{children}</Animated.View>
    </Pressable>
  );
}
