import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from '../feel.ts';
import { useText } from '../text/useText.ts';
import { colours } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { Ink, useTheme } from '../theme/theme.tsx';
import { ROUND, SHADOW, SPACE } from '../theme/tokens.ts';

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
  const most = height - insets.top - SPACE.large;
  /** Distance of the upper edge from its open place. */
  const away = useSharedValue(height);
  const own = useSharedValue(most);

  useEffect(() => {
    const gone = (): void => onGone?.();
    away.value = open ? glide(0, calm, 'settle') : glide(own.value + 40, calm, 'settle', () => scheduleOnRN(gone));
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
          onPress={close}
          accessibilityLabel={closeLabel}
          accessibilityRole="button"
        />
      </Animated.View>
      <Animated.View
        style={[styles.panel, { maxHeight: most, paddingBottom: insets.bottom }, tall && { height: most }, panel]}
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
        <Ink value={colours.ink}>{children}</Ink>
        {/* paper below the edge, so that a springy sheet never shows a gap */}
        <View style={styles.below} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  veil: { backgroundColor: colours.veil },
  panel: {
    position: 'absolute',
    bottom: 0,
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
  grip: { height: 38, alignItems: 'center', justifyContent: 'center' },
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
    height: 84,
    backgroundColor: colours.paper,
  },
});
