import type { Vec2 } from '@game/core';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { Gesture, IconName } from '../ui/index.ts';
import { CoachMark, colours, Icon, mix, SHADOW, useTheme } from '../ui/index.ts';

/** From wide and faint to narrow and bright: light without a blur. */
const GLOW = [
  { width: 40, share: 0.12 },
  { width: 28, share: 0.2 },
  { width: 18, share: 0.32 },
] as const;

/** The line that waits for a finger: light on the glass, with a thread in it. Points of the pane. */
export function Guide({ line, colour, gone }: { line: readonly Vec2[]; colour: string; gone: boolean }) {
  const d = useMemo(
    () => line.map(({ x, y }, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(''),
    [line],
  );
  const fade = useAnimatedStyle(() => ({ opacity: withTiming(gone ? 0 : 1, { duration: 320 }) }));
  const round = { d, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, fade]} pointerEvents="none">
      <Svg width="100%" height="100%" aria-hidden>
        {GLOW.map(({ width, share }) => (
          <Path
            key={width}
            {...round}
            stroke={mix(colour, '#ffe9b0', 0.75)}
            strokeOpacity={share}
            strokeWidth={width}
          />
        ))}
        <Path {...round} stroke="#fffaf0" strokeWidth={9} />
        <Path {...round} stroke={mix(colour, colours.ink, 0.12)} strokeWidth={3} strokeDasharray="1 11" />
      </Svg>
    </Animated.View>
  );
}

const DOT = 46;

/** The light at the place where a finger begins, or goes on. */
export function Start({ at, colour, icon }: { at: Vec2; colour: string; icon: IconName }) {
  const { calm } = useTheme();
  const beat = useSharedValue(0);
  useEffect(() => {
    if (calm) return;
    beat.value = withRepeat(withSequence(withTiming(1, { duration: 620 }), withTiming(0, { duration: 700 })), -1);
    return () => {
      beat.value = 0;
    };
  }, [calm, beat]);
  const glow = useAnimatedStyle(() => ({
    opacity: 0.6 + beat.value * 0.4,
    transform: [{ scale: 0.9 + beat.value * 0.35 }],
  }));
  const dot = useAnimatedStyle(() => ({ transform: [{ scale: 1 + beat.value * 0.08 }] }));
  return (
    <Animated.View
      style={[styles.start, { left: at.x - DOT / 2, top: at.y - DOT / 2 }]}
      pointerEvents="none"
      entering={FadeIn.duration(260)}
      exiting={FadeOut.duration(160)}
    >
      <Animated.View style={[styles.glow, glow]} />
      <Animated.View style={[styles.dot, { borderColor: mix(colour, colours.ink, 0.25) }, dot]}>
        <Icon name={icon} size={28} />
      </Animated.View>
    </Animated.View>
  );
}

const SHOWS_AFTER = 2_400;

/** A felt glove shows the way as soon as nobody has drawn for a moment. */
export function Glove({ line }: { line: readonly Vec2[] }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), SHOWS_AFTER);
    return () => clearTimeout(timer);
  }, []);
  const gesture = useMemo((): Gesture => {
    const first = line[0]!;
    return {
      kind: 'path',
      ms: 1_400 + line.length * 26,
      // every third point is enough for a hand
      points: line
        .filter((_, i) => i % 3 === 0 || i === line.length - 1)
        .map(({ x, y }) => ({ x: x - first.x, y: y - first.y })),
    };
  }, [line]);
  return shown ? <CoachMark gesture={gesture} at={line[0]!} size={76} /> : null;
}

const styles = StyleSheet.create({
  start: { position: 'absolute', width: DOT, height: DOT, alignItems: 'center', justifyContent: 'center' },
  glow: {
    position: 'absolute',
    width: DOT * 2.1,
    height: DOT * 2.1,
    left: -DOT * 0.55,
    top: -DOT * 0.55,
    backgroundImage:
      'radial-gradient(circle, rgba(255,231,160,0.95) 0%, rgba(255,205,96,0.6) 40%, rgba(255,196,84,0) 70%)',
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.toy,
  },
});
