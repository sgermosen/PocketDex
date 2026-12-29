import type { SealId } from '@game/core';
import type { LayoutChangeEvent } from 'react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { READING_WIDTH, SPACE, Speaker, useText, useTheme } from '../ui/index.ts';
import type { placeOf } from './glass.ts';
import { EDGE } from './glass.ts';

/** How long the finished ribbon needs to draw itself together around the friend. */
const CLOSE_MS = 600;

export type RibbonWord = 'draw' | 'more' | 'again' | 'nearly' | 'duet' | 'half' | 'hold' | 'holdDuet';

export interface BoardProps {
  seal: SealId;
  /** null until the room is known, see useGlass(). */
  place: ReturnType<typeof placeOf> | null;
  onRoom(event: LayoutChangeEvent): void;
  onFoot(event: LayoutChangeEvent): void;
  /** Wick says it. */
  word: RibbonWord;
  /** The ribbon is finished: glass, words and buttons go, and it flies to the friend. */
  closing: boolean;
  /** Lines and ribbons, in points of the pane. */
  children: React.ReactNode;
  /** Buttons below the words. */
  foot: React.ReactNode;
  /** Whatever takes the touches on the pane. */
  touch?: (pane: React.ReactElement) => React.ReactElement;
  /** A screen reader cannot follow a line of light: for it the ribbon draws itself. */
  onItself(): void;
}

/** A dark pane in front of the friend, with Wick and the buttons below it. */
export function Board({ seal, place, onRoom, onFoot, word, closing, children, foot, touch, onItself }: BoardProps) {
  const t = useText();
  const { calm } = useTheme();
  const around = useAnimatedStyle(() => ({ opacity: withTiming(closing ? 0 : 1, { duration: 260 }) }));
  const ribbons = useAnimatedStyle(() => {
    const timing = { duration: CLOSE_MS, easing: Easing.in(Easing.cubic) };
    return {
      opacity: withTiming(closing ? 0 : 1, timing),
      transform: [{ scale: withTiming(closing && !calm ? 0.35 : 1, timing) }],
    };
  });
  const pane = place ? (
    <View
      style={{ position: 'absolute', left: place.left, top: place.top, width: place.pane, height: place.pane }}
      collapsable={false}
      pointerEvents={closing ? 'none' : 'auto'}
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('encounter.ribbon.glass', { shape: t(`common.ribbon.${seal}`) })}
      accessibilityActions={[{ name: 'activate', label: t('encounter.ribbon.button.itself') }]}
      onAccessibilityAction={onItself}
      testID="ribbon-glass"
    >
      <Animated.View style={[styles.pane, around]} entering={FadeIn.duration(300)} />
      <Animated.View style={[StyleSheet.absoluteFill, ribbons]} entering={FadeIn.duration(300)}>
        {children}
      </Animated.View>
    </View>
  ) : null;
  return (
    <View style={StyleSheet.absoluteFill} onLayout={onRoom} pointerEvents="box-none" testID="ribbon-board">
      {pane && touch ? touch(pane) : pane}
      <Animated.View style={[styles.foot, around]} onLayout={onFoot} pointerEvents={closing ? 'none' : 'box-none'}>
        <Speaker text={t(`encounter.ribbon.${word}`)} size={60} />
        <View style={styles.buttons} pointerEvents="box-none">
          {foot}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  pane: {
    ...StyleSheet.absoluteFill,
    borderRadius: EDGE + 24,
    borderWidth: 2,
    borderColor: 'rgba(255,250,240,0.42)',
    backgroundColor: 'rgba(38,28,72,0.42)',
    boxShadow: 'inset 0px 0px 42px rgba(24,16,54,0.5), inset 2px 3px 0px rgba(255,255,255,0.18)',
  },
  foot: {
    position: 'absolute',
    bottom: 0,
    alignSelf: 'center',
    width: '100%',
    maxWidth: READING_WIDTH,
    paddingHorizontal: SPACE.normal,
    gap: SPACE.small,
  },
  buttons: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.large },
});
