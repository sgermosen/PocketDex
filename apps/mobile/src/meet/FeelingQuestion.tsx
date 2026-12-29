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
  /** The very first touch, right or not. The rules count only this one. */
  onGuess(guess: MoodId): void;
  /** The right face was touched, with the first touch or later. After `onGuess`. */
  onFound(): void;
}

/** Room that a card needs around its face. */
const AROUND = 22;

/** "How does it feel?" Big faces with one word each. One that does not fit lies down for a nap, and nobody says "wrong". */
export function FeelingQuestion({ feelings, mood, onGuess, onFound }: FeelingQuestionProps) {
  const t = useText();
  const { calm } = useTheme();
  const { width } = useWindowDimensions();
  const [resting, setResting] = useState<readonly MoodId[]>([]);
  const [found, setFound] = useState(false);
  /** Two quick thumbs may touch before the picture has changed. */
  const touched = useRef(new Set<MoodId>());

  const touch = (guess: MoodId): void => {
    const before = touched.current;
    if (before.has(guess) || before.has(mood)) return;
    const first = before.size === 0;
    before.add(guess);
    const right = guess === mood;
    services.audio.play(right ? 'feeling-right' : 'feeling-hint');
    services.haptics.play(right ? 'success' : 'soft');
    if (right) setFound(true);
    else setResting((now) => [...now, guess]);
    if (first) onGuess(guess);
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
            state={found && feeling === mood ? 'right' : resting.includes(feeling) ? 'resting' : 'open'}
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
