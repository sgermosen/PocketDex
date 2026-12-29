import { useEffect, useRef } from 'react';
import type { Row, RowInput } from '../models/row.ts';
import { shown } from '../models/row.ts';
import type { Round } from '../round.ts';

export interface RowEvents {
  /** The game shows this one. */
  shows(choice: number): void;
  /** A child has chosen it, and it is the next one. */
  right(choice: number): void;
  /** A child has chosen it, and it is another one's turn. */
  wrong(choice: number): void;
}

/** Tells what happens in a game that shows a row and wants it back, each time exactly once. */
export function useRowEvents({ store }: Round<Row, RowInput>, events: RowEvents): void {
  const latest = useRef(events);
  latest.current = events;
  useEffect(
    () =>
      store.subscribe(({ game }, before) => {
        const now = shown(game);
        if (now && now.place !== shown(before.game)?.place) latest.current.shows(now.choice);
        const { last } = game;
        if (last && last !== before.game.last) latest.current[last.right ? 'right' : 'wrong'](last.choice);
      }),
    [store],
  );
}
