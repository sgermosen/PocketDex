import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { feel } from '../feel.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/names.ts';
import { useSize } from '../surfaces/use-size.ts';
import { colours } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { useTheme } from '../theme/theme.tsx';
import { SHADOW, SPACE, TOUCH } from '../theme/tokens.ts';

export interface SliderProps {
  value: number;
  /** Called while the finger moves, once for every step. */
  onChange: (value: number) => void;
  /** Called when the finger lets go. */
  onDone?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  /** What the screen reader says for a value, for example "25 minutes". */
  spoken?: (value: number) => string;
  /** Each of them is one step for a finger that does not catch the bead. */
  less?: IconName;
  more?: IconName;
  colour?: string;
  testID?: string;
}

const KNOB = 38;
const SIGN = 28;
/** Points around a sign that belong to it. */
const AROUND = 10;
/** Points until a finger has decided. Up or down belongs to the page: a slider must never change because somebody scrolls over it. */
const DECIDED = 8;

/** A big bead on a string. The two pictures say what less and more mean. */
export function Slider({
  value,
  onChange,
  onDone,
  min = 0,
  max = 1,
  step = 0.1,
  label,
  spoken = String,
  less,
  more,
  colour,
  testID,
}: SliderProps) {
  const { accent, calm } = useTheme();
  const [{ width }, string] = useSize();
  const last = useRef(value);
  const at = useSharedValue((value - min) / (max - min));
  const held = useSharedValue(0);

  useEffect(() => {
    last.current = value;
    at.value = glide((value - min) / (max - min), calm, 'press');
  }, [value, min, max, calm, at]);

  const settle = (raw: number): number => {
    const rounded = Math.round((min + raw * (max - min)) / step) * step;
    // 0.1 steps leave 0.30000000000000004 behind
    return Math.min(max, Math.max(min, Number(rounded.toFixed(4))));
  };
  const move = (x: number): void => {
    const track = width - KNOB;
    if (track <= 0) return;
    const next = settle(Math.min(1, Math.max(0, (x - KNOB / 2) / track)));
    if (next === last.current) return;
    last.current = next;
    feel.step();
    onChange(next);
  };
  const nudge = (by: number): void => {
    const next = settle((last.current - min) / (max - min) + (by * step) / (max - min));
    if (next === last.current) return;
    last.current = next;
    onChange(next);
    onDone?.(next);
  };

  const pan = usePanGesture({
    runOnJS: true,
    activeOffsetX: [-DECIDED, DECIDED],
    failOffsetY: [-DECIDED, DECIDED],
    onActivate: () => {
      held.value = glide(1, calm, 'pop');
    },
    onUpdate: (event) => move(event.x),
    onFinalize: () => {
      held.value = glide(0, calm, 'pop');
    },
    onDeactivate: () => onDone?.(last.current),
  });
  const tap = useTapGesture({
    runOnJS: true,
    maxDistance: DECIDED,
    onActivate: (event) => {
      move(event.x);
      onDone?.(last.current);
    },
  });
  const both = useSimultaneousGestures(pan, tap);

  /** Silent for screen readers: they have the same two steps on the bead itself. */
  const sign = (name: IconName, by: -1 | 1): React.JSX.Element => (
    <Pressable
      aria-hidden
      focusable={false}
      onPress={() => {
        feel.step();
        nudge(by);
      }}
      style={styles.sign}
      testID={testID && `${testID}-${by < 0 ? 'less' : 'more'}`}
    >
      <Icon name={name} size={SIGN} />
    </Pressable>
  );

  const track = Math.max(0, width - KNOB);

  return (
    <View style={styles.row}>
      {less ? sign(less, -1) : null}
      <GestureDetector gesture={both} touchAction="pan-y">
        <View
          {...string}
          testID={testID}
          style={styles.touch}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          aria-valuetext={spoken(value)}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(event) => nudge(event.nativeEvent.actionName === 'increment' ? 1 : -1)}
        >
          <View style={styles.groove} />
          {track ? <Bead at={at} held={held} track={track} colour={colour ?? accent.face} /> : null}
        </View>
      </GestureDetector>
      {more ? sign(more, 1) : null}
    </View>
  );
}

interface BeadProps {
  at: SharedValue<number>;
  held: SharedValue<number>;
  track: number;
  colour: string;
}
/** Made when the length of the string is known: a style that moves keeps the numbers of its first picture for a moment, and the bead would jump. */
function Bead({ at, held, track, colour }: BeadProps) {
  const bead = useAnimatedStyle(() => ({
    transform: [{ translateX: at.value * track }, { scale: 1 + held.value * 0.14 }],
  }));
  const filled = useAnimatedStyle(() => ({ width: KNOB / 2 + at.value * track }));
  return (
    <>
      <Animated.View style={[styles.groove, styles.filled, { backgroundColor: colour }, filled]} />
      <Animated.View style={[styles.bead, bead]}>
        <View style={[styles.dot, { backgroundColor: colour }]} />
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE.small, alignSelf: 'stretch' },
  sign: { height: TOUCH, justifyContent: 'center', paddingHorizontal: AROUND, marginHorizontal: -AROUND },
  touch: { flex: 1, height: TOUCH, justifyContent: 'center' },
  groove: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 14,
    borderRadius: 7,
    backgroundColor: colours.paperEdge,
    borderWidth: 2,
    borderColor: 'rgba(43,37,64,0.22)',
    boxShadow: SHADOW.pressedIn,
  },
  filled: { right: undefined, boxShadow: 'inset 0px 2px 0px rgba(255,255,255,0.35)' },
  bead: {
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: colours.paperLight,
    borderWidth: 2,
    borderColor: '#a07a48',
    boxShadow: `inset 0px 3px 0px #ffffff, inset 0px -4px 0px ${colours.paperDeep}, 0px 3px 5px rgba(74,42,18,0.35)`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: 'rgba(43,37,64,0.25)' },
});
