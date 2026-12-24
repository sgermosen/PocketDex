/** Plays the answers of reactions.ts. Connected once by App.tsx. */
import type { GameEvent } from '@game/core';
import { createTranslator } from '@game/i18n';
import { useEffect } from 'react';
import type { ScreenId } from '../contracts/nav.ts';
import { nav, navStore } from '../nav/nav.ts';
import { services } from '../services/index.ts';
import { useDevice, useGame } from '../state/index.ts';
import { flyRewards } from '../ui/shell/flights.ts';
import { toast } from '../ui/shell/toasts.ts';
import { playFx } from './FxHost.tsx';
import type { Scene } from './reactions.ts';
import { answerTo } from './reactions.ts';

/** Here the picture tells everything, second by second. What else has happened is told when they are over. */
export const UNDISTURBED: ReadonlySet<ScreenId> = new Set(['welcome', 'handshake', 'encounter', 'campfire', 'glowUp', 'match', 'coop', 'story', 'photo']);
/** Another picture first, then the news. */
const LATER_MS = 700;
const SECOND_SOUND_MS = 170;
/** Several Lights in a row climb a scale, like steps. */
const ROW_MS = 5_000;

const scene = (): Scene => {
  const { content, player } = useGame.getState();
  return { content, player, t: createTranslator(useDevice.getState().locale), screen: nav.current, open: nav.push, go: nav.reset };
};

let row = { at: 0, step: 0 };
function stepOf(now: number): number {
  row = now - row.at < ROW_MS ? { at: now, step: row.step + 1 } : { at: now, step: 0 };
  return row.step;
}

function tell(events: readonly GameEvent[]): void {
  const { sounds, touch, notes, fx } = answerTo(events, scene());
  sounds.forEach(({ id, volume }, i) => {
    const step = id === 'light-gained' ? { step: stepOf(Date.now()) } : {};
    setTimeout(() => services.audio.play(id, { volume, ...step }), i * SECOND_SOUND_MS);
  });
  if (touch) services.haptics.play(touch);
  for (const note of notes) toast(note);
  if (fx) playFx(fx);
}

export function useReactions(): void {
  useEffect(() => {
    let kept: GameEvent[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stopEvents = useGame.getState().onEvents((events) => {
      // rewards may take off at once: they wait by themselves until the HUD is there
      void flyRewards(answerTo(events, scene()).fly);
      if (UNDISTURBED.has(nav.current)) kept.push(...events);
      else tell(events);
    });
    const stopScreens = navStore.subscribe(() => {
      clearTimeout(timer);
      if (!kept.length || UNDISTURBED.has(nav.current)) return;
      timer = setTimeout(() => {
        const events = kept;
        kept = [];
        tell(events);
      }, LATER_MS);
    });
    return () => {
      stopEvents();
      stopScreens();
      clearTimeout(timer);
    };
  }, []);
}
