import { BALANCE, ringTiming } from '@game/core';
import { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import type { FrameInfo } from 'react-native-reanimated';
import Animated, {
  Easing,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { alpha, colours, useTheme } from '../../ui/index.ts';

const RING = BALANCE.match.ring;

export interface ClosingRingProps {
  /** Diameter of the toy that it closes around. */
  size: number;
  /** From the lower edge of the screen: the middle of that toy, and how high up a finger may come down. */
  middle: number;
  reach: number;
  /** How much room this player gets, see BALANCE.purify.helper. */
  tolerance: number;
  /** false = something else is open: the ring waits, and begins anew afterwards. */
  on: boolean;
  label: string;
  /** How good the touch was, 0-1. Nobody has touched it at all: 0. */
  onTap(timing: number): void;
  /** Is there while a ring closes. */
  onRing?(closes: boolean): void;
}

/** Between the toy and the seam that the ring has to meet. */
const AIR = 13;
const THICK = 9;
/** At the beginning it is so much wider. The hands of e2e/match.spec.ts read from it how far it is. */
const WIDE = 1.25;
/** The eye needs a blink to see that there is a ring. */
const BLINK_MS = 160;
/** A picture that comes late takes the ring no further than this. Otherwise it would have been closed and gone while nobody could see it. */
const LONGEST_PICTURE_MS = 100;

/**
 * A ring of light closes around a toy, and one touch anywhere below stops it. It is measured on the thread of the picture, when the
 * finger comes down: a busy app must not make a good touch late. A touch long before the moment costs nothing.
 */
export function ClosingRing({ size, middle, reach, tolerance, on, label, onTap, onRing }: ClosingRingProps) {
  const { calm } = useTheme();
  const closeMs = calm ? RING.calmCloseMs : RING.closeMs;
  /** Behind this point a touch is worth nothing any more. */
  const end = 1 + (RING.lateMs + RING.zeroMs * tolerance) / closeMs;
  /** Before this point it is worth nothing yet. */
  const begin = 1 - (RING.zeroMs * tolerance - RING.lateMs) / closeMs;
  /** 0 = just seen, 1 = lies exactly on the seam. */
  const way = useSharedValue(0);
  /** So long the ring has been seen. */
  const seenMs = useSharedValue(0);
  const open = useSharedValue(false);
  const early = useSharedValue(0);
  // whoever listens may change while the ring runs: that must not wind it back
  const latest = useRef(onTap);
  latest.current = onTap;

  const nobody = useCallback((): void => latest.current(0), []);
  // the same function as long as the ring is the same: a new one would begin to count from zero
  const picture = useCallback(
    ({ timeSincePreviousFrame }: FrameInfo) => {
      'worklet';
      if (!open.value) return;
      seenMs.value += Math.min(LONGEST_PICTURE_MS, timeSincePreviousFrame ?? 0);
      way.value = Math.min(end, Math.max(0, seenMs.value - BLINK_MS) / closeMs);
      if (way.value < end) return;
      open.value = false;
      scheduleOnRN(nobody);
    },
    [open, seenMs, way, end, closeMs, nobody],
  );
  const closing = useFrameCallback(picture, false);
  useEffect(() => {
    if (!on) return;
    seenMs.value = 0;
    way.value = 0;
    open.value = true;
    closing.setActive(true);
    return () => {
      closing.setActive(false);
      open.value = false;
      way.value = 0;
    };
  }, [on, closing, seenMs, way, open]);

  useEffect(() => {
    if (!on || !onRing) return;
    onRing(true);
    return () => onRing(false);
  }, [on, onRing]);

  const measure = (offMs: number): void => latest.current(ringTiming(offMs, tolerance));
  const finger = useTapGesture({
    onBegin: () => {
      'worklet';
      if (!open.value) return;
      // the second touch of a quick finger, or a child that drums: the ring goes on, and only the seam says "here, in a moment"
      if (way.value < begin) {
        early.value = withSequence(withTiming(1, { duration: 70 }), withTiming(0, { duration: 260 }));
        return;
      }
      open.value = false;
      scheduleOnRN(measure, (way.value - 1) * closeMs);
    },
  });

  const box = size + AIR * 2;
  const ring = useAnimatedStyle(() => {
    const far = 1 - way.value;
    return {
      opacity: far >= 0 ? Math.min(1, way.value * 5) : Math.max(0, 1 + (far * closeMs) / 420),
      transform: [{ scale: far >= 0 ? 1 + far * WIDE : 1 + far * 0.45 }],
    };
  });
  // the seam lights up while the moment is good: seen as light, not only as a colour
  const seam = useAnimatedStyle(() => {
    const near = Math.max(0, 1 - Math.abs((way.value - 1) * closeMs) / 240);
    return { opacity: near, transform: [{ scale: 1 + near * 0.04 }] };
  });
  const here = useAnimatedStyle(() => ({ transform: [{ scale: 1 + early.value * 0.07 }] }));
  return (
    <GestureDetector gesture={finger}>
      <View
        collapsable={false}
        style={[styles.reach, { height: reach }]}
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        testID="match-ring"
      >
        <View style={[styles.middle, { bottom: middle - box / 2, width: box, height: box }]} pointerEvents="none">
          <Animated.View style={[styles.round, styles.glow, seam]} />
          <Animated.View style={[styles.round, styles.seam, here]} />
          <Animated.View style={[styles.round, styles.ring, ring]} testID="match-light">
            <View style={styles.edge} />
          </Animated.View>
        </View>
      </View>
    </GestureDetector>
  );
}

/** Somebody else was quicker: the ring goes back to where it came from. Nobody has missed anything, so there is no word and no grade. */
export function OpeningRing({ size, middle }: Pick<ClosingRingProps, 'size' | 'middle'>) {
  const way = useSharedValue(0);
  useEffect(() => {
    way.value = withTiming(1, { duration: 420, easing: Easing.out(Easing.quad) });
  }, [way]);
  const box = size + AIR * 2;
  const ring = useAnimatedStyle(() => ({ opacity: 1 - way.value, transform: [{ scale: 1.2 + way.value * WIDE }] }));
  return (
    <View
      style={[styles.middle, { bottom: middle - box / 2, width: box, height: box }]}
      pointerEvents="none"
      aria-hidden
      testID="match-ring-opens"
    >
      <Animated.View style={[styles.round, styles.ring, ring]}>
        <View style={styles.edge} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  reach: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 2 },
  middle: { position: 'absolute', alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  round: { ...StyleSheet.absoluteFill, borderRadius: 999 },
  seam: { borderWidth: 4, borderStyle: 'dashed', borderColor: colours.paperLight },
  // only its light is seen: the toy itself lies below
  glow: { boxShadow: `0px 0px 0px 5px ${colours.paperLight}, 0px 0px 30px 16px ${alpha(colours.honey, 0.95)}` },
  ring: {
    borderWidth: THICK,
    borderColor: colours.honey,
    boxShadow: `0px 0px 0px 2px ${colours.honeyDeep}, 0px 0px 14px 3px ${alpha(colours.honey, 0.7)}`,
  },
  edge: { ...StyleSheet.absoluteFill, borderRadius: 999, borderWidth: 2, borderColor: colours.honeyDeep },
});
