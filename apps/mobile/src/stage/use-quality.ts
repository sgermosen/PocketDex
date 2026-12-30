/** Quality level for components. The meter changes it at most once, the battery saver whenever a grown-up likes. */
import { useEffect } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import { useDevice } from '../state/index.ts';
import { loop } from './loop.ts';
import type { Quality, QualityLevel } from './quality.ts';
import { createMeter, qualityFor } from './quality.ts';

/** What the phone can do. Screenshots and tests set it by hand. */
export const measured = createStore<{ level: QualityLevel; fixed: boolean }>(() => ({ level: 'normal', fixed: false }));

/**
 * Measures while a set can be seen, until the level fits. Runs once in the life of the app. undisturbed() is asked in every frame:
 * false = models or the map are on their way. full = a set with a lot in it: only there a phone can prove that it is fast enough.
 */
export function useMeter(running: boolean, full: boolean, undisturbed: () => boolean): void {
  const { level, fixed } = useStore(measured);
  useEffect(() => {
    if (!running || fixed) return;
    const meter = createMeter(level);
    return loop.watch((dt) => {
      const better = meter.push(dt, undisturbed(), full);
      if (better === undefined) return;
      measured.setState({ level: better ?? level, fixed: true });
    });
  }, [running, full, fixed, level, undisturbed]);
}

/** Somebody wants it calm: the switch of the game, or the phone, which asks this of every app. */
export function useCalm(): boolean {
  const asked = useReducedMotion();
  return useDevice((state) => state.settings.calmMotion) || asked;
}
export function useQuality(): Quality {
  const level = useStore(measured, (state) => state.level);
  const batterySaver = useDevice((state) => state.settings.batterySaver);
  return qualityFor(level, { batterySaver, calmMotion: useCalm() });
}
/** Lamps, sails and leaves move by themselves, unless somebody wants it calm or the phone has enough to do. */
export function useStillThings(): boolean {
  const calm = useCalm();
  const { level } = useQuality();
  return calm || level === 'low';
}
