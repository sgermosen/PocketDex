import type { GameEvent } from '@game/core';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useGame } from '../../state/index.ts';
import { ask, feel, GoalPatch, inSentences, rewardOf, useText } from '../../ui/index.ts';
import type { Entry } from './board.ts';

/** Every reward has its moment, a full button card has a longer one. */
const MOMENT_MS = { one: 1_000, full: 1_900 } as const;
export type Moment = keyof typeof MOMENT_MS;
/** A small or a trembling finger touches twice. The second touch belongs to the first and never takes the next quest. */
const TWICE_MS = 400;

/**
 * What a touch does on the board. Every touch asks the rules and then shows what they say: a swap may put up more than one
 * new quest, and hand over a present that was forgotten.
 * @param after The moment is over, the next one may ring.
 */
export function useCollecting(after: () => void) {
  const t = useText();
  const content = useGame((g) => g.content);
  const [moment, setMoment] = useState<Moment | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      setMoment(null);
    },
    [],
  );

  function celebrate(events: readonly GameEvent[]): void {
    const claimed = events.filter((event) => event.type === 'quest.claimed');
    if (!claimed.length) return;
    const presents = claimed.flatMap(({ grants, bonus }) => [...grants, ...(bonus ?? [])]);
    AccessibilityInfo.announceForAccessibility(
      inSentences([t('common.button.done'), t.list(presents.map((grant) => rewardOf(grant, content, t).label))]),
    );
    const now = claimed.some(({ bonus }) => bonus) ? 'full' : 'one';
    setMoment(now);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setMoment(null);
      after();
    }, MOMENT_MS[now]);
  }

  const touched = useRef(false);
  function isSecondTouch(): boolean {
    if (touched.current) return true;
    touched.current = true;
    setTimeout(() => {
      touched.current = false;
    }, TWICE_MS);
    return false;
  }

  /** True: this touch was meant for this quest. */
  function collect({ quest }: Entry): boolean {
    if (isSecondTouch()) return false;
    const result = useGame.getState().run({ type: 'quest.claim', id: quest.id });
    if (result.ok) celebrate(result.events);
    // the board has changed under the finger, and shows it already
    else feel.softNo();
    return true;
  }

  async function swap({ quest, state }: Entry): Promise<void> {
    if (isSecondTouch()) return;
    if (state.progress > 0) {
      feel.tap();
      const sure = await ask({
        title: t('quests.swap.title'),
        text: t('quests.swap.text'),
        picture: <GoalPatch goal={state.objective} content={content} size={96} />,
        yes: { label: t('quests.swap.yes'), icon: 'sign-swap' },
        no: true,
      });
      if (!sure) return;
    }
    const result = useGame.getState().run({ type: 'quest.swap', id: quest.id });
    if (!result.ok) return feel.softNo();
    feel.page();
    celebrate(result.events);
  }

  return { moment, collect, swap };
}
