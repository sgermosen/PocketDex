import type { SealId } from '@game/core';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { doubleTap, READING_WIDTH, SPACE, Speaker, useText, useTheme } from '../ui/index.ts';
import { EDGE } from './edge.ts';
import type { Glass } from './glass.ts';

/** How long the finished ribbon needs to draw itself together around the friend. */
const CLOSE_MS = 600;

export type RibbonWord = 'draw' | 'more' | 'again' | 'nearly' | 'duet' | 'half' | 'hold' | 'holdDuet';

export interface BoardProps {
  seal: SealId;
  glass: Glass;
  /** Wick says it. */
  word: RibbonWord;
  /** The ribbon is finished: pane, words and buttons go, and it flies to the friend. */
  closing: boolean;
  /** Lines and ribbons, in points of the pane. */
  children: React.ReactNode;
  buttons: React.ReactNode;
  /** Whatever takes the touches on the pane. */
  touch?: (pane: React.ReactElement) => React.ReactElement;
  /** A screen reader cannot follow a line of light: for it the ribbon draws itself. */
  onItself(): void;
}

/** A dark pane in front of the friend, Wick above it and the buttons below. */
export function Board({ seal, glass, word, closing, children, buttons, touch, onItself }: BoardProps) {
  const t = useText();
  const { calm } = useTheme();
  const { place } = glass;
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
      style={[styles.glass, { left: place.left, top: place.top, width: place.pane, height: place.pane }]}
      collapsable={false}
      pointerEvents={closing ? 'none' : 'auto'}
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('encounter.ribbon.glass', { shape: t(`common.ribbon.${seal}`) })}
      {...doubleTap(onItself, t('encounter.ribbon.button.itself'))}
      testID="ribbon-glass"
    >
      <Animated.View style={StyleSheet.absoluteFill} entering={FadeIn.duration(300)}>
        <Animated.View style={[styles.pane, around]} />
        <Animated.View style={[StyleSheet.absoluteFill, ribbons]}>{children}</Animated.View>
      </Animated.View>
    </View>
  ) : null;
  return (
    <View
      {...glass.room}
      style={StyleSheet.absoluteFill}
      pointerEvents="box-none"
      aria-hidden={closing}
      testID="ribbon-board"
    >
      {pane && touch ? touch(pane) : pane}
      <Animated.View
        style={[styles.words, { height: place ? place.top - SPACE.small : undefined }, around]}
        pointerEvents={closing ? 'none' : 'box-none'}
      >
        <View {...glass.words} style={styles.line} pointerEvents="box-none">
          <Speaker text={t(`encounter.ribbon.${word}`)} size={60} />
        </View>
      </Animated.View>
      <Animated.View
        {...glass.buttons}
        style={[styles.buttons, { top: place ? place.top + place.pane + SPACE.medium : 0 }, around]}
        pointerEvents={closing ? 'none' : 'box-none'}
      >
        {buttons}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // the glove that shows the way hangs over the edge, and no button cuts it off
  glass: { position: 'absolute', zIndex: 1 },
  pane: {
    ...StyleSheet.absoluteFill,
    borderRadius: EDGE + 24,
    borderWidth: 2,
    borderColor: 'rgba(255,250,240,0.42)',
    backgroundColor: 'rgba(38,28,72,0.42)',
    boxShadow: 'inset 0px 0px 42px rgba(24,16,54,0.5), inset 2px 3px 0px rgba(255,255,255,0.18)',
  },
  // Wick stands on the upper edge of the pane, and a longer sentence grows away from it
  words: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'flex-end' },
  line: { width: '100%', maxWidth: READING_WIDTH, paddingHorizontal: SPACE.normal },
  buttons: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.large,
  },
});
