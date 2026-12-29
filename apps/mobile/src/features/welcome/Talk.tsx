import { StyleSheet, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import type { SpeakerProps } from '../../ui/index.ts';
import { IconButton, SPACE, Speaker, useText } from '../../ui/index.ts';

/** Somebody talks at the upper edge, and beside it is the way one beat back. */
export function Talk({ back = true, ...speaker }: SpeakerProps & { back?: boolean }) {
  const t = useText();
  return (
    <View style={styles.row}>
      {back ? (
        <IconButton
          icon="sign-back"
          label={t('common.button.back')}
          feeling="back"
          size={48}
          onPress={nav.back}
          testID="welcome-back"
        />
      ) : null}
      <View style={styles.words}>
        <Speaker size={56} {...speaker} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.small },
  words: { flex: 1 },
});
