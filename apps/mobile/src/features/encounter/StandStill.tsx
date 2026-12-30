import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { colours, Icon, READING_WIDTH, SHADOW, SPACE, Speaker, useText } from '../../ui/index.ts';

export interface StandStillProps {
  /** Lies over the free middle and moves nothing there, because half a game or half a ribbon waits below it. */
  over?: boolean;
}

/** On a lower screen somebody fills the whole middle: a sign right above the words would lie on its face, so it stands above its head. */
const LOW = 700;

/** Somebody has walked on. Walking and playing are two things, so everybody waits here, and nothing is lost. */
export function StandStill({ over = false }: StandStillProps) {
  const t = useText();
  const { height } = useWindowDimensions();
  return (
    <Animated.View
      style={[styles.place, over && styles.over, over && height < LOW && styles.apart]}
      entering={FadeIn.duration(250)}
      testID="stand-still"
    >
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
  over: {
    position: 'absolute',
    bottom: 0,
    alignSelf: 'center',
    width: '100%',
    maxWidth: READING_WIDTH,
    paddingHorizontal: SPACE.normal,
    paddingBottom: SPACE.small,
  },
  apart: { top: 0, justifyContent: 'space-between' },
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
