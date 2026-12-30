import type { SkPath, SkPathBuilder } from '@shopify/react-native-skia';
import { Canvas, Group, Path, Skia } from '@shopify/react-native-skia';
import { useEffect, useMemo, useRef } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { Easing, useDerivedValue, useFrameCallback, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { highlight, mix, shadow } from '../ui/theme/colour-math.ts';
import { useTheme } from '../ui/theme/theme.tsx';
import type { RibbonPoint, RibbonRun } from './ribbon.ts';
import { band, evenly, partOf, smooth } from './ribbon.ts';
import type { RibbonLook } from './ribbon-look.ts';
import { ember, heart, note, star } from './star.ts';

export interface RibbonStrokeProps {
  /** Points of the finger, newest last: fill it with addPoint() from a gesture. */
  points: SharedValue<RibbonPoint[]>;
  /** Satin colour, for example the main colour of the element. */
  colour?: string;
  /** How a ribbon of the wardrobe looks: ribbonLook(style). Its colour comes before `colour`. */
  look?: RibbonLook | undefined;
  width?: number;
  /** 0-1, for example to let it fade after the drawing. */
  opacity?: SharedValue<number> | number;
  /** Little lights around the ribbon. */
  sparkles?: boolean;
  style?: StyleProp<ViewStyle>;
}

const STEP = 7;
const SPARKS = 16;
const chance = (i: number): number => {
  'worklet';
  const v = Math.sin(i * 91.7) * 43758.5453;
  return v - Math.floor(v);
};

interface Drawing {
  front: SkPath;
  back: SkPath;
  /** Darker lower edge and lit upper edge of the shiny side. */
  shade: SkPath;
  shine: SkPath;
  middle: SkPath;
  sparks: SkPath;
  /** Strips of a ribbon with several colours, on both of its sides. */
  strips: SkPath[];
}
const MOST_STRIPS = 5;
const EMPTY = (): Drawing => {
  const none = Skia.PathBuilder.Make().build();
  return { front: none, back: none, shade: none, shine: none, middle: none, sparks: none, strips: [] };
};

/** A strip of a run between two shares of its width: 0 = left edge, 1 = right edge. */
function strip(path: SkPathBuilder, run: RibbonRun, from: number, to: number): void {
  'worklet';
  const { left, right } = run;
  const n = left.length;
  if (n < 2) return;
  for (let i = 0; i < n; i++) {
    const x = left[i]!.x + (right[i]!.x - left[i]!.x) * from;
    const y = left[i]!.y + (right[i]!.y - left[i]!.y) * from;
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  for (let i = n - 1; i >= 0; i--)
    path.lineTo(left[i]!.x + (right[i]!.x - left[i]!.x) * to, left[i]!.y + (right[i]!.y - left[i]!.y) * to);
  path.close();
}

/** Four soft strokes on top of each other look like a blur and cost almost nothing. */
const GLOW = [
  { width: 3, share: 0.07 },
  { width: 2.45, share: 0.09 },
  { width: 1.95, share: 0.12 },
  { width: 1.5, share: 0.16 },
] as const;

/** A glowing satin ribbon with real turns. Drawn completely on the UI thread. */
export function RibbonStroke({
  points,
  colour: plain = '#ffb02e',
  look: own,
  width = 26,
  opacity = 1,
  sparkles = true,
  style,
}: RibbonStrokeProps) {
  const { calm } = useTheme();
  const time = useSharedValue(0);
  useFrameCallback(({ timeSincePreviousFrame }) => {
    'worklet';
    if (points.value.length > 1) time.value += (timeSincePreviousFrame ?? 0) / 1000;
  });
  const glitter = sparkles && !calm;
  const colour = own?.colour ?? plain;
  const tints = own?.tints;
  const lanes = Math.min(MOST_STRIPS, tints?.length ?? 0);
  const spark = own?.spark ?? 'star';
  const many = Math.round(SPARKS * (own?.many ?? 1));
  const nothing = useMemo(EMPTY, []);

  const drawing = useDerivedValue((): Drawing => {
    const line = evenly(smooth(points.value), STEP);
    if (line.length < 2) return nothing;
    const now = time.value;
    const front = Skia.PathBuilder.Make();
    const back = Skia.PathBuilder.Make();
    const shade = Skia.PathBuilder.Make();
    const shine = Skia.PathBuilder.Make();
    const middle = Skia.PathBuilder.Make();
    const sparks = Skia.PathBuilder.Make();
    const strips = Array.from({ length: lanes }, () => Skia.PathBuilder.Make());
    for (const run of band(line, STEP, { width, turnEvery: width * 5, phase: calm ? 0 : now * 0.8 })) {
      strip(run.front ? front : back, run, 0, 1);
      for (let i = 0; i < lanes; i++) strip(strips[i]!, run, i / lanes, (i + 1) / lanes);
      if (run.front) {
        strip(shine, run, 0.1, 0.27);
        strip(shade, run, 0.8, 1);
      }
    }
    line.forEach((p, i) => {
      if (i === 0) middle.moveTo(p.x, p.y);
      else middle.lineTo(p.x, p.y);
    });
    if (glitter) {
      for (let i = 0; i < many; i++) {
        const clock = now * (0.7 + chance(i) * 0.6) + chance(i + 40);
        const beat = clock - Math.floor(clock);
        // most of them follow the finger, some stay behind
        const behind = Math.floor(chance(i + Math.floor(clock) * 17) ** 2 * 0.98 * (line.length - 1));
        const p = line[line.length - 1 - behind]!;
        const angle = chance(i + 7) * 6.283;
        const far = width * (0.5 + beat * 1.1);
        const x = p.x + Math.cos(angle) * far;
        const y = p.y + Math.sin(angle) * far;
        const r = (4 + chance(i + 3) * 5.5) * Math.sin(beat * Math.PI);
        // signs need more room than a light to be recognised
        if (spark === 'note') note(sparks, x, y, r * 1.5);
        else if (spark === 'heart') heart(sparks, x, y, r * 1.2);
        else if (spark === 'ember')
          ember(sparks, p.x + Math.cos(angle) * width * 0.75, p.y - width * beat * 2.4, r * 1.05);
        else star(sparks, x, y, r);
      }
    }
    return {
      front: front.build(),
      back: back.build(),
      shade: shade.build(),
      shine: shine.build(),
      middle: middle.build(),
      sparks: sparks.build(),
      strips: strips.map((one) => one.build()),
    };
  });
  const front = useDerivedValue(() => drawing.value.front);
  const back = useDerivedValue(() => drawing.value.back);
  const shade = useDerivedValue(() => drawing.value.shade);
  const shine = useDerivedValue(() => drawing.value.shine);
  const middle = useDerivedValue(() => drawing.value.middle);
  const sparks = useDerivedValue(() => drawing.value.sparks);
  const look = useMemo(
    () => ({
      glow: mix(colour, '#ffe9b0', 0.5),
      back: own?.back ?? shadow(colour, 0.2),
      shade: shadow(colour, 0.1),
      shine: own?.shine ?? highlight(colour, 0.62),
    }),
    [colour, own?.shine, own?.back],
  );

  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none" aria-hidden>
      <Canvas style={styles.fill}>
        <Group opacity={opacity}>
          {GLOW.map((one) => (
            <Path
              key={one.width}
              path={middle}
              style="stroke"
              strokeWidth={width * one.width}
              strokeCap="round"
              strokeJoin="round"
              color={look.glow}
              opacity={one.share}
            />
          ))}
          <Path path={back} color={look.back} />
          <Path path={front} color={colour} />
          {tints?.slice(0, MOST_STRIPS).map((tint, i) => (
            <Strip key={i} drawing={drawing} index={i} colour={tint} />
          ))}
          {tints ? null : <Path path={shade} color={look.shade} />}
          <Path path={shine} color={look.shine} opacity={tints ? 0.35 : 1} />
          {/* a sign needs an edge like a sticker, or it is lost on a sky of its own colour */}
          {spark === 'star' ? null : (
            <Path path={sparks} style="stroke" strokeWidth={3.4} strokeJoin="round" color="#fffdf2" />
          )}
          <Path path={sparks} color={own?.sparkColour ?? '#fffdf2'} />
        </Group>
      </Canvas>
    </View>
  );
}

function Strip({ drawing, index, colour }: { drawing: SharedValue<Drawing>; index: number; colour: string }) {
  const path = useDerivedValue(() => drawing.value.strips[index] ?? drawing.value.back);
  return <Path path={path} color={colour} />;
}

export interface RibbonPathProps extends Omit<RibbonStrokeProps, 'points'> {
  /** The line in points of the parent view, for example a shape from SEAL_PATHS scaled up. */
  path: readonly RibbonPoint[];
  /** Seconds for the whole way. */
  seconds?: number;
  onDone?: () => void;
}

/** A ribbon that draws a given line by itself: shows a child what to draw, or celebrates. */
export function RibbonPath({ path, seconds = 1.8, onDone, ...ribbon }: RibbonPathProps) {
  const way = useSharedValue(0);
  const line = useMemo(() => evenly(path, 4), [path]);
  const points = useDerivedValue(() => partOf(line, way.value));
  // a new function of the parent is no reason to draw again
  const after = useRef(onDone);
  after.current = onDone;
  // biome-ignore lint/correctness/useExhaustiveDependencies: another line is drawn from its beginning
  useEffect(() => {
    const done = (): void => after.current?.();
    way.value = 0;
    way.value = withTiming(1, { duration: seconds * 1000, easing: Easing.inOut(Easing.quad) }, (finished) => {
      'worklet';
      if (finished) scheduleOnRN(done);
    });
  }, [line, seconds, way]);
  return <RibbonStroke points={points as unknown as SharedValue<RibbonPoint[]>} {...ribbon} />;
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
