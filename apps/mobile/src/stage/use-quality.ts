/**
 * Quality level for components. The meter finds it once and care lowers it on a hot phone; the battery saver counts on top of it, whenever a
 * grown-up or the phone likes.
 */
import { useEffect } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import type { Services } from '../contracts/services.ts';
import { useLowPower } from '../state/battery.ts';
import { useDevice } from '../state/index.ts';
import { loop } from './loop.ts';
import type { Quality, QualityLevel } from './quality.ts';
import { createCare, createMeter, levelFrom, qualityFor } from './quality.ts';

const KEY = 'quality';
type Shelf = Pick<Services, 'local'> & { device: Pick<Services['device'], 'version'> };

export interface Measured {
  level: QualityLevel;
  /** This level was measured, now or at an earlier start: from here on it only goes down. */
  settled: boolean;
  /** Screenshots and tests set it by hand. Nobody measures then, and nothing is remembered. */
  fixed: boolean;
  /** Somebody has looked up the level of the last start. The view of the engine is not made before that. */
  recalled: boolean;
}
export const createMeasured = () =>
  createStore<Measured>(() => ({ level: 'normal', settled: false, fixed: false, recalled: false }));
/** What the phone can do. */
export const measured = createMeasured();

export async function recallLevel({ local, device }: Shelf, store = measured): Promise<void> {
  const level = await local
    .get<unknown>(KEY)
    .then((saved) => levelFrom(saved, device.version))
    .catch(() => null);
  store.setState({ recalled: true, ...(level && !store.getState().fixed ? { level, settled: true } : {}) });
}
export function settleLevel(level: QualityLevel, { local, device }: Shelf, store = measured): void {
  store.setState({ level, settled: true });
  local
    .set(KEY, { version: device.version, level })
    .catch((error: unknown) => console.warn('The level is lost', error));
}

/**
 * Measures while a set can be seen. undisturbed() is asked in every frame: false = models or the map are on their way. full = a set with a lot
 * in it: only there a phone can prove that it is fast enough. While power is saved less is drawn, and that says nothing about the level.
 */
export function useMeter(running: boolean, full: boolean, undisturbed: () => boolean, shelf: Shelf): void {
  const { level, fixed, settled } = useStore(measured);
  const saves = useSavesPower();
  useEffect(() => {
    if (!running || fixed || settled || saves) return;
    const meter = createMeter(level);
    return loop.watch((dt) => {
      const better = meter.push(dt, undisturbed(), full);
      if (better !== undefined) settleLevel(better ?? level, shelf);
    });
  }, [running, full, fixed, settled, saves, level, undisturbed, shelf]);

  const watches = running && full && settled && !fixed && !saves;
  useEffect(() => {
    if (!watches) return;
    const care = careOf(level);
    care.interrupted();
    return loop.watch((dt) => {
      const lower = care.push(dt, undisturbed());
      if (lower) settleLevel(lower, shelf);
    });
  }, [watches, level, undisturbed, shelf]);
}
/** A walk goes from the globe to a meeting and back all the time: the minutes between two looks go on where they stopped. */
let caring: { level: QualityLevel; care: ReturnType<typeof createCare> } | null = null;
function careOf(level: QualityLevel): ReturnType<typeof createCare> {
  if (caring?.level !== level) caring = { level, care: createCare(level) };
  return caring.care;
}

/** Somebody wants it calm: the switch of the game, or the phone, which asks this of every app. */
export function useCalm(): boolean {
  const asked = useReducedMotion();
  return useDevice((state) => state.settings.calmMotion) || asked;
}
/** The same for the battery. */
function useSavesPower(): boolean {
  const asked = useLowPower();
  return useDevice((state) => state.settings.batterySaver) || asked;
}
export function useQuality(): Quality {
  const level = useStore(measured, (state) => state.level);
  return qualityFor(level, { savesPower: useSavesPower(), calmMotion: useCalm() });
}
/** Lamps, sails and leaves move by themselves, unless somebody wants it calm or the phone has enough to do. */
export function useStillThings(): boolean {
  const calm = useCalm();
  const { level } = useQuality();
  return calm || level === 'low';
}
