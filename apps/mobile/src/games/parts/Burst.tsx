import { Canvas, Circle, Path, Skia } from '@shopify/react-native-skia';
import { View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { useDerivedValue } from 'react-native-reanimated';
import { star } from '../../fx/star.ts';
import { colours, useTheme } from '../../ui/index.ts';
import type { Spot } from '../room.ts';

export interface BurstProps {
  at: Spot;
  /** How far the stars fly. */
  reach: number;
  /** 0 = they start, 1 = all of them are gone. Whoever plays it moves it from 0 to 1. */
  run: SharedValue<number>;
  colour?: string;
  /** Radius of something round that has just burst: its edge flies apart as well. */
  skin?: number;
}

const STARS = 11;

/** A handful of small lights that fly apart, for something that has worked. In calm motion they only light up and fade. */
export function Burst({ at, reach, run, colour = colours.honey, skin = 0 }: BurstProps) {
  const { calm } = useTheme();
  const side = reach * 2 + 24;
  const stars = useDerivedValue(() => {
    const path = Skia.PathBuilder.Make();
    const t = run.value;
    if (t > 0 && t < 1)
      for (let i = 0; i < STARS; i++) {
        const angle = (i / STARS) * Math.PI * 2 + (i % 3) * 0.3;
        const way = calm ? 0.6 : 1 - (1 - t) ** 2.4;
        const far = reach * (0.42 + 0.58 * way) * (0.8 + (i % 4) * 0.07);
        star(
          path,
          side / 2 + Math.cos(angle) * far,
          side / 2 + Math.sin(angle) * far,
          (9 + (i % 3) * 3) * (1 - t) ** 0.7,
        );
      }
    return path.build();
  });
  const edge = useDerivedValue(() => skin * (1 + (calm ? 0 : run.value * 0.35)));
  const fades = useDerivedValue(() => (run.value > 0 ? Math.max(0, 1 - run.value * 2.2) : 0));
  return (
    <View
      style={{ position: 'absolute', left: at.x - side / 2, top: at.y - side / 2 }}
      pointerEvents="none"
      aria-hidden
    >
      <Canvas style={{ width: side, height: side }}>
        {skin ? (
          <Circle cx={side / 2} cy={side / 2} r={edge} style="stroke" strokeWidth={5} color="#ffffff" opacity={fades} />
        ) : null}
        <Path path={stars} color="#a85a12" style="stroke" strokeWidth={2.6} strokeJoin="round" opacity={0.6} />
        <Path path={stars} color={colour} />
      </Canvas>
    </View>
  );
}
