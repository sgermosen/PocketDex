import type { ComponentRef } from 'react';
import { useCallback, useMemo, useRef } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, ScrollView } from 'react-native';
import { SPACE, useTheme } from '../../ui/index.ts';

/**
 * Leads the eye to one card of a list. Only after a touch, or when the list has just been opened: people read it while they
 * walk, and nothing may run away under their eyes.
 */
export function useGuide() {
  const { calm } = useTheme();
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const seen = useRef({ from: 0, height: 0 });
  const places = useRef(new Map<string, { y: number; height: number }>());

  const show = useCallback(
    (id: string | undefined): void => {
      const place = id === undefined ? undefined : places.current.get(id);
      if (!place) return;
      const { from, height } = seen.current;
      const below = place.y + place.height + SPACE.normal - (from + height);
      const above = from + SPACE.normal - place.y;
      if (above <= 0 && below <= 0) return;
      list.current?.scrollTo({ y: Math.max(0, above > 0 ? from - above : from + below), animated: !calm });
    },
    [calm],
  );
  /** For `onLayout` of a direct child of the list. */
  const place = useCallback(
    (id: string) =>
      ({ nativeEvent: { layout } }: LayoutChangeEvent): void => {
        places.current.set(id, layout);
      },
    [],
  );
  const props = useMemo(
    () => ({
      ref: list,
      onLayout: ({ nativeEvent }: LayoutChangeEvent): void => {
        seen.current.height = nativeEvent.layout.height;
      },
      onScroll: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>): void => {
        seen.current.from = nativeEvent.contentOffset.y;
      },
      scrollEventThrottle: 50,
    }),
    [],
  );
  return { props, place, show };
}
