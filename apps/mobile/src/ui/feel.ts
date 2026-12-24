/** What a touch feels and sounds like. Everything answers, always the same way. */
import type { SoundId } from '@game/sound-factory/ids';
import { uiServices } from './bridge.ts';

const answer = (
  sound: SoundId,
  touch: 'tick' | 'soft' | 'light' | 'medium' | 'success' | 'warning',
  volume?: number,
): void => {
  const services = uiServices();
  if (!services) return;
  services.audio.unlock();
  services.audio.play(sound, volume === undefined ? undefined : { volume });
  services.haptics.play(touch);
};

export const feel = {
  tap: () => answer('ui-tap', 'soft'),
  back: () => answer('ui-back', 'soft'),
  open: () => answer('ui-open', 'soft'),
  close: () => answer('ui-close', 'soft'),
  tab: () => answer('ui-tab', 'light'),
  on: () => answer('ui-toggle-on', 'light'),
  off: () => answer('ui-toggle-off', 'soft'),
  /** One step of a slider or a wheel. */
  step: () => answer('ui-tap', 'tick', 0.35),
  success: () => answer('ui-success', 'success'),
  /** "Not now". Never an angry buzz. */
  softNo: () => answer('ui-soft-no', 'soft'),
  page: () => answer('page-turn', 'soft'),
} as const;
export type Feeling = keyof typeof feel;
