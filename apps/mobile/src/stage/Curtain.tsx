/** A wall of soft mist that rolls over the stage while one set is taken away and the next one is built. */
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useStore } from 'zustand';
import { CLOSE_MS, director, OPEN_MS } from './director.ts';
import { lightness } from './look/moods.ts';
import { curtainColor } from './scenes/colours.ts';
import { useCalm } from './use-quality.ts';

interface Cloud {
  /** Place and size in shares of the screen. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** How much lighter than the mist around it. */
  light: number;
  /** Where it goes when the mist parts, in shares of the screen. */
  aside: number;
  up: number;
}
const CLOUDS: readonly Cloud[] = [
  { left: -0.45, top: -0.12, width: 1.4, height: 0.74, light: 0.44, aside: -0.4, up: -0.06 },
  { left: 0.1, top: 0.2, width: 1.45, height: 0.66, light: 0.34, aside: 0.4, up: -0.02 },
  { left: -0.5, top: 0.54, width: 1.3, height: 0.62, light: 0.24, aside: -0.35, up: 0.08 },
];
/** Darker than this it is night, and mist is blue in the light of the moon. */
const NIGHT = 0.2;

export function Curtain() {
  const phase = useStore(director.store, (state) => state.phase);
  const color = useStore(director.store, (state) => curtainColor(state.next ?? state.scene));
  const closed = useSharedValue(1);
  const shut = phase === 'closing' || phase === 'building';
  useEffect(() => {
    closed.value = withTiming(shut ? 1 : 0, {
      duration: shut ? CLOSE_MS - 40 : OPEN_MS,
      easing: shut ? Easing.in(Easing.quad) : Easing.inOut(Easing.quad),
    });
  }, [shut, closed]);
  const mist = useAnimatedStyle(() => ({ opacity: closed.value }));
  const glow = lightness(color) < NIGHT ? '159,176,255' : '255,255,255';
  return (
    <View style={styles.all} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color }, mist]} />
      {CLOUDS.map((cloud, i) => (
        <Puff key={i} cloud={cloud} glow={glow} closed={closed} />
      ))}
    </View>
  );
}

/** They leave a little later than the wall behind them, so that the last thing to be seen of the curtain is mist. */
function Puff({ cloud, glow, closed }: { cloud: Cloud; glow: string; closed: SharedValue<number> }) {
  const { width, height } = useWindowDimensions();
  const calm = useCalm();
  const { light, aside, up } = cloud;
  const style = useAnimatedStyle(() => {
    const away = calm ? 0 : 1 - closed.value;
    return {
      opacity: Math.min(1, closed.value * 1.6) * light,
      transform: [{ translateX: away * aside * width }, { translateY: away * up * height }],
    };
  });
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: cloud.left * width,
          top: cloud.top * height,
          width: cloud.width * width,
          height: cloud.height * height,
          // without any edge: a round border would draw a hard line through the picture
          backgroundImage: `radial-gradient(ellipse, rgba(${glow},1) 0%, rgba(${glow},0.86) 20%, rgba(${glow},0.52) 38%, rgba(${glow},0.18) 55%, rgba(${glow},0) 70%)`,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({ all: { ...StyleSheet.absoluteFill, overflow: 'hidden' } });
