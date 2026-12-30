import { useMemo, useRef } from 'react';
import type { Scrolls } from './SoftEdges.tsx';
import { createSamePlace } from './same-place.ts';

type Tells = Omit<Scrolls, 'scrollEventThrottle'>;

/** A list has one place for each of its messages, and two that want to hear them: <ScrollView {...both(scrolls, same)}>. */
export const both = (scrolls: Scrolls, same: Tells): Scrolls => ({
  ...scrolls,
  onScroll: (event) => {
    scrolls.onScroll(event);
    same.onScroll(event);
  },
  onLayout: (event) => {
    scrolls.onLayout(event);
    same.onLayout(event);
  },
  onContentSizeChange: (width, height) => {
    scrolls.onContentSizeChange(width, height);
    same.onContentSizeChange(width, height);
  },
});

/**
 * Keeps the place in a list when a phone is folded or unfolded. goTo = scrolls there at once. isTyping = somebody types in this list: then the
 * field decides where it stands, and the keyboard that makes the window lower is no part of a fold.
 */
export function useSamePlace(goTo: (y: number) => void, isTyping?: () => boolean): Tells {
  const latest = useRef({ goTo, isTyping });
  latest.current = { goTo, isTyping };
  return useMemo(() => {
    const place = createSamePlace();
    const now = { at: 0, wide: 0, inner: 0, room: 0, length: 0 };
    const look = (change: Partial<typeof now>): void => {
      Object.assign(now, change);
      // before both are known there is no way that it could be a share of
      if (!now.room || !now.length || !now.inner) return;
      const there = place.look(now.at, now, performance.now());
      if (latest.current.isTyping?.()) return place.forget();
      if (there === null) return;
      now.at = there;
      latest.current.goTo(there);
    };
    return {
      onScroll: ({ nativeEvent: { contentOffset, layoutMeasurement, contentSize } }) =>
        look({
          at: contentOffset.y,
          wide: layoutMeasurement.width,
          room: layoutMeasurement.height,
          length: contentSize.height,
        }),
      onLayout: ({ nativeEvent: { layout } }) => look({ wide: layout.width, room: layout.height }),
      onContentSizeChange: (inner, length) => look({ inner, length }),
    };
  }, []);
}
