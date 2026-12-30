import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { colours, Icon, SHADOW, SPACE, Speaker, useText } from '../../ui/index.ts';

/** Somebody has walked on. Walking and playing are two things, so everybody waits here, and nothing is lost. */
export function StandStill() {
  const t = useText();
  return (
    <Animated.View style={styles.place} entering={FadeIn.duration(250)} testID="stand-still">
      <View style={styles.sign} aria-hidden>
        <Icon name="stand-still" size={76} />
      </View>
      {/* the globe says it with the same words */}
      <Speaker text={t('home.near.standStill')} face="calm" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { gap: SPACE.medium },
  sign: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.float,
  },
});
