import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { useTheme } from '../ui/theme/theme.tsx';
import { star } from './star.ts';

export interface TrailDustProps {
  /** Place of the finger or of a walking thing. null = nothing there, the rest of the dust settles. */
  at: SharedValue<{ x: number; y: number } | null>;
  colour?: string;
  style?: StyleProp<ViewStyle>;
}

interface Grain {
  x: number;
  y: number;
  /** Seconds since it left the finger. */
  age: number;
  drift: number;
  size: number;
}
const LIFE = 0.95;
const MOST = 34;

/** Golden dust that a finger leaves behind. */
export function TrailDust({ at, colour = '#ffd879', style }: TrailDustProps) {
  const { calm } = useTheme();
  const grains = useSharedValue<Grain[]>([]);
  const seed = useSharedValue(0);
  useFrameCallback(({ timeSincePreviousFrame }) => {
    'worklet';
    const finger = at.value;
    if (!finger && !grains.value.length) return;
    const dt = Math.min(0.05, (timeSincePreviousFrame ?? 16) / 1000);
    const next = grains.value.filter((one) => one.age + dt < LIFE).map((one) => ({ ...one, age: one.age + dt, x: one.x + one.drift * dt, y: one.y + (18 + one.age * 60) * dt }));
    if (finger && next.length < (calm ? 8 : MOST)) {
      const n = seed.value++;
      const spread = Math.sin(n * 12.9898) * 43758.5453;
      const a = spread - Math.floor(spread);
      next.push({ x: finger.x + (a - 0.5) * 22, y: finger.y + (((a * 7) % 1) - 0.5) * 22, age: 0, drift: (((a * 13) % 1) - 0.5) * 44, size: 4 + ((a * 29) % 1) * 6 });
    }
    grains.value = next;
  });
  const dust = useDerivedValue(() => {
    const path = Skia.PathBuilder.Make();
    for (const { x, y, age, size } of grains.value) {
      star(path, x, y, size * Math.sin(Math.min(1, age / LIFE + 0.12) * Math.PI));
    }
    return path.build();
  });
  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none" aria-hidden>
      <Canvas style={styles.fill}>
        <Path path={dust} color={colour} style="stroke" strokeWidth={5} strokeJoin="round" opacity={0.35} />
        <Path path={dust} color="#fffbe9" />
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
