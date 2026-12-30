import { useEffect } from 'react';
import type { AccessibilityRole, AccessibilityState, StyleProp, ViewStyle } from 'react-native';
import {
  experimental_LayoutConformance as LayoutConformance,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import type { Feeling } from '../feel.ts';
import { feel } from '../feel.ts';
import type { Vinyl } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { Ink, useTheme } from '../theme/theme.tsx';
import { SHADOW, TOUCH } from '../theme/tokens.ts';

export interface ToyProps {
  /** Needed for screen readers, also when there is text inside. */
  label: string;
  hint?: string | undefined;
  onPress?: (() => void) | undefined;
  onLongPress?: (() => void) | undefined;
  colour: Vinyl;
  round: number;
  /** Height of the moulded edge below the face. */
  thick?: number;
  disabled?: boolean | undefined;
  /** Stays down, for example a chosen tab. */
  held?: boolean;
  feeling?: Feeling | null;
  role?: AccessibilityRole;
  state?: AccessibilityState;
  /** Outer box: place and size. */
  style?: StyleProp<ViewStyle>;
  /** The face: padding and direction. */
  faceStyle?: StyleProp<ViewStyle>;
  testID?: string | undefined;
  children?: React.ReactNode;
}

/**
 * React Native has a habit that browsers do not have: a box without a height of its own takes all the room there is as soon as something in it may grow,
 * and the face of a toy has to. A question lost its words that way, and the page on which a family puts its globe. So the box keeps to the rules of the
 * browser ('strict'). What lies on the face does not: by those rules a long word beside a picture would no longer give way.
 */
function Layout({ mode, children }: { mode: 'strict' | 'compatibility'; children: React.ReactNode }) {
  return Platform.OS === 'web' ? children : <LayoutConformance mode={mode}>{children}</LayoutConformance>;
}

/** A piece of moulded vinyl that goes down under the finger. All buttons are made of it. */
export function Toy({
  label,
  hint,
  onPress,
  onLongPress,
  colour,
  round,
  thick = 6,
  disabled = false,
  held = false,
  feeling = 'tap',
  role = 'button',
  state,
  style,
  faceStyle,
  testID,
  children,
}: ToyProps) {
  const { calm } = useTheme();
  const down = useSharedValue(held ? 1 : 0);
  // it was not the finger that has chosen another one, or the finger was gone before the choice had arrived
  useEffect(() => {
    down.value = glide(held ? 1 : 0, calm, 'pop');
  }, [held, calm, down]);
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: down.value * (thick - 1) }] }));

  return (
    <Layout mode="strict">
      <Pressable
        testID={testID}
        accessibilityRole={role}
        accessibilityLabel={label}
        {...(hint ? { accessibilityHint: hint } : {})}
        // unlike accessibilityState, browsers hear these as well
        {...(state?.selected === undefined ? {} : { 'aria-selected': state.selected })}
        {...(state?.checked === undefined ? {} : { 'aria-checked': state.checked })}
        {...(state?.busy ? { 'aria-busy': true } : {})}
        disabled={disabled}
        onPressIn={() => {
          down.value = glide(1, calm, 'press');
        }}
        onPressOut={() => {
          down.value = glide(held ? 1 : 0, calm, 'pop');
        }}
        onPress={() => {
          if (feeling) feel[feeling]();
          onPress?.();
        }}
        {...(onLongPress ? { onLongPress } : {})}
        style={[styles.touch, { borderRadius: round, paddingBottom: thick, opacity: disabled ? 0.55 : 1 }, style]}
      >
        <Layout mode="compatibility">
          <View
            style={[
              styles.lip,
              {
                top: thick,
                borderRadius: round,
                backgroundColor: colour.lip,
                borderColor: colour.rim,
                boxShadow: disabled || thick === 0 ? 'none' : SHADOW.toy,
              },
            ]}
          />
          <Animated.View
            style={[
              styles.face,
              {
                borderRadius: round,
                backgroundColor: colour.face,
                borderColor: colour.rim,
                boxShadow: `inset 0px 3px 0px ${colour.light}, inset 0px -4px 0px ${colour.shade}`,
              },
              faceStyle,
              face,
            ]}
          >
            <Ink value={colour.on}>{children}</Ink>
          </Animated.View>
        </Layout>
      </Pressable>
    </Layout>
  );
}

const styles = StyleSheet.create({
  touch: { minHeight: TOUCH, minWidth: TOUCH, justifyContent: 'center' },
  lip: { position: 'absolute', left: 0, right: 0, bottom: 0, borderWidth: 2 },
  face: { flexGrow: 1, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
