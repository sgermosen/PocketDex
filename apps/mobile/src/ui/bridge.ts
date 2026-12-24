/**
 * The only connection between the design system and the phone: sounds, haptics and pictures. App.tsx plugs the real
 * services in; without them every component still works, just silently and with drawn pictures.
 */
import { useSyncExternalStore } from 'react';
import type { AssetService, AssetSource, AudioService, HapticsService } from '../contracts/services.ts';

export interface UiServices {
  audio: Pick<AudioService, 'play' | 'unlock'>;
  haptics: Pick<HapticsService, 'play'>;
  assets: Pick<AssetService, 'image' | 'onChange'>;
}

let services: UiServices | null = null;
let version = 0;
const listeners = new Set<() => void>();
let stopWatching: (() => void) | undefined;

export function connectUi(next: UiServices | null): void {
  stopWatching?.();
  services = next;
  const changed = (): void => {
    version++;
    for (const listener of listeners) listener();
  };
  // pictures arrive with their pack while the screen is already open
  stopWatching = next?.assets.onChange(changed);
  changed();
}
export const uiServices = (): UiServices | null => services;

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Picture by id, for example 'fortling', 'fortling.mist' or 'wick.happy'. null = not on this phone (yet). */
export function usePicture(id: string): AssetSource | null {
  useSyncExternalStore(
    subscribe,
    () => version,
    () => version,
  );
  return services?.assets.image(id) ?? null;
}
