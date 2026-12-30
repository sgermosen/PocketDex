import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../feel.ts';
import { TypingProvider, useRoomToType } from '../keyboard.ts';
import { useText } from '../text/useText.ts';
import { colours } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { Ink, useTheme } from '../theme/theme.tsx';
import { ROUND, SHADOW, SPACE } from '../theme/tokens.ts';

/** A small finger drums: the second tap on the button that opened the sheet falls on the veil, and must not close it again. */
const COMING_MS = 450;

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
  const closeLabel = useText()('common.button.close');
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { covered, typing } = useRoomToType();
  const most = height - insets.top - (covered ? covered + SPACE.small : SPACE.large);
  /** Distance of the upper edge from its open place. */
  const away = useSharedValue(height);
  const own = useSharedValue(most);

  useEffect(() => {
    const gone = (): void => onGone?.();
    away.value = open ? glide(0, calm, 'settle') : glide(own.value + 40, calm, 'settle', () => scheduleOnRN(gone));
  }, [open, calm, away, own, onGone]);

  /** When it began to come up. */
  const since = useRef(0);
  useEffect(() => {
    if (open) since.current = Date.now();
  }, [open]);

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
  const there = useRef(false);
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      there.current = true;
    }, COMING_MS);
    return () => {
      clearTimeout(timer);
      there.current = false;
    };
  }, [open]);
  const drag = usePanGesture({
    activeOffsetY: [-8, 8],
    onUpdate: (event) => {
      'worklet';
      // upwards it only gives a little, like paper that is held at the table's edge
      away.value = event.translationY > 0 ? event.translationY : event.translationY * 0.12;
    },
    onDeactivate: (event) => {
      'worklet';
      if (event.translationY > Math.min(160, own.value * 0.32) || event.velocityY > 900) scheduleOnRN(close);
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
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            if (Date.now() - since.current > SECOND_TAP_MS) close();
          }}
          accessibilityLabel={closeLabel}
          accessibilityRole="button"
        />
      </Animated.View>
      <Animated.View
        style={[
          styles.panel,
          { bottom: covered, maxHeight: most, paddingBottom: covered ? 0 : insets.bottom },
          tall && { height: most },
          panel,
        ]}
        onLayout={(event) => {
          own.value = event.nativeEvent.layout.height;
        }}
      >
        <GestureDetector gesture={drag}>
          <View
            style={styles.grip}
            accessibilityLabel={closeLabel}
            accessibilityRole="button"
            accessible
            onAccessibilityTap={close}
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

/** Small children touch everything twice: the second touch meets the ground of the sheet that the first one has opened. */
const SECOND_TAP_MS = 400;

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
    borderTopWidth: 3,
    borderColor: colours.paperLight,
    boxShadow: SHADOW.high,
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
