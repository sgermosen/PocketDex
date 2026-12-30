import type { RealmTheme } from '@game/core';
import { Image } from 'expo-image';
import type { ComponentRef, RefObject } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, useExclusiveGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, ZoomIn } from 'react-native-reanimated';
import { services } from '../../services/index.ts';
import {
  alpha,
  colours,
  Drawn,
  feel,
  glide,
  IconButton,
  SHADOW,
  SPACE,
  TOUCH,
  useText,
  useTheme,
} from '../../ui/index.ts';
import type { FrameId } from './frames.ts';
import { frameMarks } from './frames.ts';
import { Marks } from './Marks.tsx';
import type { Layer, Spot } from './painted.ts';
import { HORIZON } from './painted.ts';
import type { Box, Sticker } from './picture.ts';
import { cornerOf, SIZES, stickerDrawing, windowOf } from './picture.ts';

/** The painted picture, for phones without the 3D one. */
export interface Hill {
  theme: RealmTheme;
  layers: readonly Layer[];
  /** Friends that can be touched, with their names. */
  friends: ReadonlyArray<Spot & { name: string }>;
}
export interface WindowProps {
  /** What the camera measures: exactly the picture. */
  glass: RefObject<ComponentRef<typeof View> | null>;
  /** Tells the shape of the picture as soon as it is known. */
  onShape: (tall: number) => void;
  hill: ((tall: number) => Hill) | null;
  frame: FrameId;
  accent: string;
  stickers: readonly Sticker[];
  chosen: string | null;
  onChoose: (id: string | null) => void;
  /** by = shares of the width. */
  onMove: (id: string, by: { x: number; y: number }) => void;
  onResize: (id: string) => void;
  onPeel: (id: string) => void;
  onFriend: (key: string) => void;
}

/** The part of the free middle that will be the picture. What lies outside is paler. Fingers go through to the stage, except on a sticker. */
export function Window({ glass, onShape, hill, frame, accent, stickers, ...hands }: WindowProps) {
  const [free, setFree] = useState<{ width: number; height: number } | null>(null);
  const box = useMemo(() => (free ? windowOf(free) : null), [free]);
  const tall = box?.width ? box.height / box.width : 1;
  useEffect(() => {
    if (box?.width) onShape(box.height / box.width);
  }, [box, onShape]);
  const marks = useMemo(() => frameMarks(frame, tall, accent), [frame, tall, accent]);
  const painted = useMemo(() => hill?.(tall) ?? null, [hill, tall]);
  const picked = stickers.find((one) => one.id === hands.chosen);

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="box-none"
      onLayout={({ nativeEvent: { layout } }) => setFree({ width: layout.width, height: layout.height })}
    >
      {free && box?.width ? (
        <>
          <Veil free={free} box={box} />
          <View
            ref={glass}
            collapsable={false}
            style={[styles.glass, { left: box.x, top: box.y, width: box.width, height: box.height }]}
            pointerEvents="box-none"
            testID="photo-window"
          >
            {painted ? (
              <Painted hill={painted} width={box.width} tall={tall} onFriend={picked ? null : hands.onFriend} />
            ) : null}
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <Marks marks={marks} width={box.width} tall={tall} />
            </View>
          </View>
          <View style={[styles.edge, around(box, EDGE)]} pointerEvents="none" />
          {picked ? (
            // the first touch beside a sticker lets go of it. Screen readers do that at the sticker itself
            <Pressable
              aria-hidden
              focusable={false}
              style={StyleSheet.absoluteFill}
              onPress={() => hands.onChoose(null)}
            />
          ) : null}
          <View
            style={[styles.stickers, { left: box.x, top: box.y, width: box.width, height: box.height }]}
            pointerEvents="box-none"
          >
            {stickers.map((sticker) => (
              <Glued
                key={sticker.id}
                sticker={sticker}
                width={box.width}
                tall={tall}
                chosen={sticker.id === hands.chosen}
                onChoose={hands.onChoose}
                onMove={hands.onMove}
              />
            ))}
          </View>
          {picked ? (
            <Tools
              sticker={picked}
              box={box}
              free={free}
              onResize={() => hands.onResize(picked.id)}
              onPeel={() => hands.onPeel(picked.id)}
            />
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const EDGE = 5;
const around = ({ x, y, width, height }: Box, by: number) => ({
  left: x - by,
  top: y - by,
  width: width + 2 * by,
  height: height + 2 * by,
});

/** Four pale sheets around the picture, far beyond the edges of the screen. */
function Veil({ free, box }: { free: { width: number; height: number }; box: Box }) {
  const bottom = box.y + box.height;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[styles.veil, { top: -FAR, height: FAR + box.y }]} />
      <View style={[styles.veil, { top: bottom, height: free.height - bottom + FAR }]} />
      <View style={[styles.veil, { top: box.y, height: box.height, right: free.width - box.x }]} />
      <View style={[styles.veil, { top: box.y, height: box.height, left: box.x + box.width }]} />
    </View>
  );
}
const FAR = 1_200;

function Painted({
  hill,
  width,
  tall,
  onFriend,
}: {
  hill: Hill;
  width: number;
  tall: number;
  /** null = nobody can be touched right now. */
  onFriend: ((key: string) => void) | null;
}) {
  const t = useText();
  const [top, low] = hill.theme.sky;
  return (
    <View style={[StyleSheet.absoluteFill, styles.painted]}>
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundImage: `linear-gradient(to bottom, ${top} 0%, ${low} ${HORIZON * 100}%)` },
        ]}
      />
      {hill.layers.map((layer, i) =>
        layer.kind === 'marks' ? (
          <View key={i} style={StyleSheet.absoluteFill}>
            <Marks marks={layer.marks} width={width} tall={tall} />
          </View>
        ) : (
          <Standee key={layer.key} layer={layer} width={width} />
        ),
      )}
      {(onFriend ? hill.friends : []).map(({ key, name, ...spot }) => (
        <Pressable
          key={key}
          accessibilityRole="button"
          accessibilityLabel={t('photo.poseOf', { name })}
          onPress={() => {
            feel.tap();
            onFriend?.(key);
          }}
          style={square({ ...spot, size: Math.max(spot.size * 0.72, LEAST_TOUCH / width) }, width)}
        />
      ))}
    </View>
  );
}

