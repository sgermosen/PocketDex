import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../icons/Icon.tsx';
import { Words } from '../text/Words.tsx';
import { colours } from '../theme/colours.ts';
import { SHADOW, SPACE } from '../theme/tokens.ts';

/**
 * A quiet line for the grown-up who sits next to the child, for example "Ask: how can you tell?". The teacup says who is meant,
 * so that a child who can read knows as well.
 */
export function GrownUpLine({ text, style }: { text: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.line, style]}>
      <Icon name="parents" size={26} />
      <Words kind="label" color={colours.navy} style={styles.words}>
        {text}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: SPACE.small,
    paddingVertical: 6,
    paddingHorizontal: SPACE.medium,
    borderRadius: 18,
    backgroundColor: 'rgba(255,253,246,0.94)',
    boxShadow: SHADOW.low,
  },
  words: { flexShrink: 1 },
});
