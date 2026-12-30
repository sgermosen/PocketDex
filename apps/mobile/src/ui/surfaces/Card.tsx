import type { StyleProp, ViewStyle } from 'react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { feel } from '../feel.ts';
import { mix } from '../theme/colour-math.ts';
import { colours, vinyl } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { Ink, useTheme } from '../theme/theme.tsx';
import { ROUND, SHADOW, SPACE, seam } from '../theme/tokens.ts';

export interface CardProps {
  /** paper = cream cardboard; felt = soft tint of a colour; vinyl = strong colour for one important thing. */
  look?: 'paper' | 'felt' | 'vinyl';
  /** Colour for felt and vinyl. Default: the accent of the globe. */
  colour?: string;
  /** Sewn edge. Default: yes, except in grown-up places. */
  stitched?: boolean;
  /** Makes the whole card a button. Needs a label. */
  onPress?: () => void;
  onLongPress?: () => void;
  label?: string;
  selected?: boolean;
  disabled?: boolean;
  round?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  children?: React.ReactNode;
}

/** A patch of paper, felt or vinyl with a sewn edge. */
export function Card({
  look = 'paper',
  colour,
  stitched,
  onPress,
  onLongPress,
  label,
  selected = false,
  disabled = false,
  round = ROUND.large,
  style,
  testID,
  children,
}: CardProps) {
  const { realm, grownUp, calm } = useTheme();
  const base = colour ?? realm.accent;
  const toy = vinyl(base);
  const skin =
    look === 'paper'
      ? { fill: colours.paper, edge: colours.paperEdge, thread: colours.stitch, ink: colours.ink }
      : look === 'felt'
        ? {
            fill: mix(base, colours.paperLight, 0.8),
            edge: mix(base, colours.paper, 0.45),
            thread: mix(base, colours.paper, 0.4),
            ink: colours.ink,
          }
        : { fill: toy.face, edge: toy.rim, thread: toy.light, ink: toy.on };
  const body: ViewStyle = {
    backgroundColor: skin.fill,
    borderColor: selected ? toy.face : skin.edge,
    borderRadius: round,
    borderWidth: selected ? 4 : 2,
    borderBottomWidth: selected ? 6 : 5,
    boxShadow: SHADOW.toy,
  };
  const content = (
    <Ink value={skin.ink}>
      {(stitched ?? !grownUp) ? <View style={seam(skin.thread, 6, round)} /> : null}
      {children}
    </Ink>
  );

  const down = useSharedValue(0);
  const press = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - down.value * 0.025 }, { translateY: down.value * 2 }],
  }));
  if (!onPress) {
    return (
      <View testID={testID} style={[styles.card, body, style]}>
        {content}
      </View>
    );
  }
  return (
    <AnimatedPressable
      testID={testID}
      accessibilityRole="button"
      {...(label ? { accessibilityLabel: label } : {})}
      // unlike accessibilityState, browsers hear this as well
      aria-selected={selected}
      disabled={disabled}
      onPressIn={() => {
        down.value = glide(1, calm, 'press');
      }}
      onPressOut={() => {
        down.value = glide(0, calm, 'pop');
      }}
      onPress={() => {
        feel.tap();
        onPress();
      }}
      {...(onLongPress ? { onLongPress } : {})}
      style={[styles.card, body, disabled && styles.off, style, press]}
    >
      {content}
    </AnimatedPressable>
  );
}
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const styles = StyleSheet.create({
  card: { padding: SPACE.normal, overflow: 'visible' },
  off: { opacity: 0.55 },
});
