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

/** Out of the Mist it is this much larger than in it. */
const OUT = 0.42;

export interface CushionProps {
  species: Species;
  turn: number;
  width: number;
  /** Points towards the middle while it is out, so that the outer ones do not lean over the edge of the phone. */
  inwards: number;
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
export function Cushion({ species, turn, width, inwards, colour, peeks, known, held, onTouch }: CushionProps) {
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
    out.value = peeks ? glide(1, calm, 'pop') : withTiming(0, { duration: 420 });
  }, [peeks, calm, out]);
  useEffect(() => {
    lifted.value = glide(held ? 1 : 0, calm, 'pop');
  }, [held, calm, lifted]);

  const points = (RESTLESS[species.mood] ?? QUIET)[1];
  const sits = useAnimatedStyle(() => ({
    transform: [
      { translateX: inwards * out.value },
      { translateY: -points * breath.value - 8 * lifted.value - size * 0.2 * out.value },
      { scale: 1 + 0.05 * lifted.value + OUT * out.value },
    ],
  }));
  const inMist = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, out.value * 1.6) }));
  const outside = useAnimatedStyle(() => ({ opacity: Math.min(1, out.value * 1.6) }));
  const glow = useAnimatedStyle(() => ({ opacity: lifted.value }));

  const touch = (): void => {
    place.current?.measureInWindow((x, y, w, h) => playFx('puffs', { at: { x: x + w / 2, y: y + h / 2 } }));
    onTouch();
  };
  return (
    <Animated.View
      style={{ width, zIndex: peeks ? 1 : 0 }}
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
        <Animated.View style={[styles.glow, { width: size + 52, height: size + 52 }, glow]} />
        <View ref={place} style={[styles.sitting, { width: size, height: size }]} collapsable={false}>
          <Animated.View style={sits}>
            <Animated.View style={inMist}>
              <Portrait species={species} size={size} look="misted" />
            </Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, outside]}>
              <Portrait species={species} size={size} />
            </Animated.View>
          </Animated.View>
        </View>
        <View style={{ marginTop: -size * 0.24 }}>
          <Pillow width={width} colour={colour} />
        </View>
        <Words kind="button" align="center" lines={1} color={colours.cream} style={styles.name}>
          {known ? species.name : ' '}
        </Words>
      </Pressable>
    </Animated.View>
  );
}

/** A plump one with four tips. It gives way in the middle, where somebody sits. */
const PILLOW =
  'M9 20C2 13 4 6 13 9C22 5 34 8 42 13Q60 20 78 13C86 8 98 5 107 9C116 6 118 13 111 20C115 28 115 36 111 42C118 49 116 56 107 53C78 60 42 60 13 53C4 56 2 49 9 42C5 36 5 28 9 20Z';
const SHADE = 'M7 36C30 50 90 50 113 36Q114 40 111 42C118 49 116 56 107 53C78 60 42 60 13 53C4 56 2 49 9 42Q6 40 7 36Z';
const SEAM = 'M17 46C44 53 76 53 103 46';

function Pillow({ width, colour }: { width: number; colour: string }) {
  const felt = vinyl(colour);
  return (
    <Svg width={width} height={width * 0.52} viewBox="0 0 120 62" aria-hidden>
      <Path d={PILLOW} fill={felt.face} />
      <Path d={SHADE} fill={felt.shade} />
      <Path
        d="M16 15Q26 11 37 16M83 16Q94 11 104 15"
        fill="none"
        stroke={felt.light}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <Path d={SEAM} fill="none" stroke={felt.light} strokeWidth={1.7} strokeDasharray="4 3.4" strokeLinecap="round" />
      <Path d={PILLOW} fill="none" stroke={felt.rim} strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  touch: { alignItems: 'center' },
  sitting: { zIndex: 1 },
  glow: {
    position: 'absolute',
    top: -30,
    borderRadius: 200,
    backgroundImage:
      'radial-gradient(circle, rgba(255,226,140,0.95) 0%, rgba(255,205,96,0.8) 50%, rgba(255,196,84,0) 72%)',
  },
  name: { marginTop: SPACE.hair, textShadowColor: 'rgba(30,16,44,0.8)', textShadowRadius: 6 },
});
