import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import type { LegalWords } from '../../contracts/legal.ts';
import { feel } from '../feel.ts';
import { Icon } from '../icons/Icon.tsx';
import { Rows } from '../surfaces/Row.tsx';
import { colours } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { useTheme } from '../theme/theme.tsx';
import { ROUND, SHADOW, SPACE, TOUCH } from '../theme/tokens.ts';
import { LegalLine } from './LegalLine.tsx';
import { plain } from './legal.ts';

interface LegalBoxesProps {
  items: readonly LegalWords[];
  /** The number of the first one within the whole text. */
  from: number;
  ticked: readonly boolean[];
  onTick(index: number, on: boolean): void;
}
/** Things to agree to, one switch each. Nothing is ticked before a finger did it. */
export const LegalBoxes = ({ items, from, ticked, onTick }: LegalBoxesProps) => (
  <Rows>
    {items.map((words, i) => (
      <Box key={i} words={words} on={ticked[from + i] ?? false} onChange={(on) => onTick(from + i, on)} />
    ))}
  </Rows>
);

function Box({ words, on, onChange }: { words: LegalWords; on: boolean; onChange(on: boolean): void }) {
  const { accent, calm } = useTheme();
  const at = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    at.value = glide(on ? 1 : 0, calm, 'pop');
  }, [on, calm, at]);
  const mark = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, at.value * 2)),
    transform: [{ scale: Math.max(0, at.value) }],
  }));
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={plain(words)}
      aria-checked={on}
      onPress={() => {
        (on ? feel.off : feel.on)();
        onChange(!on);
      }}
      style={({ pressed }) => [styles.line, pressed && styles.pressed]}
    >
      <View style={styles.square}>
        <Animated.View style={[styles.mark, { backgroundColor: accent.face, borderColor: accent.rim }, mark]}>
          <Icon name="sign-check" size={24} color={accent.on} />
        </Animated.View>
      </View>
      <LegalLine words={words} style={styles.words} />
    </Pressable>
  );
}

const SQUARE = 36;
const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.medium,
    minHeight: TOUCH + 8,
    paddingVertical: SPACE.small,
    paddingHorizontal: SPACE.medium,
    borderRadius: ROUND.medium,
  },
  pressed: { backgroundColor: colours.paperDeep },
  square: {
    width: SQUARE,
    height: SQUARE,
    borderRadius: ROUND.small,
    borderWidth: 3,
    borderColor: colours.inkSoft,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.pressedIn,
  },
  mark: {
    position: 'absolute',
    top: -3,
    left: -3,
    width: SQUARE,
    height: SQUARE,
    borderRadius: ROUND.small,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  words: { flex: 1, minWidth: 0 },
});
