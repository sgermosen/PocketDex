import { useEffect, useRef } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Pressable } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { feel, glide, say, useTheme } from '../../ui/index.ts';

export interface HeardProps {
  text: string;
  onHear?: () => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/** Whoever cannot read touches it and hears it. What lies in it says the same to a screen reader, without a touch. */
export function Heard({ text, onHear, style, children }: HeardProps) {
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
        stop.current = say({ text, language });
      }}
    >
      <Animated.View style={felt}>{children}</Animated.View>
    </Pressable>
  );
}
