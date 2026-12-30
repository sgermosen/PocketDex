import { useEffect, useRef } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Pressable } from 'react-native';
import { feel, say, useTheme } from '../../ui/index.ts';

export interface HeardProps {
  text: string;
  onHear?: () => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/** Whoever cannot read touches it and hears it. What lies in it says the same to a screen reader, without a touch. */
export function Heard({ text, onHear, style, children }: HeardProps) {
  const { language } = useTheme();
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);
  return (
    <Pressable
      accessible={false}
      style={style}
      onPress={() => {
        feel.tap();
        onHear?.();
        stop.current = say({ text, language });
      }}
    >
      {children}
    </Pressable>
  );
}
