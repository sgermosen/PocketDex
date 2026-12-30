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

/** Keeps the place in a list when a phone is folded or unfolded. goTo = scrolls there at once. */
export function useSamePlace(goTo: (y: number) => void): Tells {
  const latest = useRef(goTo);
  latest.current = goTo;
  return useMemo(() => {
    const place = createSamePlace();
    const now = { at: 0, wide: 0, inner: 0, room: 0, length: 0 };
    const look = (change: Partial<typeof now>): void => {
      Object.assign(now, change);
      // before both are known there is no way that it could be a share of
      if (!now.room || !now.length || !now.inner) return;
      const there = place.look(now.at, now, performance.now());
      if (there === null) return;
      now.at = there;
      latest.current(there);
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
