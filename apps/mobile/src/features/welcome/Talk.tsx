import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import type { SpeakerProps } from '../../ui/index.ts';
import { IconButton, SPACE, Speaker, useCrowded, useText } from '../../ui/index.ts';

const FACE = 56;
/** On a narrower phone the bubble beside a face and a button would be a column of single words. */
const NARROW = 360;
/** Letters of the usual size. Two short lines fit beside the face everywhere, but no longer word. */
const LONG = { text: 48, word: 10 };
/** Share of the screen that very large letters may take. The rest belongs to what they talk about, and a finger pulls them. */
const MOST = 0.4;

/** The way one beat back, always in the same corner. */
export function BackButton() {
  const t = useText();
  return (
    <IconButton
      icon="sign-back"
      label={t('common.button.back')}
      feeling="back"
      onPress={nav.back}
      style={styles.back}
      testID="welcome-back"
    />
  );
}

export interface TalkProps extends SpeakerProps {
  back?: boolean;
  /** A round button that finds no room in the middle any more, because the letters are so large. */
  beside?: React.ReactNode;
}

/** Somebody talks at the upper edge, and beside it is the way back. */
export function Talk({ back = true, beside, ...speaker }: TalkProps) {
  const { width, height, fontScale } = useWindowDimensions();
  const crowded = useCrowded();
  // a larger letter needs more room in both directions
  const long = speaker.text.length * fontScale ** 2 > LONG.text || longestWord(speaker.text) * fontScale > LONG.word;
  if (crowded || (width < NARROW && back && long))
    return (
      <View style={crowded && { maxHeight: Math.round(height * MOST) }}>
        <Speaker
          size={FACE}
          {...speaker}
          side="right"
          title={
            <View style={styles.buttons}>
              {back ? <BackButton /> : <View />}
              {beside}
            </View>
          }
        />
      </View>
    );
  return (
    <View style={styles.row}>
      {back ? <BackButton /> : null}
      <View style={styles.words}>
        <Speaker size={FACE} {...speaker} />
      </View>
    </View>
  );
}

const longestWord = (text: string): number => Math.max(...text.split(/\s+/).map((word) => word.length));

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.small },
  back: { alignSelf: 'flex-start' },
  words: { flex: 1 },
  buttons: { flexDirection: 'row', justifyContent: 'space-between' },
});
