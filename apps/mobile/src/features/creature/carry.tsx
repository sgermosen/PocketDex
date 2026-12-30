/** A treat on its way from the shelf to a mouth: in a hand that drags it, or by itself after a touch. */
import type { ItemDef } from '@game/core';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { Spot } from '../../ui/index.ts';
import { glide, Icon, iconOr, useTheme } from '../../ui/index.ts';

/** From the shelf to the mouth. Shorter than a bite. */
export const FLIGHT_MS = 300;
const SIZE = 64;
/** A finger covers what it holds, so the treat rides a little above it. */
const ABOVE = 34;

export interface Carry {
  item: ItemDef | null;
  /** In the hand of somebody, not on its way by itself. */
  held: boolean;
  x: SharedValue<number>;
  y: SharedValue<number>;
  /** 1 = as large as on the shelf, 0 = eaten. */
  size: SharedValue<number>;
  lift(item: ItemDef, at: Spot): void;
  move(at: Spot): void;
  /** Into the mouth. `from` for a treat that was only touched. */
  eat(item: ItemDef, mouth: Spot, from?: Spot): void;
  /** Nobody wanted it there: it goes back to where it was taken. */
  putBack(to: Spot): void;
}

export function useCarry(): Carry {
  const { calm } = useTheme();
  const [{ item, held }, set] = useState<{ item: ItemDef | null; held: boolean }>({ item: null, held: false });
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const size = useSharedValue(0);
  const away = useCallback((): void => set((now) => (now.held ? now : { item: null, held: false })), []);
  return useMemo(() => {
    const over = (finished?: boolean): void => {
      'worklet';
      if (finished) scheduleOnRN(away);
    };
    return {
      item,
      held,
      x,
      y,
      size,
      lift(next, at) {
        set({ item: next, held: true });
        x.value = at.x;
        y.value = at.y - ABOVE;
        size.value = glide(1.2, calm, 'pop');
      },
      move(at) {
        x.value = at.x;
        y.value = at.y - ABOVE;
      },
      eat(next, mouth, from) {
        // calm: nothing flies through the picture, the friend is seen to be happy all the same
        if (calm) return set({ item: null, held: false });
        set({ item: next, held: false });
        if (from) {
          x.value = from.x;
          y.value = from.y;
          size.value = 1;
        }
        const way = { duration: from ? FLIGHT_MS : FLIGHT_MS / 2, easing: Easing.inOut(Easing.quad) };
        x.value = withTiming(mouth.x, way);
        y.value = withTiming(mouth.y, way);
        size.value = withTiming(0.25, { ...way, easing: Easing.in(Easing.quad) }, over);
      },
      putBack(to) {
        set((now) => ({ ...now, held: false }));
        x.value = glide(to.x, calm, 'settle');
        y.value = glide(to.y, calm, 'settle');
        size.value = withTiming(0.9, { duration: 260 }, over);
      },
    };
  }, [item, held, x, y, size, calm, away]);
}

/** Lies over the whole screen and takes no touch. */
export function Carried({ carry }: { carry: Carry }) {
  const { x, y, size, item } = carry;
  const place = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value - SIZE / 2 }, { translateY: y.value - SIZE / 2 }, { scale: size.value }],
  }));
  if (!item) return null;
  return (
    <View style={styles.over} pointerEvents="none" aria-hidden testID="carried">
      <Animated.View style={[styles.treat, place]}>
        <Icon name={iconOr(item.icon, 'treats')} size={SIZE} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  over: { ...StyleSheet.absoluteFill, zIndex: 2 },
  treat: { position: 'absolute', left: 0, top: 0, width: SIZE, height: SIZE },
});
