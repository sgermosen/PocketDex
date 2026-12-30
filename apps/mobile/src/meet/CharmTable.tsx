import type { ElementId } from '@game/core';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import {
  alpha,
  colours,
  ELEMENT_COLOURS,
  glide,
  Icon,
  READING_WIDTH,
  SHADOW,
  SPACE,
  Toy,
  useText,
  useTheme,
  vinyl,
  Words,
} from '../ui/index.ts';

export interface CharmTableProps {
  /** Three, or five for explorers. */
  charms: readonly ElementId[];
  /** This one shines: the hint for a child that cannot read. */
  glow?: ElementId | null | undefined;
  /** Was taken into the hand. The others wait until it is put back. */
  chosen?: ElementId | null | undefined;
  onChoose(charm: ElementId): void;
  /**
   * What lies with the charms, in a row of its own: then `room` is null. Five charms leave a gap in the second row of a low phone, and
   * there it needs no row. It may be so many points wide.
   */
  beside?: (room: number | null) => React.ReactNode;
}

const SIZE = 96;
/** Two rows on a low phone: there has to be room for somebody above them. With large letters the words need more of it as well. */
const LOW = { below: 700, letters: 1.2, size: 76 };
const GAP = SPACE.medium;

/** What could it need? Every charm is a toy that a child knows from home. */
export function CharmTable({ charms, glow = null, chosen = null, onChoose, beside }: CharmTableProps) {
  const { width, height, fontScale } = useWindowDimensions();
  const room = Math.min(width, READING_WIDTH) - SPACE.normal * 2;
  // three lie side by side on every phone; five need a second row there
  const low = charms.length > 3 && height < LOW.below * Math.min(LOW.letters, Math.max(1, fontScale));
  const size = Math.min(low ? LOW.size : SIZE, Math.floor((room - GAP * 2) / 3));
  const below = charms.length - Math.floor((room + GAP) / (size + GAP));
  const gap = low && below > 0 ? room - (size + GAP) * below : null;
  return (
    <>
      <View style={styles.table} testID="charm-table">
        {charms.map((charm, i) => (
          <Charm
            key={charm}
            charm={charm}
            turn={i}
            size={size}
            glows={glow === charm}
            chosen={chosen === charm}
            waits={chosen !== null && chosen !== charm}
            onPress={() => onChoose(charm)}
          />
        ))}
        {gap === null ? null : beside?.(gap)}
      </View>
      {gap === null ? beside?.(null) : null}
    </>
  );
}

interface CharmProps {
  charm: ElementId;
  turn: number;
  size: number;
  glows: boolean;
  chosen: boolean;
  waits: boolean;
  onPress: () => void;
}
function Charm({ charm, turn, size, glows, chosen, waits, onPress }: CharmProps) {
  const t = useText();
  const { calm } = useTheme();
  const bob = useSharedValue(0);
  const light = useSharedValue(0);
  const lifted = useSharedValue(0);

  useEffect(() => {
    if (calm) return;
    // one after the other says hello, then all of them rest for a while: toys, not advertising
    bob.value = withDelay(
      900 + turn * 240,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 380 }),
          withTiming(0, { duration: 460 }),
          withDelay(3_600, withTiming(0, { duration: 0 })),
        ),
        -1,
      ),
    );
    return () => {
      bob.value = 0;
    };
  }, [calm, turn, bob]);
  useEffect(() => {
    if (!glows) {
      light.value = withTiming(0, { duration: 200 });
      return;
    }
    light.value = calm
      ? withTiming(1, { duration: 400 })
      : withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0.6, { duration: 800 })), -1, true);
    return () => {
      light.value = 0;
    };
  }, [glows, calm, light]);
  useEffect(() => {
    lifted.value = glide(chosen ? 1 : 0, calm, 'pop');
  }, [chosen, calm, lifted]);

  const place = useAnimatedStyle(() => ({
    opacity: withTiming(waits ? 0.45 : 1, { duration: 220 }),
    transform: [
      { translateY: -6 * bob.value - 10 * lifted.value },
      { rotate: `${(turn % 2 ? -1 : 1) * (bob.value * 3.4 - 1.2)}deg` },
      { scale: 1 + 0.06 * lifted.value },
    ],
  }));
  // only the light breathes, the toy stands still for the finger
  const shine = useAnimatedStyle(() => ({
    opacity: light.value,
    transform: [{ scale: 0.95 + light.value * 0.05 }],
  }));
  const word = t(`common.element.${charm}`);
  return (
    <Animated.View
      // its light falls behind the others, not over them
      style={{ zIndex: glows ? 0 : 1 }}
      entering={
        calm
          ? FadeIn.duration(200)
          : ZoomIn.delay(turn * 80)
              .springify()
              .damping(13)
              .stiffness(280)
      }
    >
      <Animated.View style={place}>
        <Animated.View style={[styles.shine, shine]} pointerEvents="none" />
        <Toy
          label={word}
          colour={vinyl(ELEMENT_COLOURS[charm].main)}
          round={28}
          thick={8}
          held={chosen}
          state={{ selected: chosen }}
          onPress={onPress}
          style={{ width: size, minHeight: size + 8 }}
          faceStyle={styles.face}
          testID={`charm-${charm}`}
        >
          <View style={[styles.window, { width: size * 0.66, height: size * 0.66, borderRadius: size * 0.33 }]}>
            <Icon name={`element-${charm}`} size={Math.round(size * 0.5)} />
          </View>
          <Words kind="label" align="center" lines={1} maxFontSizeMultiplier={1.2} style={styles.word}>
            {word}
          </Words>
        </Toy>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  table: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: GAP },
  face: { gap: 2, paddingTop: 6, paddingBottom: 8, paddingHorizontal: 4 },
  window: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.pressedIn,
  },
  word: { alignSelf: 'stretch' },
  // honey, a band of paper, and light: to be seen on every ground, also by weak eyes
  shine: {
    position: 'absolute',
    top: -5,
    right: -5,
    bottom: -5,
    left: -5,
    borderRadius: 33,
    backgroundColor: colours.honey,
    boxShadow: `0px 0px 0px 4px ${colours.paperLight}, 0px 0px 22px 14px ${alpha(colours.honey, 0.9)}`,
  },
});
