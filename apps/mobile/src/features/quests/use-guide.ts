import type { ComponentRef } from 'react';
import { useCallback, useMemo, useRef } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollView, View } from 'react-native';
import { SPACE, useTheme } from '../../ui/index.ts';

type Place = ComponentRef<typeof View>;

/**
 * Leads the eye to one card of a list: guide.show(id). Only after a touch, or when the list has just been opened. People read
 * it while they walk, and nothing may run away under their eyes.
 */
export function useGuide() {
  const { calm } = useTheme();
  const window = useRef<Place>(null);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const from = useRef(0);
  const cards = useRef(new Map<string, Place>());

  const show = useCallback(
    (id: string | undefined): void => {
      const card = id === undefined ? undefined : cards.current.get(id);
      if (!card) return;
      window.current?.measureInWindow((_, top, __, height) =>
        card.measureInWindow((___, y, ____, cardHeight) => {
          const above = top + SPACE.normal - y;
          const below = y + cardHeight + SPACE.large - (top + height);
          if (above <= 0 && below <= 0) return;
          list.current?.scrollTo({ y: Math.max(0, from.current + (above > 0 ? -above : below)), animated: !calm });
        }),
      );
    },
    [calm],
  );
  const card = useCallback(
    (id: string) => (view: Place | null) => {
      if (view) cards.current.set(id, view);
      else cards.current.delete(id);
    },
    [],
  );
  const scroll = useMemo(
    () => ({
      ref: list,
      onScroll: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>): void => {
        from.current = nativeEvent.contentOffset.y;
      },
      scrollEventThrottle: 50,
    }),
    [],
  );
  return { window, scroll, card, show };
}
