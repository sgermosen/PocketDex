import type { MoodId, Species } from '@game/core';
import type { ComponentRef } from 'react';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { playFx } from '../../fx/index.ts';
import { colours, glide, Portrait, SPACE, useText, useTheme, vinyl, Words } from '../../ui/index.ts';

/** How it sits on its cushion: half a breath in milliseconds, and how high it hops with it. */
const RESTLESS: Partial<Record<MoodId, readonly [ms: number, points: number]>> = {
  jumpy: [260, 7],
  silly: [380, 5],
  sleepy: [1_900, 3],
  gloomy: [1_700, 2],
};
const QUIET = [1_100, 3] as const;
/** Fast ones rest between two hops. */
const REST_MS = 700;

export interface CushionProps {
  species: Species;
  turn: number;
  width: number;
  colour: string;
  /** Out of the Mist for a moment. */
  peeks: boolean;
  /** Has shown itself once: from now on everybody knows its name. */
  known: boolean;
  /** Was touched last. */
  held: boolean;
  onTouch(): void;
}

/** Somebody in the Mist on a cushion of felt. */
export function Cushion({ species, turn, width, colour, peeks, known, held, onTouch }: CushionProps) {
  const t = useText();
  const { calm } = useTheme();
  const place = useRef<ComponentRef<typeof View>>(null);
  const size = Math.round(Math.min(width - 6, 148));
  const breath = useSharedValue(0);
  const out = useSharedValue(peeks ? 1 : 0);
  const lifted = useSharedValue(held ? 1 : 0);

  useEffect(() => {
    if (calm) return;
    const [ms] = RESTLESS[species.mood] ?? QUIET;
    const rest = ms < REST_MS ? REST_MS : 0;
    breath.value = withDelay(
      turn * 330,
      withRepeat(
        withSequence(
          withTiming(1, { duration: ms }),
          withTiming(0, { duration: ms }),
          withDelay(rest, withTiming(0, { duration: 1 })),
        ),
        -1,
      ),
    );
    return () => {
      breath.value = 0;
    };
  }, [calm, species.mood, turn, breath]);
  useEffect(() => {
    out.value = withTiming(peeks ? 1 : 0, { duration: peeks ? 170 : 420 });
  }, [peeks, out]);
  useEffect(() => {
    lifted.value = glide(held ? 1 : 0, calm, 'pop');
  }, [held, calm, lifted]);

  const points = (RESTLESS[species.mood] ?? QUIET)[1];
  const sits = useAnimatedStyle(() => ({
    transform: [
      { translateY: -points * breath.value - 8 * lifted.value },
      { scale: 1 + 0.05 * lifted.value + 0.05 * out.value },
    ],
  }));
  const inMist = useAnimatedStyle(() => ({ opacity: 1 - out.value }));
  const outside = useAnimatedStyle(() => ({ opacity: out.value }));
  const glow = useAnimatedStyle(() => ({ opacity: lifted.value }));

  const touch = (): void => {
    place.current?.measureInWindow((x, y, w, h) => playFx('puffs', { at: { x: x + w / 2, y: y + h / 2 } }));
    onTouch();
  };
  return (
    <Animated.View
      style={{ width }}
      entering={
        calm
          ? FadeIn.duration(200)
          : ZoomIn.delay(150 + turn * 130)
              .springify()
              .damping(13)
              .stiffness(210)
      }
    >
      <Pressable
        accessibilityRole="radio"
        accessibilityLabel={known ? species.name : `${t('onboarding.friends.somebody')} ${turn + 1}`}
        accessibilityState={{ selected: held, checked: held }}
        onPress={touch}
        style={styles.touch}
        testID={`friend-${species.id}`}
      >
        <View ref={place} style={{ width: size, height: size }} collapsable={false}>
          <Animated.View style={[styles.glow, glow]} />
          <Animated.View style={sits}>
            <Animated.View style={inMist}>
              <Portrait species={species} size={size} look="misted" />
            </Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, outside]}>
              <Portrait species={species} size={size} />
            </Animated.View>
          </Animated.View>
        </View>
        <View style={{ marginTop: -size * 0.2, zIndex: -1 }}>
          <Pillow width={width} colour={colour} />
        </View>
        <Words kind="button" align="center" lines={1} color={colours.cream} style={styles.name}>
          {known ? species.name : ' '}
        </Words>
      </Pressable>
    </Animated.View>
  );
}

const PILLOW = 'M13 17Q8 5 18 9Q60 2 102 9Q112 5 107 17Q111 26 108 34Q113 47 101 43Q60 50 19 43Q7 47 12 34Q9 26 13 17Z';
const SEAM = 'M20 18Q60 10 100 18Q103 26 100 35Q60 42 20 35Q17 26 20 18Z';

function Pillow({ width, colour }: { width: number; colour: string }) {
  const felt = vinyl(colour);
  return (
    <Svg width={width} height={width * 0.42} viewBox="0 0 120 50" aria-hidden>
      <Path d={PILLOW} fill={felt.lip} transform={[1, 0, 0, 1, 0, 2.5]} />
      <Path d={PILLOW} fill={felt.face} stroke={felt.rim} strokeWidth={1.6} strokeLinejoin="round" />
      <Path d={SEAM} fill="none" stroke={felt.light} strokeWidth={1.6} strokeDasharray="4 3.2" strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  touch: { alignItems: 'center' },
  glow: {
    position: 'absolute',
    top: -26,
    right: -26,
    bottom: -26,
    left: -26,
    borderRadius: 200,
    backgroundImage:
      'radial-gradient(circle, rgba(255,226,140,0.95) 0%, rgba(255,205,96,0.8) 50%, rgba(255,196,84,0) 72%)',
  },
  name: { marginTop: SPACE.hair, textShadowColor: 'rgba(30,16,44,0.8)', textShadowRadius: 6 },
});
