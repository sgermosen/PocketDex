import type { SkColor, SkHostRect, SkRSXform } from '@shopify/react-native-skia';
import { Atlas, Canvas, FilterMode, MipmapMode, notifyChange, Skia } from '@shopify/react-native-skia';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useTheme } from '../ui/theme/theme.tsx';
import type { Particle, Recipe, Stage } from './recipes.ts';
import { CELL, cellOf, spriteSheet } from './sprites.ts';

export interface ParticlesProps {
  recipe: Recipe;
  /** Taken in turn. */
  tints: readonly string[];
  /** Start point in the box of this view. Default: the middle. */
  at?: { x: number; y: number } | undefined;
  /** Fewer particles, for a small place. */
  share?: number;
  /** The last particle is gone. */
  onDone?: (() => void) | undefined;
  style?: StyleProp<ViewStyle>;
}

/** The pictures on the sheet are larger than on the screen; without this their edges would be ragged. */
const SMOOTH = { filter: FilterMode.Linear, mipmap: MipmapMode.Linear } as const;

/** One canvas, one draw call: the UI thread moves all particles of an effect at once. Never takes a touch. */
export function Particles(props: ParticlesProps) {
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  return (
    <View
      style={[StyleSheet.absoluteFill, props.style]}
      pointerEvents="none"
      aria-hidden
      onLayout={({ nativeEvent: { layout } }) =>
        setBox((old) =>
          old && old.width === layout.width && old.height === layout.height
            ? old
            : { width: layout.width, height: layout.height },
        )
      }
    >
      {box && box.width > 0 && box.height > 0 ? <Field {...props} width={box.width} height={box.height} /> : null}
    </View>
  );
}

function Field({
  recipe,
  tints,
  at,
  share = 1,
  onDone,
  width,
  height,
}: ParticlesProps & { width: number; height: number }) {
  const { calm } = useTheme();
  const count = Math.max(1, Math.round(recipe.count * share * (calm ? 0.35 : 1)));
  const { move, seconds } = recipe;
  const stage = useMemo(
    (): Stage => ({ width, height, x: at?.x ?? width / 2, y: at?.y ?? height / 2 }),
    [width, height, at?.x, at?.y],
  );
  const transforms = useSharedValue<SkRSXform[]>(
    useMemo(() => Array.from({ length: count }, () => Skia.RSXform(0, 0, 0, 0)), [count]),
  );
  const cells = useSharedValue<SkHostRect[]>(
    useMemo(() => Array.from({ length: count }, () => Skia.XYWHRect(0, 0, CELL, CELL)), [count]),
  );
  const colours = useSharedValue<SkColor[]>(
    useMemo(
      () => Array.from({ length: count }, (_, i) => Skia.Color(tints[i % tints.length] ?? '#ffffff')),
      [count, tints],
    ),
  );

  const finished = useRef(onDone);
  finished.current = onDone;
  const over = useSharedValue(false);
  const [gone, setGone] = useState(false);
  const finish = (): void => setGone(true);
  useEffect(() => {
    if (gone) finished.current?.();
  }, [gone]);

  // not `timeSinceFirstFrame`: it starts again whenever this component renders, and the whole effect with it
  const began = useSharedValue(0);
  useFrameCallback(({ timestamp }) => {
    'worklet';
    if (over.value) return;
    began.value ||= timestamp;
    const t = (timestamp - began.value) / 1000;
    if (seconds > 0 && t > seconds) {
      over.value = true;
      scheduleOnRN(finish);
      return;
    }
    const particle: Particle = { x: 0, y: 0, size: 0, turn: 0, alpha: 1, sprite: 0 };
    const half = CELL / 2;
    for (let i = 0; i < transforms.value.length; i++) {
      particle.size = 0;
      particle.alpha = 1;
      move(i, t, stage, particle);
      const scale = particle.size / CELL;
      const cos = Math.cos(particle.turn) * scale;
      const sin = Math.sin(particle.turn) * scale;
      // turns around the middle of the picture
      transforms.value[i]!.set(cos, sin, particle.x - (cos - sin) * half, particle.y - (sin + cos) * half);
      colours.value[i]![3] = particle.size > 0 ? particle.alpha : 0;
      const cell = cellOf(particle.sprite);
      cells.value[i]!.setXYWH(cell.x, cell.y, CELL, CELL);
    }
    notifyChange(transforms);
    notifyChange(colours);
    notifyChange(cells);
  });

  const sheet = spriteSheet();
  if (gone || !sheet) return null;
  return (
    <Canvas style={{ width, height }}>
      <Atlas
        image={sheet}
        sprites={cells}
        transforms={transforms}
        colors={colours}
        colorBlendMode="modulate"
        sampling={SMOOTH}
      />
    </Canvas>
  );
}
