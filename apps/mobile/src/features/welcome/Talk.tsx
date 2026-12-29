import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import type { SpeakerProps } from '../../ui/index.ts';
import { IconButton, SPACE, Speaker, useText } from '../../ui/index.ts';

const FACE = 56;
/** On a narrower phone the bubble beside a face and a button would be a column of single words. */
const NARROW = 360;
/** Letters. Two short lines fit beside the face everywhere. */
const LONG = 48;

/** The way one beat back, always in the same corner. */
export function BackButton() {
  const t = useText();
  return (
    <IconButton
      icon="sign-back"
      label={t('common.button.back')}
      feeling="back"
      size={48}
      onPress={nav.back}
      style={styles.back}
      testID="welcome-back"
    />
  );
}

/** Somebody talks at the upper edge, and beside it is the way back. */
export function Talk({ back = true, ...speaker }: SpeakerProps & { back?: boolean }) {
  const { width } = useWindowDimensions();
  if (width < NARROW && back && speaker.text.length > LONG)
    return <Speaker size={FACE} {...speaker} side="right" title={<BackButton />} />;
  return (
    <View style={styles.row}>
      {back ? <BackButton /> : null}
      <View style={styles.words}>
        <Speaker size={FACE} {...speaker} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.small },
  back: { alignSelf: 'flex-start' },
  words: { flex: 1 },
});
