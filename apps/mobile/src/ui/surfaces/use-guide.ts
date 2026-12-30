import type { ComponentRef } from 'react';
import { useCallback, useRef } from 'react';
import type { ScrollView, View } from 'react-native';
import { useTheme } from '../theme/theme.tsx';
import { SPACE } from '../theme/tokens.ts';

type Place = ComponentRef<typeof View>;

/** So far from the edges of the window everything is clear. */
const SOFT = SPACE.large;
/** After a fold a list holds its place for half a second whenever something in it gets another size (same-place.ts), such as a card that has just opened. */
const HELD_MS = 650;
const NEAR = 2;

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
  /** Answers from where it has led, or null = there was nothing to do. from = only when the list is still there. */
  const lead = useCallback(
    async (id: string, from?: number): Promise<number | null> => {
      const places = [window.current, content.current, cards.current.get(id)].map(placeOf);
      const [room, all, wanted] = await Promise.all(places);
      if (!room || !all || !wanted) return null;
      const above = room.top + SOFT - wanted.top;
      const below = wanted.bottom + SOFT - room.bottom;
      if (above <= 0 && below <= 0) return null;
      const now = room.top - all.top;
      if (from !== undefined && Math.abs(now - from) > NEAR) return null;
      // a card that is higher than its window shows the beginning, not the end
      const way = above > 0 ? -above : Math.min(below, -above);
      if (Math.abs(way) <= NEAR) return null;
      list.current?.scrollTo({ y: Math.max(0, now + way), animated: !calm });
      return now;
    },
    [calm],
  );
  const wishes = useRef(0);
  const show = useCallback(
    async (id: string | undefined): Promise<void> => {
      if (id === undefined) return;
      wishes.current += 1;
      const wish = wishes.current;
      // what was collected just now is another card after the next drawing
      await new Promise(requestAnimationFrame);
      const from = await lead(id);
      if (from === null) return;
      await new Promise((done) => setTimeout(done, HELD_MS));
      // nothing has moved: the list was held. A finger or another touch since then knows better
      if (wish === wishes.current) await lead(id, from);
    },
    [lead],
  );
  return { window, list, content, card, show };
}

/** Where something lies on the screen. */
const placeOf = (view: Place | null | undefined): Promise<{ top: number; bottom: number } | null> =>
  new Promise((tell) => {
    if (view) view.measureInWindow((_x, top, _width, height) => tell({ top, bottom: top + height }));
    else tell(null);
  });