/** A friend on the painted hill. It does not jump from one pose to the next, it tips over like a cardboard figure. */
function Standee({ layer, width }: { layer: Extract<Layer, { kind: 'image' }>; width: number }) {
  const { calm } = useTheme();
  const { x, y, size, turn } = layer;
  const [across, down, big, lean] = [useSharedValue(x), useSharedValue(y), useSharedValue(size), useSharedValue(turn)];
  useEffect(() => {
    across.value = glide(x, calm, 'pop');
    down.value = glide(y, calm, 'pop');
    big.value = glide(size, calm, 'pop');
    lean.value = glide(turn, calm, 'pop');
  }, [x, y, size, turn, calm, across, down, big, lean]);
  const place = useAnimatedStyle(() => ({
    left: (across.value - big.value / 2) * width,
    top: (down.value - big.value / 2) * width,
    width: big.value * width,
    height: big.value * width,
    transform: [{ rotate: `${lean.value}deg` }],
  }));
  return (
    <Animated.View style={[styles.sheet, place]}>
      <Image source={layer.source} contentFit="contain" aria-hidden style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}
const square = ({ x, y, size }: { x: number; y: number; size: number }, width: number) => ({
  position: 'absolute' as const,
  left: (x - size / 2) * width,
  top: (y - size / 2) * width,
  width: size * width,
  height: size * width,
});

interface GluedProps {
  sticker: Sticker;
  width: number;
  tall: number;
  chosen: boolean;
  onChoose: (id: string | null) => void;
  onMove: WindowProps['onMove'];
}
/** One sticker: a finger drags it, a touch chooses it. */
function Glued({ sticker, width, tall, chosen, onChoose, onMove }: GluedProps) {
  const t = useText();
  const { calm } = useTheme();
  const { id, icon, turn } = sticker;
  const size = sticker.size * width;
  const touch = Math.max(LEAST_TOUCH, size);
  const x = useSharedValue(sticker.x * width);
  const y = useSharedValue(sticker.y * width);
  const from = useSharedValue({ x: 0, y: 0 });
  const held = useSharedValue(0);
  useEffect(() => {
    x.value = sticker.x * width;
    y.value = sticker.y * width;
  }, [sticker.x, sticker.y, width, x, y]);

  const half = size / 2;
  const keep = (value: number, end: number): number => Math.min(Math.max(value, half), end - half);
  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 5,
    onActivate: () => {
      from.value = { x: x.value, y: y.value };
      held.value = glide(1, calm, 'pop');
      onChoose(id);
      services.haptics.play('tick');
    },
    onUpdate: (event) => {
      x.value = keep(from.value.x + event.translationX, width);
      y.value = keep(from.value.y + event.translationY, width * tall);
    },
    onDeactivate: () => {
      const by = { x: (x.value - from.value.x) / width, y: (y.value - from.value.y) / width };
      services.audio.play('sticker-press');
      onMove(id, by);
    },
    onFinalize: () => {
      held.value = glide(0, calm, 'pop');
    },
  });
  const choose = (): void => {
    feel.tap();
    onChoose(chosen ? null : id);
  };
  const tap = useTapGesture({ runOnJS: true, maxDuration: 600, maxDistance: 8, onActivate: choose });
  const both = useExclusiveGestures(pan, tap);
  const place = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value - touch / 2 },
      { translateY: y.value - touch / 2 },
      { scale: 1 + held.value * 0.12 },
      { rotate: `${turn}deg` },
    ],
  }));
  return (
    <GestureDetector gesture={both}>
      <Animated.View
        style={[styles.sticker, { width: touch, height: touch }, place]}
        accessible
        accessibilityRole="button"
        accessibilityLabel={t('photo.stickerAt', {
          name: t(`photo.sticker.${icon}`),
          place: t(`photo.place.${cornerOf(sticker, tall)}`),
        })}
        aria-selected={chosen}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={choose}
        testID={`sticker-${id}`}
      >
        {chosen ? <View style={[styles.chosen, { borderRadius: touch }]} /> : null}
        <Animated.View {...(calm ? {} : { entering: ZoomIn.springify().damping(12).stiffness(300) })}>
          <Drawn drawing={stickerDrawing(icon)} size={size} />
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}
const LEAST_TOUCH = TOUCH;

