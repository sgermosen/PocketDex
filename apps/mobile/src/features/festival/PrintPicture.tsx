import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { DURATION, Heard, useTheme } from '../../ui/index.ts';
import { Inked } from './Inked.tsx';
import { LOOP_MS, stateOf } from './life.ts';
import { SHEET } from './prints/press.ts';
import type { Layer, Print } from './prints/print.ts';

export interface PrintPictureProps {
  print: Print;
  width: number;
  /** What it says when somebody touches it. */
  says: string;
}

/** The picture of a poster. It lives a little by itself, and a touch makes it glad. */
export const PrintPicture = memo(function PrintPicture({ print, width, says }: PrintPictureProps) {
  const { calm } = useTheme();
  const height = (width * SHEET.height) / SHEET.width;
  const time = useSharedValue(0);
  const joy = useSharedValue(0);
  useEffect(() => {
    if (calm) return;
    time.value = withRepeat(withTiming(1, { duration: LOOP_MS, easing: Easing.linear }), -1);
    return () => {
      cancelAnimation(time);
      time.value = 0;
    };
  }, [calm, time]);
  const jump = useAnimatedStyle(() => ({ transform: [{ scale: 1 + joy.value * 0.025 }] }));
  const cheer = (): void => {
    if (calm) return;
    joy.value = withSequence(
      withTiming(1, { duration: DURATION.quick }),
      withDelay(700, withTiming(0, { duration: DURATION.scene })),
    );
  };
  const box = { width, height };
  return (
    // for a screen reader it is not there: the name stands above it, its sentence below, and the story tells what it shows
    <View testID="print" aria-hidden>
      <Heard text={says} onHear={cheer}>
        <Animated.View style={[box, jump]}>
          {print.layers.map((layer, i) => (
            <Sheet key={i} layer={layer} lives={!calm} time={time} joy={joy} {...box} />
          ))}
        </Animated.View>
      </Heard>
    </View>
  );
});

interface SheetProps {
  layer: Layer;
  time: SharedValue<number>;
  joy: SharedValue<number>;
  width: number;
  height: number;
}
function Sheet({ lives, ...props }: SheetProps & { lives: boolean }) {
  const { layer, width, height } = props;
  const still = <Marks layer={layer} width={width} />;
  if (!layer.life) return <View style={styles.layer}>{still}</View>;
  // what passes is followed by the next one, half a way behind it
  const copies = layer.life === 'pass' ? [0, 0.5] : [0];
  const moving = lives ? copies.map((later) => <Living key={later} later={later} {...props} />) : still;
  return layer.life === 'stream' ? (
    <Cut width={width} height={height}>
      {moving}
    </Cut>
  ) : (
    <View style={styles.layer}>{moving}</View>
  );
}

/** What goes on and on, as rain does, ends where the ink of the picture ends. */
function Cut({ width, height, children }: { width: number; height: number; children: React.ReactNode }) {
  const paper = (width * PAPER_EDGE) / SHEET.width;
  const inside = { left: paper, top: paper, width: width - 2 * paper, height: height - 2 * paper };
  return (
    <View style={[styles.layer, styles.cut, inside]}>
      <View style={[styles.layer, { left: -paper, top: -paper, width, height }]}>{children}</View>
    </View>
  );
}
/** So wide is the free paper around every picture. */
const PAPER_EDGE = 5;

function Living({ layer, later, time, joy, width, height }: SheetProps & { later: number }) {
  const { life = 'sway', about = [SHEET.width / 2, SHEET.height / 2], by = [0, 0], after = 0 } = layer;
  const size = width / SHEET.width;
  const moves = useAnimatedStyle(() => {
    const now = stateOf(life, time.value, after + later, joy.value);
    return {
      opacity: now.alpha,
      transform: [
        { translateX: by[0] * now.way * size },
        { translateY: (by[1] * now.way + now.up) * size },
        { rotate: `${now.turn}deg` },
        { scaleX: now.wide },
        { scaleY: now.high },
      ],
    };
  });
  const [x, y] = [(about[0] / SHEET.width) * 100, (about[1] / SHEET.height) * 100];
  return (
    <Animated.View style={[styles.layer, { width, height, transformOrigin: `${x}% ${y}%` }, moves]}>
      <Marks layer={layer} width={width} />
    </Animated.View>
  );
}

/** What streams comes in from outside. So much more of it is drawn, above or beside the picture. */
function Marks({ layer: { marks, life, by = [0, 0] }, width }: { layer: Layer; width: number }) {
  const size = width / SHEET.width;
  const [x, y] = life === 'stream' ? by : [0, 0];
  const view = [Math.min(0, -x), Math.min(0, -y), SHEET.width + Math.abs(x), SHEET.height + Math.abs(y)] as const;
  return (
    <View style={[styles.layer, { left: view[0] * size, top: view[1] * size }]}>
      <Inked drawing={marks} view={view} width={view[2] * size} height={view[3] * size} />
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0 },
  cut: { overflow: 'hidden' },
});
