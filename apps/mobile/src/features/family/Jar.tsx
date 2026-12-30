import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Ellipse, Path } from 'react-native-svg';
import { colours, Drawn, glide, useTheme } from '../../ui/index.ts';
import { PIECE_DRAWINGS, RESTING } from './felt.ts';
import { JAR, PIECES } from './table.ts';

export interface JarProps {
  /** Height in points. */
  height: number;
  /** Pieces of felt that lie in it, 0 to 12. */
  pieces: number;
  /** The lid wobbles, and light comes out. */
  full: boolean;
  /** It was opened: the lid lies elsewhere, the glass is empty. */
  open: boolean;
  /** For fingers. Whoever listens finds the same below the table. */
  onPress: () => void;
}

/** The glass on a grid of 92 x 110, drawn as if one looked at it from the front. */
const GLASS = 'M20 27H72Q74 34 80 39Q87 45 87 55V92Q87 107 72 107H20Q5 107 5 92V55Q5 45 12 39Q18 34 20 27Z';
const NECK = 'M19 22H73Q76 22 76 25T73 29H19Q16 29 16 25T19 22Z';
const RIM = '#3f7f99';

/** The jar that all of them fill together: one piece of felt after the other, until the lid does not want to stay on any more. */
export function Jar({ height, pieces, full, open, onPress }: JarProps) {
  const { calm } = useTheme();
  const scale = height / JAR.height;
  const width = JAR.width * scale;

  const nudge = useSharedValue(0);
  const wobble = useSharedValue(0);
  useEffect(() => {
    if (!full || calm) return;
    wobble.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 120 }),
        withTiming(-0.8, { duration: 170 }),
        withTiming(0.6, { duration: 160 }),
        withTiming(-0.3, { duration: 150 }),
        withTiming(0, { duration: 140 }),
        withDelay(1_700, withTiming(0, { duration: 0 })),
      ),
      -1,
    );
    return () => {
      wobble.value = 0;
    };
  }, [full, calm, wobble]);
  const off = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    off.value = glide(open ? 1 : 0, calm, 'settle');
  }, [open, calm, off]);

  const lid = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(1, Math.max(0, off.value * 1.4 - 0.4)),
    transform: [
      { translateX: off.value * 46 * scale },
      { translateY: -off.value * 40 * scale - Math.abs(wobble.value) * 4 * scale },
      { rotate: `${wobble.value * 9 + off.value * 50}deg` },
    ],
  }));
  const body = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 + nudge.value }, { scaleY: 1 - nudge.value }] }));

  return (
    <Pressable
      accessible={false}
      aria-hidden
      tabIndex={-1}
      testID="jar"
      onPress={() => {
        if (!calm) nudge.value = withSequence(withTiming(0.05, { duration: 80 }), glide(0, calm, 'pop'));
        onPress();
      }}
      style={{ width, height }}
    >
      {full ? <View style={styles.glow} /> : null}
      <Animated.View style={[styles.body, body]}>
        <Svg width={width} height={height} viewBox="0 0 92 110" style={styles.layer}>
          <Ellipse cx={48} cy={105} rx={46} ry={8} fill="rgba(74,42,18,0.22)" />
          <Path d={GLASS} fill="#e4f4f8" />
          <Path d="M5 86Q46 98 87 86V92Q87 107 72 107H20Q5 107 5 92Z" fill="#b9dfea" />
        </Svg>
        {RESTING.map((place, i) => (
          <Piece key={i} turn={i} lies={i < pieces} scale={scale} {...place} />
        ))}
        <Svg width={width} height={height} viewBox="0 0 92 110" style={styles.layer}>
          <Path d={GLASS} fill="#d9f1f7" fillOpacity={0.16} stroke={RIM} strokeWidth={3} strokeLinejoin="round" />
          <Path d={NECK} fill="#e4f4f8" stroke={RIM} strokeWidth={2.6} />
          <Path d="M13 57V84" stroke="#ffffff" strokeWidth={5} strokeLinecap="round" strokeOpacity={0.9} />
          <Path d="M13 93V95" stroke="#ffffff" strokeWidth={5} strokeLinecap="round" strokeOpacity={0.9} />
          <Path d="M79 56V70" stroke="#ffffff" strokeWidth={3} strokeLinecap="round" strokeOpacity={0.6} />
        </Svg>
        <Animated.View style={[styles.layer, styles.lid, lid]}>
          <Svg width={width} height={height * 0.27} viewBox="0 0 92 30">
            <Path
              d="M17 13H75L80 25Q74 29 69 25Q63 30 57.5 25Q52 30 46 25Q40 30 34.5 25Q29 30 23 25Q18 29 12 25Z"
              fill={colours.coral}
              stroke={LID_RIM}
              strokeWidth={2.4}
              strokeLinejoin="round"
            />
            <Path d="M20 4H72Q77 4 77 9V11Q77 15 72 15H20Q15 15 15 11V9Q15 4 20 4Z" fill="#ef7d6c" />
            <Path d="M21 7.500H60" stroke="#ffc9bd" strokeWidth={2.6} strokeLinecap="round" />
            <Path
              d="M20 4H72Q77 4 77 9V11Q77 15 72 15H20Q15 15 15 11V9Q15 4 20 4Z"
              fill="none"
              stroke={LID_RIM}
              strokeWidth={2.4}
            />
            <Path
              d="M16 20H76"
              stroke={colours.cream}
              strokeWidth={1.8}
              strokeDasharray={[4, 4]}
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}
const LID_RIM = '#7e261f';

interface PieceProps {
  turn: number;
  lies: boolean;
  /** Middle of its place on the grid of the glass. */
  x: number;
  y: number;
  tilt: number;
  scale: number;
}
const SIZE = 31;
/** One after the other, and all twelve in less than a second. */
const NEXT_MS = 55;

/** Falls in through the neck, and rises out of it when the jar was opened. */
function Piece({ turn, lies, x, y, tilt, scale }: PieceProps) {
  const { calm } = useTheme();
  // whoever comes to the table sees how it fills
  const [startsAt] = useState(calm && lies ? 1 : 0);
  const there = useSharedValue(startsAt);
  useEffect(() => {
    const moves = glide(lies ? 1 : 0, calm, 'settle');
    there.value = calm ? moves : withDelay(NEXT_MS * (lies ? turn : PIECES - 1 - turn) + (lies ? 260 : 0), moves);
  }, [lies, calm, turn, there]);
  const falls = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, there.value * 3)),
    transform: [
      { translateX: (1 - there.value) * (46 - x) * scale },
      { translateY: (1 - there.value) * (24 - y) * scale },
      { rotate: `${tilt + (1 - there.value) * 90}deg` },
      { scale: 0.6 + Math.min(1, there.value) * 0.4 },
    ],
  }));
  const size = SIZE * scale;
  return (
    <Animated.View style={[styles.layer, { left: x * scale - size / 2, top: y * scale - size / 2 }, falls]}>
      <Drawn drawing={PIECE_DRAWINGS[turn % PIECE_DRAWINGS.length]!} size={size} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, transformOrigin: 'bottom' },
  layer: { position: 'absolute' },
  lid: { transformOrigin: 'bottom' },
  glow: {
    position: 'absolute',
    top: '-22%',
    right: '-32%',
    bottom: '-22%',
    left: '-32%',
    borderRadius: 999,
    backgroundImage:
      'radial-gradient(circle, rgba(255,205,96,0.95) 0%, rgba(255,205,96,0.62) 45%, rgba(255,205,96,0) 70%)',
  },
});
