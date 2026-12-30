import type { GameEvent } from '@game/core';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useGame } from '../../state/index.ts';
import { feel, inSentences, rewardOf, useText } from '../../ui/index.ts';

/** Every present has its moment. */
const MOMENT_MS = 1_100;
/** A small or a trembling finger touches twice. The second touch belongs to the first, and never takes the next present. */
const TWICE_MS = 400;

/**
 * Collects the present of one task: one touch, one task.
 * @param after The moment is over, the next one may show itself.
 */
export function useFetching(after: () => void) {
  const t = useText();
  /** The task whose present was collected just now. */
  const [fetched, setFetched] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      setFetched(null);
    },
    [],
  );

  function tell(events: readonly GameEvent[]): void {
    const { content } = useGame.getState();
    const presents = events.flatMap((event) => (event.type === 'quest.claimed' ? event.grants : []));
    AccessibilityInfo.announceForAccessibility(
      inSentences([t('common.button.done'), t.list(presents.map((grant) => rewardOf(grant, content, t).label))]),
    );
  }

  const touched = useRef(false);
  function fetch(id: string): void {
    if (touched.current) return;
    touched.current = true;
    setTimeout(() => {
      touched.current = false;
    }, TWICE_MS);
    const result = useGame.getState().run({ type: 'quest.claim', id });
    // the festival has ended while the poster was open. What was full has arrived by itself, and the poster shows the new day already
    if (!result.ok) return feel.softNo();
    tell(result.events);
    setFetched(id);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setFetched(null);
      after();
    }, MOMENT_MS);
  }

  return { fetched, fetch };
}
