/** The map in its window, with the glass over the middle. */
import type { LatLng } from '@game/core';
import { project } from '@game/core';
import { Canvas, Circle, DashPathEffect, Group, Image } from '@shopify/react-native-skia';
import { memo, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { useStore } from 'zustand';
import type { IconName } from '../../ui/index.ts';
import { colours, IconButton, TOUCH, useSize, useText, useTheme } from '../../ui/index.ts';
import type { GlassProps } from './Glass.tsx';
import { Glass } from './Glass.tsx';
import { GROUND } from './painter.ts';
import type { Direction } from './placing.ts';
import { scaleFor, squaresFor } from './placing.ts';
import type { Squares } from './squares.ts';
import { useMoving } from './use-moving.ts';
import { useStreets } from './use-streets.ts';

export interface MapViewProps extends Pick<GlassProps, 'own' | 'searching' | 'stands' | 'meadow'> {
  /** Where the map opens. Everything lies on the flat ground around this place, so another one is another map: give it a key. */
  ground: LatLng;
  radiusM: number;
  squares: Squares;
  /** It is just being put down. */
  busy: boolean;
  /** Words lie on the lower edge. The arrow down there would be hidden, and whoever touches the words would send the map away. */
  noted: boolean;
  /** Where the globe stood until now. A thin line, so that everybody sees how far it goes. */
  old: { center: LatLng; radiusM: number } | null;
  /** A finger has touched the map. */
  onHeld(): void;
  /** The map has come to rest with this place in the middle. */
  onRest(center: LatLng): void;
  /** Two fingers have made the globe larger or smaller. */
  onRadius(radiusM: number): void;
}

const ARROWS = [
  ['north', 'sign-up'],
  ['west', 'sign-left'],
  ['east', 'sign-right'],
  ['south', 'sign-down'],
] as const satisfies ReadonlyArray<readonly [Direction, IconName]>;
/** They stand beside the glass and not on it, so they are only as wide as the thumb of a grown-up. */
const ARROW = 48;
const EDGE = 4;

export const MapView = memo(function MapView(props: MapViewProps) {
  const { ground, radiusM, squares, busy, noted, old, own, searching, stands, meadow } = props;
  const { onHeld, onRest, onRadius } = props;
  const t = useText();
  const { bigButtons } = useTheme();
  const [size, frame] = useSize();
  const [center, setCenter] = useState(ground);
  const streets = useStreets(ground, squares);
  const { laid, letters, paint } = streets;
  const still = busy || stands !== 'no';
  const { x, y, scale, held, gesture, go } = useMoving({
    ground,
    radiusM,
    size,
    still,
    streets,
    onHeld,
    onRadius,
    onRest: (to) => {
      setCenter(to);
      onRest(to);
    },
  });

  useEffect(() => {
    if (size.width > 0) squares.want(squaresFor(center, radiusM, size));
  }, [squares, center, radiusM, size]);
  useEffect(() => () => squares.stop(), [squares]);
  const here = useStore(squares.store, (state) => state.here);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only streets that have just come and letters of another size call for this, movements paint by themselves
  useEffect(() => {
    const scaled = scaleFor(radiusM, Math.min(size.width, size.height));
    if (scaled > 0 && here.length) void paint({ middle: { x: x.value, y: y.value }, scale: scaled, ...size });
  }, [here, letters]);

  const seen = useSharedValue(0);
  const painted = laid !== null;
  useEffect(() => {
    seen.value = withTiming(painted ? 1 : 0, { duration: painted ? 380 : 0 });
  }, [painted, seen]);
  const { width, height } = size;
  const window = useDerivedValue(() => [
    { translateX: width / 2 },
    { translateY: height / 2 },
    { scale: scale.value },
    { translateX: -x.value },
    { translateY: y.value },
  ]);
  const thread = useDerivedValue(() => 2.5 / Math.max(0.001, scale.value));
  const dashes = useDerivedValue(() => [8 / Math.max(0.001, scale.value), 7 / Math.max(0.001, scale.value)]);
  const before = useMemo(() => old && { ...project(ground, old.center), r: old.radiusM }, [ground, old]);

  const arrow = bigButtons || Math.min(width, height) >= 480 ? TOUCH : ARROW;
  const spots: Record<Direction, object> = {
    north: { top: EDGE, left: (width - arrow) / 2 },
    west: { left: EDGE, top: (height - arrow) / 2 },
    east: { right: EDGE, top: (height - arrow) / 2 },
    south: { bottom: EDGE, left: (width - arrow) / 2 },
  };
  return (
    <View {...frame} style={styles.window} testID="place-map">
      <GestureDetector gesture={gesture} touchAction="none">
        <View
          style={StyleSheet.absoluteFill}
          accessible
          accessibilityRole="image"
          accessibilityLabel={own ? `${t('placeGlobe.map.picture')}. ${own.label}` : t('placeGlobe.map.picture')}
        >
          <Canvas style={StyleSheet.absoluteFill}>
            <Group transform={window}>
              {laid ? (
                <Image
                  image={laid.image}
                  x={laid.middle.x - laid.width / laid.scale / 2}
                  y={-laid.middle.y - laid.height / laid.scale / 2}
                  width={laid.width / laid.scale}
                  height={laid.height / laid.scale}
                  fit="fill"
                  opacity={seen}
                />
              ) : null}
              {before ? (
                <Circle
                  cx={before.x}
                  cy={-before.y}
                  r={before.r}
                  color={colours.navy}
                  opacity={0.6}
                  style="stroke"
                  strokeWidth={thread}
                >
                  <DashPathEffect intervals={dashes} />
                </Circle>
              ) : null}
            </Group>
          </Canvas>
          <Glass
            width={width}
            height={height}
            own={own}
            held={held}
            searching={searching}
            stands={stands}
            meadow={meadow}
          />
        </View>
      </GestureDetector>
      {still || width <= 0
        ? null
        : ARROWS.map(([direction, icon]) =>
            noted && direction === 'south' ? null : (
              <IconButton
                key={direction}
                icon={icon}
                label={t(`placeGlobe.map.${direction}`)}
                size={arrow}
                onPress={() => go(direction)}
                style={[styles.arrow, spots[direction]]}
                testID={`place-${direction}`}
              />
            ),
          )}
    </View>
  );
});

const styles = StyleSheet.create({
  window: { flex: 1, overflow: 'hidden', backgroundColor: GROUND },
  arrow: { position: 'absolute' },
});
