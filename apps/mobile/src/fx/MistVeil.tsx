import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';
import { useDerivedValue, useFrameCallback, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { toRgb } from '../ui/theme/colour-math.ts';
import { useTheme } from '../ui/theme/theme.tsx';

/** Places that a finger keeps open at the same time. */
const HOLES = 14;
/** Fog is soft: a third of the pixels looks the same and leaves the time for the 3D picture. */
const COARSE = 3;
/** Seconds until the Mist has closed again. */
const CLOSES = 2.6;

const effect = Skia.RuntimeEffect.Make(`
uniform float2 size;
uniform float time;
uniform float amount;
uniform float reach;
uniform float3 bright;
uniform float3 deep;
uniform float3 holes[${HOLES}];

float hash(float2 p) {
  float3 q = fract(float3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + float2(1.0, 0.0)), f.x), mix(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), f.x), f.y);
}
// every layer is turned a little, otherwise the grid of the noise shows
float2 turned(float2 p) { return float2(0.8 * p.x + 0.6 * p.y, -0.6 * p.x + 0.8 * p.y); }
float billow(float2 p) {
  float v = noise(p) * 0.5;
  p = turned(p) * 2.03 + 11.3;
  v += noise(p) * 0.27;
  p = turned(p) * 2.01 + 4.7;
  v += noise(p) * 0.15;
  p = turned(p) * 2.02 + 7.9;
  return v + noise(p) * 0.08;
}
half4 main(float2 p) {
  float2 uv = p / size.x;
  float t = time * 0.07;
  // two banks of fog that slide over each other
  float2 bend = float2(billow(uv * 1.7 + float2(t, 3.1)), billow(uv * 1.7 + float2(8.3, -t))) - 0.5;
  float fog = billow(uv * 2.3 + bend * 1.9 + float2(t * 1.5, -t * 0.4));
  // light from the upper left: the same fog, seen a small step further
  float lit = clamp(0.5 + (fog - billow(uv * 2.3 + bend * 1.9 + float2(t * 1.5 + 0.09, -t * 0.4 + 0.12))) * 2.6, 0.0, 1.0);

  float open = 0.0;
  for (int i = 0; i < ${HOLES}; i++) {
    float3 hole = holes[i];
    if (hole.z > 0.0) {
      float d = distance(p, hole.xy) / (reach * (0.55 + 0.45 * hole.z));
      open = max(open, hole.z * (1.0 - smoothstep(0.35, 1.0, d + (fog - 0.5) * 0.45)));
    }
  }
  // little Mist lies low, much Mist fills the whole picture
  float floorline = smoothstep(-0.15, 0.95, p.y / size.y + (fog - 0.5) * 0.35);
  float body = mix(floorline * 0.75, 1.0, smoothstep(0.25, 1.0, amount));
  float thick = smoothstep(1.02 - amount * 0.98, 1.3 - amount * 0.75, fog + body * 0.62 * amount + amount * 0.12);
  float a = clamp(thick * (0.45 + 0.5 * amount), 0.0, 0.96) * (1.0 - open);
  // the edge of an opening glows a little, as if there was light behind it
  float rim = open * (1.0 - open) * 4.0;
  float3 colour = mix(deep, bright, clamp(lit * 0.75 + (fog - 0.35) * 0.7 + rim * 0.5, 0.0, 1.0));
  a = clamp(a + rim * 0.1 * amount, 0.0, 0.97);
  return half4(half3(colour * a), half(a));
}
`);

export interface MistVeilProps {
  /** 0 = clear, 1 = nothing to see behind it. A number is animated, a shared value is followed. */
  amount: number | SharedValue<number>;
  /** The finger can wipe it away. It closes again by itself. */
  wipe?: boolean;
  /** Width of the wiped path in points. */
  reach?: number;
  /** Called about four times a second while wiping, with the finger's place. */
  onWipe?: (at: { x: number; y: number }) => void;
  /** Silver-blue by default. Never purple, never black. */
  tint?: readonly [bright: string, deep: string];
  style?: StyleProp<ViewStyle>;
}

const SILVER = ['#f2f7fd', '#b3c8e2'] as const;
const colourOf = (hex: string): [number, number, number] => toRgb(hex).map((v) => v / 255) as [number, number, number];

/** Animated fog over the 3D picture. */
export function MistVeil({ amount, wipe = false, reach = 92, onWipe, tint = SILVER, style }: MistVeilProps) {
  const { calm } = useTheme();
  const [box, setBox] = useState({ width: 0, height: 0 });
  const size = useMemo(() => ({ width: Math.ceil(box.width / COARSE), height: Math.ceil(box.height / COARSE) }), [box]);
  const own = useSharedValue(typeof amount === 'number' ? amount : 0);
  useEffect(() => {
    if (typeof amount === 'number') own.value = withTiming(amount, { duration: 700 });
  }, [amount, own]);
  const level = typeof amount === 'number' ? own : amount;

  const time = useSharedValue(0);
  /** x, y and openness of every hole, one after the other. */
  const holes = useSharedValue<number[]>(new Array(HOLES * 3).fill(0));
  const next = useSharedValue(0);
  const last = useSharedValue({ x: -999, y: -999, told: 0 });

  useFrameCallback(({ timeSincePreviousFrame }) => {
    'worklet';
    if (level.value <= 0.001) return;
    const seconds = Math.min(0.05, (timeSincePreviousFrame ?? 16) / 1000);
    time.value += seconds * (calm ? 0.35 : 1);
    const now = holes.value;
    if (!now.some((v, i) => i % 3 === 2 && v > 0)) return;
    holes.value = now.map((v, i) => (i % 3 === 2 ? Math.max(0, v - seconds / CLOSES) : v));
  });

  const [bright, deep] = tint;
  const colours = useMemo(() => ({ bright: colourOf(bright), deep: colourOf(deep) }), [bright, deep]);
  const uniforms = useDerivedValue(() => ({
    size: [Math.max(1, size.width), Math.max(1, size.height)],
    time: time.value,
    amount: Math.min(1, Math.max(0, level.value)),
    reach: reach / COARSE,
    bright: colours.bright,
    deep: colours.deep,
    holes: holes.value,
  }));

  const openAt = (x: number, y: number, clock: number): void => {
    'worklet';
    const far = Math.hypot(x - last.value.x, y - last.value.y);
    // a new hole every half width, so that a stroke is one path and not a row of dots
    if (far < reach * 0.32) return;
    const slot = next.value * 3;
    next.value = (next.value + 1) % HOLES;
    holes.value = holes.value.map((v, i) =>
      i === slot ? x / COARSE : i === slot + 1 ? y / COARSE : i === slot + 2 ? 1 : v,
    );
    const tell = onWipe !== undefined && clock - last.value.told > 0.25;
    last.value = { x, y, told: tell ? clock : last.value.told };
    if (tell) scheduleOnRN(onWipe, { x, y });
  };
  const pan = usePanGesture({
    enabled: wipe,
    minDistance: 0,
    onBegin: (event) => {
      'worklet';
      last.value = { x: -999, y: -999, told: last.value.told };
      openAt(event.x, event.y, time.value);
    },
    onUpdate: (event) => {
      'worklet';
      openAt(event.x, event.y, time.value);
    },
  });

  const veil = (
    <View
      style={[StyleSheet.absoluteFill, styles.box, style]}
      pointerEvents={wipe ? 'auto' : 'none'}
      aria-hidden
      onLayout={({ nativeEvent: { layout } }) => setBox({ width: layout.width, height: layout.height })}
    >
      {effect && size.width > 0 ? (
        <View
          style={{
            width: size.width,
            height: size.height,
            transform: [{ scale: COARSE }],
            transformOrigin: 'top left',
          }}
          pointerEvents="none"
        >
          <Canvas style={styles.canvas}>
            <Fill>
              <Shader source={effect} uniforms={uniforms} />
            </Fill>
          </Canvas>
        </View>
      ) : null}
    </View>
  );
  return wipe ? <GestureDetector gesture={pan}>{veil}</GestureDetector> : veil;
}

const styles = StyleSheet.create({ box: { overflow: 'hidden' }, canvas: { flex: 1 } });
