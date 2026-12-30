import type { ComponentRef } from 'react';
import { useEffect, useRef } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { doubleTap } from '../double-tap.ts';
import { Words } from '../text/Words.tsx';
import { mix } from '../theme/colour-math.ts';
import { colours } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { useTheme } from '../theme/theme.tsx';
import { SHADOW } from '../theme/tokens.ts';

/** One mouse cannot hold two places. */
const MOUSE = Platform.OS === 'web' && globalThis.navigator?.maxTouchPoints === 0;

export interface ThumbPadProps {
  label: string;
  size: number;
  held: boolean;
  onHold: (held: boolean) => void;
  /** Middle of the pad on the screen, told when a thumb arrives. */
  onPlace?: (at: { x: number; y: number }) => void;
  /** One touch puts the thumb down, the next one lifts it: for everybody who cannot hold two places at once. */
  toggles: boolean;
  /** 0 or 1, so that the two pads do not breathe in step. */
  turn: number;
  testID?: string;
}

/** A window that has another size needs so long until everything lies at its new place. */
const MOVED_MS = 100;
/** So much wider than its pad may a name be. More of it, or larger letters, go into a second line. */
const BESIDE = 24;

/** The lines of a thumb on a 100 x 100 grid, from the outside to the middle. */
const LINES = [
  'M20 70C15 34 30 15 50 15S85 34 80 70',
  'M29 78C24 44 34 26 50 26S76 44 71 80',
  'M38 84C34 54 40 38 50 38S66 54 62 86',
  'M47 87C45 68 45 54 50 50C55 54 56 68 54 88',
];

/**
 * A place for one thumb. Two of them are held at the same time by two people, so each one counts only the fingers that
 * lie on itself. RN's Pressable cannot do that: it knows one finger for the whole screen.
 */
export function ThumbPad({ label, size, held, onHold, onPlace, toggles, turn, testID }: ThumbPadProps) {
  const { calm } = useTheme();
  const box = useRef<ComponentRef<typeof View>>(null);
  const down = useSharedValue(0);
  const breath = useSharedValue(0);

  useEffect(() => {
    down.value = glide(held ? 1 : 0, calm, 'pop');
  }, [held, calm, down]);
  useEffect(() => {
    if (calm || held) {
      breath.value = withTiming(0, { duration: 200 });
      return;
    }
    breath.value = withDelay(
      turn * 700,
      withRepeat(withSequence(withTiming(1, { duration: 1000 }), withTiming(0, { duration: 1200 })), -1),
    );
    return () => {
      breath.value = 0;
    };
  }, [calm, held, turn, breath]);

  const tell = (): void => box.current?.measureInWindow((x, y, w, h) => onPlace?.({ x: x + w / 2, y: y + h / 2 }));
  const hold = (on: boolean): void => {
    if (on) tell();
    onHold(on);
  };
  // a phone that opens under two thumbs moves the pads, and their light comes from where they are now
  const latest = useRef(tell);
  latest.current = tell;
  const { width, height } = useWindowDimensions();
  // biome-ignore lint/correctness/useExhaustiveDependencies: another window is another place
  useEffect(() => {
    if (!held) return;
    const timer = setTimeout(() => latest.current(), MOVED_MS);
    return () => clearTimeout(timer);
  }, [width, height, held]);
  const thumb = usePanGesture({
    runOnJS: true,
    minDistance: 0,
    onBegin: () => hold(true),
    onFinalize: () => hold(false),
  });

  const patch = useAnimatedStyle(() => ({ transform: [{ scale: 1 + breath.value * 0.035 - down.value * 0.06 }] }));
  const glow = useAnimatedStyle(() => ({
    opacity: down.value * 0.95 + breath.value * 0.35,
    transform: [{ scale: 0.92 + down.value * 0.16 + breath.value * 0.04 }],
  }));
  const paper = held ? mix(colours.honey, colours.paperLight, 0.35) : colours.paper;
  const pad = (
    <>
      <Animated.View style={[styles.glow, glow]} />
      <Animated.View
        style={[
          styles.patch,
          patch,
          {
            borderRadius: size / 2,
            backgroundColor: paper,
            borderColor: held ? colours.honeyDeep : colours.paperEdge,
            boxShadow: held ? SHADOW.pressedIn : SHADOW.float,
          },
        ]}
      >
        <View style={[styles.seam, { borderRadius: size / 2 }]} />
        <Svg width={size * 0.66} height={size * 0.66} viewBox="0 0 100 100" aria-hidden>
          {LINES.map((d) => (
            <Path
              key={d}
              d={d}
              fill="none"
              stroke={held ? colours.honeyDeep : colours.woodDeep}
              strokeWidth={5.5}
              strokeLinecap="round"
              strokeOpacity={held ? 1 : 0.75}
            />
          ))}
        </Svg>
      </Animated.View>
    </>
  );
  const place = { width: size, height: size };
  return (
    <View style={styles.column}>
      {toggles || MOUSE ? (
        <Pressable
          ref={box}
          style={place}
          accessibilityRole="switch"
          accessibilityLabel={label}
          aria-checked={held}
          onPress={() => hold(!held)}
          testID={testID}
        >
          {pad}
        </Pressable>
      ) : (
        <GestureDetector gesture={thumb}>
          <View
            ref={box}
            collapsable={false}
            style={place}
            accessible
            accessibilityRole="switch"
            accessibilityLabel={label}
            aria-checked={held}
            // a screen reader cannot hold two places: its double tap puts the thumb down and lifts it again
            {...doubleTap(() => hold(!held))}
            testID={testID}
          >
            {pad}
          </View>
        </GestureDetector>
      )}
      <Words kind="label" color="cream" align="center" style={[styles.label, { maxWidth: size + BESIDE }]} aria-hidden>
        {label}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  column: { alignItems: 'center', gap: 6 },
  glow: {
    position: 'absolute',
    top: '-22%',
    right: '-22%',
    bottom: '-22%',
    left: '-22%',
    borderRadius: 999,
    backgroundImage:
      'radial-gradient(circle, rgba(255,214,120,0.95) 0%, rgba(255,190,80,0.45) 48%, rgba(255,190,80,0) 70%)',
  },
  patch: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 3 },
  seam: {
    ...StyleSheet.absoluteFill,
    margin: 6,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colours.stitch,
  },
  label: { textShadowColor: 'rgba(20,14,40,0.8)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
});
