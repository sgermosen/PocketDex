import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import type { IconName } from '../../ui/index.ts';
import { colours, Icon, SHADOW, SPACE, useTheme, Words } from '../../ui/index.ts';
import { LOW } from './measures.ts';

/** One short line between the guest and the friend. Always in the same place, and it takes no room of its own. */
export function SayLine({ text, icon }: { text: string; icon: IconName }) {
  const { calm } = useTheme();
  const low = useWindowDimensions().height < LOW;
  return (
    <Animated.View
      key={text}
      entering={calm ? FadeIn.duration(160) : ZoomIn.springify().damping(14).stiffness(320)}
      exiting={FadeOut.duration(160)}
      style={styles.line}
      pointerEvents="none"
      testID="match-says"
    >
      <Icon name={icon} size={low ? 24 : 30} />
      <View style={styles.words}>
        <Words kind={low ? 'strong' : 'heading'} maxFontSizeMultiplier={1.2}>
          {text}
        </Words>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: SPACE.small,
    maxWidth: '100%',
    paddingVertical: SPACE.tiny + 2,
    paddingLeft: SPACE.medium,
    paddingRight: SPACE.normal,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.float,
  },
  words: { flexShrink: 1 },
});
