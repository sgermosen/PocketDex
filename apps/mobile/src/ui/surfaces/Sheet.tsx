import { useEffect, useLayoutEffect, useRef } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import type { Course } from '../course.ts';
import { follow, quickWay, setOut, speedNow } from '../course.ts';
import { doubleTap } from '../double-tap.ts';
import { feel } from '../feel.ts';
import { TypingProvider, useRoomToType } from '../keyboard.ts';
import { useText } from '../text/useText.ts';
import { colours } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { Ink, useTheme } from '../theme/theme.tsx';
import { ROUND, SHADOW, SPACE } from '../theme/tokens.ts';
import { useSize } from './use-size.ts';

export interface SheetProps {
  /** false plays the way out and then calls onGone. */
  open: boolean;
  /** The person wants to close it: dragged down, touched the background or the handle. */
  onClose: () => void;
  /** The way out is finished, the sheet may be unmounted. */
  onGone?: () => void;
  /** Always as tall as possible. Otherwise as tall as its content. */
  tall?: boolean;
  /** No dark veil: the 3D picture behind stays bright. */
  clear?: boolean;
  children: React.ReactNode;
}

/** A sheet of cream paper that is pulled up from the edge of the table by its wooden toggle. */
export function Sheet({ open, onClose, onGone, tall = false, clear = false, children }: SheetProps) {
  const { calm } = useTheme();
  const closeLabel = useText()('common.handle');
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { covered, typing } = useRoomToType();
  const most = height - insets.top - (covered ? covered + SPACE.small : SPACE.large);
  /** Distance of the upper edge from its open place. */
  const away = useSharedValue(height);
  const own = useSharedValue(most);
  const [{ height: high }, paper] = useSize();
  useLayoutEffect(() => {
    if (high) own.value = high;
  }, [high, own]);

  useEffect(() => {
    const gone = (): void => onGone?.();
    away.value = open ? glide(0, calm, 'settle') : glide(own.value + 40, calm, 'settle', gone);
  }, [open, calm, away, own, onGone]);

  const latest = useRef(open);
  latest.current = open;
  const close = (): void => {
    feel.close();
    onClose();
    // somebody still asks "really?": the sheet waits at its place, not half way down
    setTimeout(() => {
      if (latest.current) away.value = glide(0, calm, 'settle');
    }, 120);
  };
  /** Where the finger has touched the handle, and which way it goes: 1 = down. */
  const from = useSharedValue(0);
  const course = useSharedValue<Course>(setOut(0));
  const moved = useSharedValue(0);
  /** So far down it was when the finger caught it: it may still have been on its way back. */
  const caught = useSharedValue(0);
  const drag = usePanGesture({
    activeOffsetY: [-8, 8],
    onBegin: (event) => {
      'worklet';
      from.value = event.absoluteY;
    },
    onActivate: (event) => {
      'worklet';
      course.value = setOut(event.absoluteY - from.value);
      moved.value = performance.now();
      caught.value = away.value;
    },
    onUpdate: (event) => {
      'worklet';
      course.value = follow(course.value, event.translationY);
      moved.value = performance.now();
      const place = caught.value + event.translationY;
      // upwards it only gives a little, like paper that is held at the table's edge
      away.value = place > 0 ? place : place * 0.12;
    },
    onDeactivate: (event) => {
      'worklet';
      const far = event.translationY > Math.min(160, own.value * 0.32);
      // whoever comes back quickly has changed their mind, however far down it is. And when the phone takes the finger away, nobody has let go
      const way = quickWay(course.value, speedNow(event.velocityY, moved.value), 900) || (far ? 1 : -1);
      if (way === 1 && !event.canceled) scheduleOnRN(close);
      else away.value = glide(0, calm, 'settle');
    },
  });

  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: away.value }] }));
  const veil = useAnimatedStyle(() => ({ opacity: interpolate(away.value, [0, own.value], [1, 0], 'clamp') }));

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents={open ? 'auto' : 'none'}
      accessibilityViewIsModal={open}
      aria-modal={open}
    >
      <Animated.View style={[StyleSheet.absoluteFill, !clear && styles.veil, veil]}>
        {/* a short cut for hands: whoever listens has the grip, and the cross of the page */}
        <Pressable
          style={StyleSheet.absoluteFill}
          accessible={false}
          focusable={false}
          aria-hidden
          onPress={close}
          testID="sheet-veil"
        />
      </Animated.View>
      <Animated.View
        {...paper}
        style={[
          styles.panel,
          { bottom: covered, maxHeight: most, paddingBottom: covered ? 0 : insets.bottom },
          tall && { height: most },
          panel,
        ]}
      >
        <GestureDetector gesture={drag}>
          <View
            style={styles.grip}
            accessibilityLabel={closeLabel}
            accessibilityRole="button"
            accessible
            {...doubleTap(close)}
          >
            <View style={styles.toggle}>
              <View style={styles.hole} />
              <View style={styles.hole} />
            </View>
          </View>
        </GestureDetector>
        <TypingProvider value={typing}>
          <Ink value={colours.ink}>{children}</Ink>
        </TypingProvider>
        {/* paper below the edge, so that a springy sheet never shows a gap, and behind the round corners of a keyboard */}
        <View style={[styles.below, { height: 84 + covered }]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  veil: { backgroundColor: colours.veil },
  panel: {
    position: 'absolute',
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    backgroundColor: colours.paper,
    borderTopLeftRadius: ROUND.huge,
    borderTopRightRadius: ROUND.huge,
    // its light edge is no border: Android makes round paper with a border a hair smaller, and the dark veil would shine through at both sides
    paddingTop: 3,
    boxShadow: `inset 0px 3px 0px ${colours.paperLight}, ${SHADOW.high}`,
  },
  grip: { height: 48, alignItems: 'center', justifyContent: 'center' },
  toggle: {
    width: 72,
    height: 16,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    backgroundColor: colours.wood,
    borderWidth: 2,
    borderColor: colours.woodDeep,
    boxShadow: `inset 0px 2px 0px ${colours.woodLight}, 0px 2px 3px rgba(74,42,18,0.3)`,
  },
  hole: { width: 5, height: 5, borderRadius: 3, backgroundColor: colours.woodDeep },
  below: {
    position: 'absolute',
    top: '100%',
    marginTop: -4,
    left: 0,
    right: 0,
    backgroundColor: colours.paper,
  },
});
