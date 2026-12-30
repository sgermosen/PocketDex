import type { ComponentRef } from 'react';
import { useCallback, useRef } from 'react';
import type { ScrollView, View } from 'react-native';
import { useTheme } from '../theme/theme.tsx';
import { SPACE } from '../theme/tokens.ts';

type Place = ComponentRef<typeof View>;

/** So far from the edges of the window everything is clear. */
const SOFT = SPACE.large;

/**
 * Leads the eye to one card of a list: guide.show(id). Only after a touch, or when the list has just been opened: people read
 * it while they walk, and nothing may run away under their eyes.
 */
export function useGuide() {
  const { calm } = useTheme();
  /** Around the list, the list, and around everything in it. */
  const window = useRef<Place>(null);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const content = useRef<Place>(null);
  const cards = useRef(new Map<string, Place>());

  const card = useCallback(
    (id: string) => (view: Place | null) => {
      if (view) cards.current.set(id, view);
      else cards.current.delete(id);
    },
    [],
  );
  const show = useCallback(
    async (id: string | undefined): Promise<void> => {
      if (id === undefined) return;
      // what was collected just now is another card after the next drawing
      await new Promise(requestAnimationFrame);
      const places = [window.current, content.current, cards.current.get(id)].map(placeOf);
      const [room, all, wanted] = await Promise.all(places);
      if (!room || !all || !wanted) return;
      const above = room.top + SOFT - wanted.top;
      const below = wanted.bottom + SOFT - room.bottom;
      if (above <= 0 && below <= 0) return;
      const now = room.top - all.top;
      // a card that is higher than its window shows the beginning, not the end
      const way = above > 0 ? -above : Math.min(below, -above);
      list.current?.scrollTo({ y: Math.max(0, now + way), animated: !calm });
    },
    [calm],
  );
  return { window, list, content, card, show };
}

/** Where something lies on the screen. */
const placeOf = (view: Place | null | undefined): Promise<{ top: number; bottom: number } | null> =>
  new Promise((tell) => {
    if (view) view.measureInWindow((_x, top, _width, height) => tell({ top, bottom: top + height }));
    else tell(null);
  });
