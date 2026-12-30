/** Small pictures with one meaning: element, feeling, rarity, ribbon. */
import type { ElementId, MoodId, Rarity, SealId } from '@game/core';
import { useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { feel } from '../feel.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/names.ts';
import { Words } from '../text/Words.tsx';
import { mix } from '../theme/colour-math.ts';
import { colours, MOOD_COLOURS } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { useTheme } from '../theme/theme.tsx';
import { SHADOW, SPACE } from '../theme/tokens.ts';

interface PictureProps {
  size?: number;
  /** The word for it, from the texts in common. Shown below the picture with `named`. */
  label: string;
  named?: boolean;
  style?: StyleProp<ViewStyle>;
}
const Picture = ({ icon, size = 40, label, named = false, style }: PictureProps & { icon: IconName }) =>
  named ? (
    <View style={[styles.named, style]} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Icon name={icon} size={size} />
      <Words kind="label" align="center" lines={1}>
        {label}
      </Words>
    </View>
  ) : (
    <Icon name={icon} size={size} label={label} style={style} />
  );

/** Every element has its own picture and its own outline. */
export const ElementBadge = ({ element, ...rest }: PictureProps & { element: ElementId }) => (
  <Picture icon={`badge-${element}`} {...rest} />
);
/** Rarity is a sewing button: more holes, more edges, more work by Nana. */
export const RarityButton = ({ rarity, ...rest }: PictureProps & { rarity: Rarity }) => (
  <Picture icon={`button-${rarity}`} {...rest} />
);
export const RibbonShape = ({ seal, ...rest }: PictureProps & { seal: SealId }) => (
  <Picture icon={`ribbon-${seal}`} {...rest} />
);

export interface MoodFaceProps {
  mood: MoodId;
  /** The word for the feeling. */
  label: string;
  size?: number;
  onPress?: () => void;
  /** open = can be chosen; right = found; resting = not this one, it lies down for a nap. */
  state?: 'open' | 'right' | 'resting';
  /** Position in a row, so that the faces do not breathe in step. */
  turn?: number;
  testID?: string;
}

/** A feeling as a big face with its word. In a question it can be touched. */
export function MoodFace({ mood, label, size = 84, onPress, state = 'open', turn = 0, testID }: MoodFaceProps) {
  const { calm } = useTheme();
  const breath = useSharedValue(0);
  const down = useSharedValue(0);
  const nap = useSharedValue(0);
  const joy = useSharedValue(1);

  useEffect(() => {
    if (calm || state !== 'open' || !onPress) {
      breath.value = 0;
      return;
    }
    breath.value = withDelay(
      turn * 260,
      withRepeat(withSequence(withTiming(1, { duration: 1100 }), withTiming(0, { duration: 1300 })), -1),
    );
    return () => {
      breath.value = 0;
    };
  }, [calm, state, onPress, turn, breath]);
  useEffect(() => {
    nap.value = glide(state === 'resting' ? 1 : 0, calm, 'settle');
    if (state === 'right' && !calm)
      joy.value = withSequence(withTiming(1.18, { duration: 130 }), glide(1, calm, 'pop'));
  }, [state, calm, nap, joy]);

  const move = useAnimatedStyle(() => ({
    opacity: 1 - nap.value * 0.45,
    transform: [
      { translateY: -3 * breath.value + nap.value * size * 0.16 },
      { rotate: `${nap.value * 82}deg` },
      { scale: (1 - down.value * 0.08) * joy.value * (1 - nap.value * 0.22) },
    ],
  }));
  const tint = MOOD_COLOURS[mood];
  return (
    <Pressable
      testID={testID}
      accessibilityRole={onPress ? 'button' : 'image'}
      accessibilityLabel={label}
      // unlike accessibilityState, browsers hear this as well
      aria-selected={state === 'right'}
      aria-disabled={state === 'resting'}
      disabled={!onPress || state !== 'open'}
      onPressIn={() => {
        down.value = glide(1, calm, 'press');
      }}
      onPressOut={() => {
        down.value = glide(0, calm, 'pop');
      }}
      onPress={() => {
        feel.tap();
        onPress?.();
      }}
      style={[
        styles.mood,
        onPress && styles.card,
        onPress && {
          borderColor: state === 'right' ? tint : colours.paperEdge,
          backgroundColor: state === 'right' ? mix(tint, colours.paperLight, 0.72) : colours.paper,
        },
      ]}
    >
      <Animated.View style={move}>
        <Icon name={`mood-${mood}`} size={size} />
      </Animated.View>
      {/* the face says it, the word only helps: it must not outgrow the card */}
      <Words
        kind="strong"
        align="center"
        lines={1}
        maxFontSizeMultiplier={1.25}
        color={state === 'resting' ? 'soft' : 'ink'}
      >
        {label}
      </Words>
      {state === 'right' ? (
        <View style={styles.found}>
          <Icon name="sign-check" size={18} color={colours.cream} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  named: { alignItems: 'center', gap: 2 },
  mood: { alignItems: 'center', gap: SPACE.tiny },
  card: {
    flexGrow: 1,
    flexBasis: 0,
    paddingVertical: SPACE.medium,
    paddingHorizontal: SPACE.tiny,
    borderRadius: 26,
    borderWidth: 3,
    borderBottomWidth: 6,
    boxShadow: SHADOW.toy,
  },
  found: {
    position: 'absolute',
    top: -8,
    right: -6,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.good,
    borderWidth: 3,
    borderColor: colours.paperLight,
  },
});