interface ToolsProps {
  sticker: Sticker;
  box: Box;
  free: { width: number; height: number };
  onResize: () => void;
  onPeel: () => void;
}
/** Two round buttons at the chosen sticker: below it, or above when there is no room. On small phones beside the picture, there they would cover it. */
function Tools({ sticker, box, free, onResize, onPeel }: ToolsProps) {
  const t = useText();
  const { leftHanded } = useTheme();
  const [wide, high] = [TOUCH * 2 + SPACE.small, TOUCH + 5];
  const middle = { x: box.x + sticker.x * box.width, y: box.y + sticker.y * box.width };
  const away = Math.max(LEAST_TOUCH, sticker.size * box.width) / 2 + SPACE.small;
  const below = middle.y + away;
  const beside = box.x >= TOUCH + EDGE + SPACE.tiny;
  const edge = (box.x - EDGE - TOUCH) / 2;
  const at = beside
    ? {
        flexDirection: 'column' as const,
        top: Math.max(0, free.height - 2 * high - SPACE.small) / 2,
        ...(leftHanded ? { left: edge } : { right: edge }),
      }
    : {
        top: below + high <= free.height ? below : middle.y - away - high,
        left: Math.min(Math.max(middle.x - wide / 2, box.x), box.x + box.width - wide),
      };
  const grows = sticker.size < SIZES[SIZES.length - 1]!;
  return (
    <View style={[styles.tools, at]} pointerEvents="box-none">
      <IconButton
        icon={grows ? 'sign-plus' : 'sign-minus'}
        label={t(grows ? 'photo.bigger' : 'photo.smallAgain')}
        onPress={onResize}
        testID="sticker-size"
      />
      <IconButton icon="sign-trash" label={t('photo.takeOff')} onPress={onPeel} testID="sticker-off" />
    </View>
  );
}

const styles = StyleSheet.create({
  veil: { position: 'absolute', left: -FAR, right: -FAR, backgroundColor: alpha(colours.paperLight, 0.5) },
  glass: { position: 'absolute' },
  painted: { overflow: 'hidden' },
  edge: {
    position: 'absolute',
    borderWidth: EDGE,
    borderRadius: EDGE + 3,
    borderColor: colours.paperLight,
    boxShadow: SHADOW.float,
  },
  sheet: { position: 'absolute' },
  stickers: { position: 'absolute' },
  sticker: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
  chosen: {
    ...StyleSheet.absoluteFill,
    margin: -7,
    borderWidth: 3,
    borderStyle: 'dashed',
    borderColor: colours.paperLight,
    backgroundColor: 'rgba(43,37,64,0.22)',
  },
  tools: { position: 'absolute', flexDirection: 'row', gap: SPACE.small },
});
