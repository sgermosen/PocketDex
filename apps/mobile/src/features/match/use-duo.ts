import { useCallback, useRef, useState } from 'react';
import { useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import type { StageCue } from '../../contracts/stage.ts';
import { playFx } from '../../fx/index.ts';
import { useTheme } from '../../ui/index.ts';
import { guestKey, TRAVEL_MS } from './beats.ts';

type Side = 'own' | 'foe';
export type Cheer = Extract<StageCue, { cue: 'cheer' }> & { id: number };
/** From the cue until the first ring leaves, as on the stage. */
export const BREATH_MS = 180;

/** Moves of the two stickers for a phone without the 3D picture. They understand the same cues and take the same time. */
export function useDuo() {
  const { calm } = useTheme();
  const [cheer, setCheer] = useState<Cheer | null>(null);
  /** The key of the guest who is on the way out. */
  const [leaves, setLeaves] = useState<string | null>(null);
  const hop = { own: useSharedValue(0), foe: useSharedValue(0) };
  const push = { own: useSharedValue(0), foe: useSharedValue(0) };
  /** Counts how often somebody was glad, by key of the stage: also those who only wait. */
  const [glad, setGlad] = useState<Record<string, number>>({});
  const spin = useSharedValue(0);
  const next = useRef(1);
  const moves = useRef({ hop, push });

  const play = useCallback(
    (cue: StageCue): void => {
      const { hop, push } = moves.current;
      const jump = (side: Side, height: number, times = 1): void => {
        if (calm) return;
        hop[side].value = withRepeat(
          withSequence(withTiming(height, { duration: 150 }), withSpring(0, { damping: 10, stiffness: 280 })),
          times,
        );
      };
      if (cue.cue === 'cheer') {
        setCheer({ ...cue, id: next.current++ });
        jump(cue.side, 26);
        // the cheer arrives like a warm wind: whoever gets it leans back and holds on, nobody falls over
        push[cue.side === 'own' ? 'foe' : 'own'].value = withDelay(
          TRAVEL_MS,
          withSequence(
            withTiming(0.4 + 0.6 * cue.power, { duration: calm ? 260 : 110 }),
            withSpring(0, { damping: 9, stiffness: 150 }),
          ),
        );
      } else if (cue.cue === 'trick') {
        jump('own', 44);
        if (!calm) spin.value = withSequence(withTiming(1, { duration: 620 }), withTiming(0, { duration: 0 }));
      } else if (cue.cue === 'clip') {
        setGlad((before) => ({ ...before, [cue.key]: (before[cue.key] ?? 0) + 1 }));
        if (cue.key.startsWith(guestKey(''))) jump('foe', 22, 2);
      } else if (cue.cue === 'hearts') {
        playFx('hearts');
        jump('own', 24);
      } else if (cue.cue === 'confetti') {
        playFx('confetti');
        jump('own', 34, 3);
      } else if (cue.cue === 'leave') setLeaves(cue.key);
    },
    [calm, spin],
  );
  return { play, cheer, leaves, glad, hop, push, spin };
}
