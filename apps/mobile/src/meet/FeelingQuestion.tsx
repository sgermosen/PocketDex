import type { MoodId } from '@game/core';
import { useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { services } from '../services/index.ts';
import { MoodFace, READING_WIDTH, SPACE, useText, useTheme } from '../ui/index.ts';

export interface FeelingQuestionProps {
  /** Usually three, one of them is right. */
  feelings: readonly MoodId[];
  /** The feeling that it really has. */
  mood: MoodId;
  /** Faces that were touched when this question was here before. */
  before?: readonly MoodId[];
  /** The very first touch, right or not. The rules count only this one. */
  onGuess(guess: MoodId): void;
  /** Every touch that counts. Whoever takes the question away for a while keeps them for `before`. */
  onTouch?(face: MoodId): void;
  /** The right face was touched, with the first touch or later. After `onGuess`. */
  onFound(): void;
}

/** Room that a card needs around its face. */
const AROUND = 22;

const NOBODY: readonly MoodId[] = [];

/** "How does it feel?" Big faces with one word each. One that does not fit lies down for a nap, and nobody says "wrong". */
export function FeelingQuestion({ feelings, mood, before = NOBODY, onGuess, onTouch, onFound }: FeelingQuestionProps) {
  const t = useText();
  const { calm } = useTheme();
  const { width } = useWindowDimensions();
  const [touched, setTouched] = useState(before);
  /** Two quick thumbs may touch before the picture has changed. */
  const known = useRef(new Set(before));

  const touch = (guess: MoodId): void => {
    const all = known.current;
    if (all.has(guess) || all.has(mood)) return;
    const first = all.size === 0;
    all.add(guess);
    setTouched([...all]);
    const right = guess === mood;
    services.audio.play(right ? 'feeling-right' : 'feeling-hint');
    services.haptics.play(right ? 'success' : 'soft');
    if (first) onGuess(guess);
    onTouch?.(guess);
    if (right) onFound();
  };

  const room = Math.min(width, READING_WIDTH) - SPACE.normal * 2 - SPACE.small * (feelings.length - 1);
  const face = Math.min(104, Math.floor(room / feelings.length) - AROUND);
  return (
    <View style={styles.row} testID="feeling-question">
      {feelings.map((feeling, i) => (
        <Animated.View
          key={feeling}
          style={styles.place}
          entering={
            calm
              ? FadeIn.duration(200)
              : ZoomIn.delay(i * 90)
                  .springify()
                  .damping(14)
                  .stiffness(260)
          }
        >
          <MoodFace
            mood={feeling}
            label={t(`common.mood.${feeling}`)}
            size={face}
            turn={i}
            state={!touched.includes(feeling) ? 'open' : feeling === mood ? 'right' : 'resting'}
            onPress={() => touch(feeling)}
            testID={`feeling-${feeling}`}
          />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch', gap: SPACE.small, width: '100%' },
  // the card inside grows along the row, so its place has to be a row too
  place: { flex: 1, flexDirection: 'row' },
});
