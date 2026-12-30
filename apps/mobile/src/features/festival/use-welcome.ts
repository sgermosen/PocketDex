import type { EventDef } from '@game/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useArrived } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { inSentences, say, useText, useTheme } from '../../ui/index.ts';
import type { Poster } from './poster.ts';
import { seenOf } from './poster.ts';

/** The screen stands still, now the eye can be led. */
const ARRIVED_MS = 450;
const NEVER = { key: '', value: 0 } as const;

export interface Welcome {
  event: EventDef;
  /** Without it the festival has not begun yet, and nothing unrolls. */
  poster: Poster | undefined;
  /** A present waits on the poster. */
  waits: boolean;
  /** Leads the eye to the present. */
  onWaits: () => void;
}

/**
 * What happens when somebody comes in. In every year the poster unrolls once and paper flies; in calm mode it simply hangs there. Then the eye is
 * led to a present, once and not again after a look at a friend. Whoever wants to hear everything hears what the festival is about.
 */
export function useWelcome({ event, poster, waits, onWaits }: Welcome) {
  const t = useText();
  const { calm, language, readAloud } = useTheme();
  const arrived = useArrived();
  const { key, value } = poster ? seenOf(poster) : NEVER;
  const first = useGame((g) => key !== '' && g.player.flags[key] !== value);
  const [rolled, setRolled] = useState(first && !calm);
  /** Paper flies in front of the poster, and leaves together with it. */
  const [party, setParty] = useState(false);
  const hangs = arrived && !rolled;
  const latest = useRef({ waits, onWaits });
  latest.current = { waits, onWaits };

  useEffect(() => {
    if (!hangs || !first) return;
    if (!calm) setParty(true);
    useGame.getState().run({ type: 'flag', key, value });
  }, [hangs, first, calm, key, value]);
  useEffect(() => () => setParty(false), []);

  const welcomed = useRef(false);
  const { name, tagline } = event;
  useEffect(() => {
    if (!hangs || welcomed.current) return;
    const stop = readAloud
      ? say({
          text: inSentences([name, tagline, latest.current.waits ? t('festival.present') : undefined]),
          language,
        })
      : undefined;
    const timer = setTimeout(() => {
      welcomed.current = true;
      if (latest.current.waits) latest.current.onWaits();
    }, ARRIVED_MS);
    return () => {
      clearTimeout(timer);
      stop?.();
    };
  }, [hangs, name, tagline, readAloud, language, t]);

  const onUnrolled = useCallback(() => setRolled(false), []);
  const onPartyOver = useCallback(() => setParty(false), []);
  return { arrived, rolled, onUnrolled, party, onPartyOver };
}
