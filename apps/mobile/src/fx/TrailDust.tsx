import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { useTheme } from '../ui/theme/theme.tsx';
import { type Dust, grainSize, NO_DUST, nextDust } from './dust.ts';
import { star } from './star.ts';

export interface TrailDustProps {
  /** Place of the finger or of a walking thing. null = nothing there, the rest of the dust settles. */
  at: SharedValue<{ x: number; y: number } | null>;
  colour?: string;
  style?: StyleProp<ViewStyle>;
}

/** Golden dust that a finger leaves behind. */
export function TrailDust({ at, colour = '#ffc43a', style }: TrailDustProps) {
  const { calm } = useTheme();
  const every = calm ? 40 : 15;
  const dust = useSharedValue<Dust>(NO_DUST);
  useFrameCallback(({ timeSincePreviousFrame }) => {
    'worklet';
    const finger = at.value;
    if (!finger && !dust.value.grains.length) return;
    dust.value = nextDust(dust.value, finger, Math.min(0.05, (timeSincePreviousFrame ?? 16) / 1000), every);
  });
  const stars = useDerivedValue(() => {
    const path = Skia.PathBuilder.Make();
    for (const one of dust.value.grains) star(path, one.x, one.y, grainSize(one));
    return path.build();
  });
  const cores = useDerivedValue(() => {
    const path = Skia.PathBuilder.Make();
    for (const one of dust.value.grains) star(path, one.x, one.y, grainSize(one) * 0.5);
    return path.build();
  });
  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none" aria-hidden>
      <Canvas style={styles.fill}>
        {/* a warm rim keeps the light visible on a bright sky */}
        <Path path={stars} color="#a85a12" style="stroke" strokeWidth={2.4} strokeJoin="round" opacity={0.4} />
        <Path path={stars} color={colour} />
        <Path path={cores} color="#fffbe9" />
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
