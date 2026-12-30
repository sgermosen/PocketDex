import type { ComponentRef } from 'react';
import { Children, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollView } from 'react-native';
import { StyleSheet, View } from 'react-native';
import { IconButton } from '../controls/IconButton.tsx';
import { feel } from '../feel.ts';
import { useText } from '../text/useText.ts';
import { colours } from '../theme/colours.ts';
import { useTheme } from '../theme/theme.tsx';
import { SPACE } from '../theme/tokens.ts';
import { cardInFront } from './card-in-front.ts';
import { Scroller } from './Scroller.tsx';

type Moved = NativeSyntheticEvent<NativeScrollEvent>;
/** Two pictures of the phone. Android fires a timer only after it has drawn what waited before it, however busy it is. */
const DRAWN_MS = 50;

export interface SwiperProps {
  /** One child per card. */
  children: React.ReactNode;
  /** Another card is in the middle now. */
  onCard?: (index: number) => void;
  /** Space between the card and the edge of the screen. */
  edge?: number;
}

/**
 * Cards that lie next to each other. They move with a finger, and with two arrows for everybody who does not swipe. All of them
 * stand on the same line. Where the room is too low they get smaller, never the arrows: a card with `flexShrink: 1` can scroll inside.
 */
export function Swiper({ children, onCard, edge = SPACE.normal }: SwiperProps) {
  const t = useText();
  const { calm, accent } = useTheme();
  const cards = Children.toArray(children);
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const last = cards.length - 1;
  /** Many dots on a small phone would push the arrows to the very edge of the screen. */
  const tight = cards.length > 6 && width > 0 && width < 360;

  const go = (to: number): void => {
    feel.page();
    scroller.current?.scrollTo({ x: to * width, animated: !calm });
  };
  const settle = ({ nativeEvent: { contentOffset, layoutMeasurement, contentSize } }: Moved): void => {
    const row = { at: contentOffset.x, window: layoutMeasurement.width, inner: contentSize.width };
    const next = cardInFront(row, width, cards.length);
    if (next !== null && next !== index) setIndex(next);
  };
  const latest = useRef({ onCard, x: 0 });
  latest.current = { onCard, x: index * width };
  useEffect(() => latest.current.onCard?.(index), [index]);
  // a screen that was asleep comes back to the card that it has left. A phone that was unfolded has wider cards, and stays between two of them
  // biome-ignore lint/correctness/useExhaustiveDependencies: another width is another place of the same card
  useLayoutEffect(() => {
    const goBack = (): void => scroller.current?.scrollTo({ x: latest.current.x, animated: false });
    goBack();
    // Android does what it is told before it gives the cards their new width, and so comes only as far as the old row reaches
    const again = setTimeout(goBack, DRAWN_MS);
    return () => clearTimeout(again);
  }, [width]);

  return (
    <View style={styles.box}>
      <Scroller
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={settle}
        // a sleeping screen has no width, but its cards stay what they are
        onLayout={({ nativeEvent: { layout } }) => setWidth((old) => layout.width || old)}
        style={styles.scroller}
      >
        {cards.map((card, i) => (
          <View
            key={i}
            style={[styles.card, { width, paddingHorizontal: edge }]}
            // a screen reader reads the card in the middle and finds the next one with the arrow
            aria-hidden={i !== index}
            importantForAccessibility={i === index ? 'auto' : 'no-hide-descendants'}
          >
            {width ? card : null}
          </View>
        ))}
      </Scroller>
      <View style={[styles.foot, tight && styles.tight]}>
        <IconButton
          icon="sign-back"
          label={t('common.card.before')}
          disabled={index === 0}
          feeling={null}
          onPress={() => go(index - 1)}
          testID="card-back"
        />
        <View
          style={styles.dots}
          accessible
          accessibilityLabel={t('common.progress', { have: index + 1, need: cards.length })}
        >
          {cards.map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                i === index && styles.now,
                { backgroundColor: i === index ? accent.face : colours.paperLight },
              ]}
            />
          ))}
        </View>
        <IconButton
          icon="sign-next"
          label={t('common.card.next')}
          disabled={index === last}
          feeling={null}
          onPress={() => go(index + 1)}
          testID="card-next"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexShrink: 1, width: '100%', gap: SPACE.small },
  scroller: { flexGrow: 0, flexShrink: 1 },
  card: { flexGrow: 1, flexShrink: 1, justifyContent: 'flex-end', paddingBottom: SPACE.small },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.large },
  tight: { gap: SPACE.medium },
  dots: { flexDirection: 'row', alignItems: 'center', gap: SPACE.small, minHeight: 24 },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: 'rgba(43,37,64,0.35)' },
  now: { width: 16, height: 16, borderRadius: 8 },
});
