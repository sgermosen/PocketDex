/** Quality level for components. The meter changes it at most once, the battery saver whenever a grown-up likes. */
import { useEffect } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import { useDevice } from '../state/index.ts';
import { loop } from './loop.ts';
import type { Quality, QualityLevel } from './quality.ts';
import { createMeter, qualityFor } from './quality.ts';

/** What the phone can do. Screenshots and tests set it by hand. */
export const measured = createStore<{ level: QualityLevel; fixed: boolean }>(() => ({ level: 'normal', fixed: false }));

/** Measures while a set with a lot in it can be seen, until the level fits. Runs once in the life of the app. */
export function useMeter(running: boolean): void {
  const { level, fixed } = useStore(measured);
  useEffect(() => {
    if (!running || fixed) return;
    const meter = createMeter(level);
    return loop.watch((dt) => {
      const better = meter.push(dt);
      if (better === undefined) return;
      measured.setState({ level: better ?? level, fixed: true });
    });
  }, [running, fixed, level]);
}

export function useQuality(): Quality {
  const level = useStore(measured, (state) => state.level);
  const batterySaver = useDevice((state) => state.settings.batterySaver);
  const calmMotion = useDevice((state) => state.settings.calmMotion);
  return qualityFor(level, { batterySaver, calmMotion });
}
export const useCalm = (): boolean => useDevice((state) => state.settings.calmMotion);
