import { useMemo, useRef } from 'react';
import type { Scrolls } from './SoftEdges.tsx';
import { createSamePlace } from './same-place.ts';

/** Keeps the place in a list when a phone is folded or unfolded. `scrolls` belongs to the list, after its own ones: see ScrollWindow. */
export function useSamePlace(goTo: (y: number) => void): Omit<Scrolls, 'scrollEventThrottle'> {
  const latest = useRef(goTo);
  latest.current = goTo;
  return useMemo(() => {
    const place = createSamePlace();
    const now = { at: 0, wide: 0, room: 0, length: 0 };
    const look = (change: Partial<typeof now>): void => {
      Object.assign(now, change);
      // before both are known there is no way that it could be a share of
      if (!now.room || !now.length) return;
      const there = place.look(now.at, now, performance.now());
      if (there === null) return;
      now.at = there;
      latest.current(there);
    };
    return {
      onScroll: ({ nativeEvent: { contentOffset, layoutMeasurement, contentSize } }) =>
        look({
          at: contentOffset.y,
          wide: contentSize.width,
          room: layoutMeasurement.height,
          length: contentSize.height,
        }),
      onLayout: ({ nativeEvent: { layout } }) => look({ wide: layout.width, room: layout.height }),
      onContentSizeChange: (wide, length) => look({ wide, length }),
    };
  }, []);
}
