import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useStageApi } from '../stage/index.ts';
import { useTheme } from '../ui/theme/theme.tsx';

/** Same values as expo-splash-screen in app.config.ts, so that this picture takes over without a blink. */
export const SPLASH = { background: '#171a3a', width: Platform.OS === 'android' ? 176 : 200 } as const;
const PICTURE = require('../../assets/splash.png') as number;
/** Longest wait for the first 3D scene. Behind it a soft curtain of mist is still better than a frozen picture. */
const PATIENCE_MS = 3500;

// before the first component exists, otherwise the splash would be gone too early
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** The snow globe of the splash comes closer and opens into the first scene. ready = letters and player are there. */
export function Opening({ ready }: { ready: boolean }) {
  const { calm } = useTheme();
  const stage = useStageApi();
  const [open, setOpen] = useState(false);
  const [gone, setGone] = useState(false);
  const way = useSharedValue(0);

  useEffect(() => {
    if (!ready) return;
    const since = Date.now();
    const timer = setInterval(() => {
      if (!stage.ready() && Date.now() - since < PATIENCE_MS) return;
      clearInterval(timer);
      setOpen(true);
    }, 60);
    return () => clearInterval(timer);
  }, [ready, stage]);
  useEffect(() => {
    if (!open) return;
    const done = (): void => setGone(true);
    way.value = withTiming(1, { duration: 700, easing: Easing.inOut(Easing.quad) }, () => {
      'worklet';
      scheduleOnRN(done);
    });
  }, [open, way]);

  const night = useAnimatedStyle(() => ({ opacity: 1 - Math.max(0, way.value - 0.15) / 0.85 }));
  const globe = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(1, way.value / 0.7),
    transform: [{ scale: calm ? 1 : 1 + way.value * way.value * 1.6 }],
  }));
  if (gone) return null;
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.middle]}
      pointerEvents={open ? 'none' : 'auto'}
      testID="opening"
      aria-hidden
    >
      <Animated.View style={[StyleSheet.absoluteFill, styles.night, night]} />
      <Animated.View style={globe}>
        <Image
          source={PICTURE}
          style={styles.picture}
          onLoad={() => SplashScreen.hide()}
          onError={() => SplashScreen.hide()}
          fadeDuration={0}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  middle: { alignItems: 'center', justifyContent: 'center' },
  night: { backgroundColor: SPLASH.background },
  picture: { width: SPLASH.width, height: SPLASH.width },
});
