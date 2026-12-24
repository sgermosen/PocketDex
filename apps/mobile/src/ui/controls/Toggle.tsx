import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { feel } from '../feel.ts';
import { Icon } from '../icons/Icon.tsx';
import { colours } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { useTheme } from '../theme/theme.tsx';
import { SHADOW, TOUCH } from '../theme/tokens.ts';

export interface ToggleProps {
  value: boolean;
  onChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
  testID?: string;
}

/** A wooden button that slides in a felt slot. On also shows a tick, not only a colour. */
export function Toggle({ value, onChange, label, disabled = false, testID }: ToggleProps) {
  const { calm } = useTheme();
  const at = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    at.value = glide(value ? 1 : 0, calm, 'pop');
  }, [value, calm, at]);
  const slot = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(at.value, [0, 1], [colours.paperEdge, colours.good]),
  }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * 30 }] }));
  const tick = useAnimatedStyle(() => ({ opacity: at.value }));

  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => {
        (value ? feel.off : feel.on)();
        onChange(!value);
      }}
      style={[styles.touch, disabled && styles.off]}
    >
      <Animated.View style={[styles.slot, slot]}>
        <Animated.View style={[styles.tick, tick]}>
          <Icon name="sign-check" size={18} color={colours.cream} />
        </Animated.View>
        <Animated.View style={[styles.knob, knob]}>
          <View style={styles.hole} />
          <View style={styles.hole} />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  touch: { width: 72, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.5 },
  slot: {
    width: 70,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'rgba(43,37,64,0.28)',
    boxShadow: SHADOW.pressedIn,
    justifyContent: 'center',
  },
  tick: { position: 'absolute', left: 9 },
  knob: {
    width: 34,
    height: 34,
    marginLeft: 1,
    borderRadius: 17,
    backgroundColor: colours.paperLight,
    borderWidth: 2,
    borderColor: '#a07a48',
    boxShadow: `inset 0px 3px 0px #ffffff, inset 0px -4px 0px ${colours.paperDeep}, 0px 2px 4px rgba(74,42,18,0.35)`,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  hole: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#a07a48' },
});
