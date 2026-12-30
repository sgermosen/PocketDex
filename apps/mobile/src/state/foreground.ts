/**
 * Is the app in front? On an iPhone a permission question, the control centre or the sheet of the store do not count as leaving. On Android they do:
 * every page of the system or of another app pushes this one into the background.
 */
import { AppState } from 'react-native';
import type { Unsubscribe } from '../contracts/services.ts';

export function watchForeground(listener: (inFront: boolean) => void): Unsubscribe {
  let inFront = AppState.currentState !== 'background';
  const watching = AppState.addEventListener('change', (state) => {
    const next = state !== 'background';
    if (next === inFront) return;
    inFront = next;
    listener(next);
  });
  return () => watching.remove();
}

/** Once the app is in front and everybody who watches has heard of it. A phone tells the app about a link a moment before that. */
export function whenInFront(): Promise<void> {
  if (AppState.currentState !== 'background') return Promise.resolve();
  return new Promise((resolve) => {
    const stop = watchForeground((inFront) => {
      if (!inFront) return;
      stop();
      resolve();
    });
  });
}
