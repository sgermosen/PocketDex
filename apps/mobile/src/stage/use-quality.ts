/** Quality level for components. The meter changes it at most once, the battery saver whenever a grown-up likes. */
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import { useDevice } from '../state/index.ts';
import type { Quality, QualityLevel } from './quality.ts';
import { qualityFor } from './quality.ts';

/** What the phone can do. Screenshots and tests set it by hand. */
export const measured = createStore<{ level: QualityLevel; fixed: boolean }>(() => ({ level: 'normal', fixed: false }));

export function useQuality(): Quality {
  const level = useStore(measured, (state) => state.level);
  const batterySaver = useDevice((state) => state.settings.batterySaver);
  const calmMotion = useDevice((state) => state.settings.calmMotion);
  return qualityFor(level, { batterySaver, calmMotion });
}
export const useCalm = (): boolean => useDevice((state) => state.settings.calmMotion);
