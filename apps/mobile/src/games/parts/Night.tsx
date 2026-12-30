import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useOverTheEdge } from '../../stage/index.ts';
import type { Room } from '../room.ts';

export interface NightProps {
  room: Room;
  /** 0-1: a deep blue evening over the whole picture, a little less where the creature stands. */
  dark: number;
  /** 0-1: warm light from below. */
  warm?: number;
}

/** Evening and lamplight. They come and go slowly. */
export function Night({ room, dark, warm = 0 }: NightProps) {
  useOverTheEdge({ light: 0.02, share: dark * AT_THE_EDGE });
  return (
    <View style={[styles.screen, room.screen]} pointerEvents="none">
      <Wash image={NIGHT} strength={dark} />
      <Wash image={WARMTH} strength={warm} />
    </View>
  );
}

function Wash({ image, strength }: { image: string; strength: number }) {
  const shown = useSharedValue(strength);
  useEffect(() => {
    shown.value = withTiming(strength, { duration: 700 });
  }, [strength, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value }));
  return <Animated.View style={[StyleSheet.absoluteFill, { backgroundImage: image }, style]} />;
}

const NIGHT =
  'radial-gradient(circle at 50% 46%, rgba(26,29,92,0.34) 0%, rgba(22,24,80,0.66) 38%, rgba(15,16,58,0.88) 100%)';
/** So much of the picture is hidden up there, where the phone shows its clock. */
const AT_THE_EDGE = 0.84;
const WARMTH = 'linear-gradient(0deg, rgba(255,186,92,0.5) 0%, rgba(255,196,110,0.2) 34%, rgba(255,200,120,0) 62%)';

const styles = StyleSheet.create({ screen: { position: 'absolute' } });
