import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { nav } from '../../nav/index.ts';
import { Icon, SPACE, useText, useTheme, Words } from '../../ui/index.ts';

/** The second touch of a quick finger was meant for the button, and would take away the last picture of the day. */
const HEARS_AFTER_MS = 700;
const goHome = (): void => nav.reset('globe');

/** The last picture of the day. Nothing to do here: that is the point. A touch, or the next time the app is opened, leads to the globe. */
export function GoodNight() {
  const t = useText();
  const { calm } = useTheme();
  const [hears, setHears] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setHears(true), HEARS_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    const watching = AppState.addEventListener('change', (state) => {
      if (state === 'background') goHome();
    });
    return () => watching.remove();
  }, []);
  return (
    <Animated.View
      style={StyleSheet.absoluteFill}
      entering={FadeIn.duration(calm ? 300 : 1_200)}
      accessibilityViewIsModal
    >
      <Pressable
        style={styles.night}
        disabled={!hears}
        onPress={goHome}
        accessibilityRole="button"
        accessibilityLabel={`${t('outing.campfire.night.title')} ${t('outing.campfire.night.text')}`}
        testID="good-night"
      >
        <View style={styles.wick}>
          <View style={styles.glow} />
          <Icon name="wick-asleep" size={150} />
        </View>
        <View style={styles.words}>
          <Words kind="title" color="cream" align="center">
            {t('outing.campfire.night.title')}
          </Words>
          <Words kind="body" color="#c9c2e2" align="center">
            {t('outing.campfire.night.text')}
          </Words>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  night: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.large,
    padding: SPACE.large,
    backgroundColor: '#141027',
  },
  wick: { alignItems: 'center', justifyContent: 'center' },
  glow: {
    position: 'absolute',
    width: 420,
    height: 420,
    backgroundImage:
      'radial-gradient(circle, rgba(255,184,92,0.42) 0%, rgba(255,150,70,0.16) 42%, rgba(255,150,70,0) 70%)',
  },
  words: { gap: SPACE.small },
});
