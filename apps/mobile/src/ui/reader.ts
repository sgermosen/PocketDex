import { useSyncExternalStore } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

let on = false;
const listeners = new Set<() => void>();
const remember = (now: boolean): void => {
  on = now;
  for (const tell of listeners) tell();
};
// a browser always says yes
if (Platform.OS !== 'web') {
  void AccessibilityInfo.isScreenReaderEnabled().then(remember);
  AccessibilityInfo.addEventListener('screenReaderChanged', remember);
}

/** Is a screen reader on (VoiceOver, TalkBack)? The phone takes a moment to answer, so it is asked when the app starts: a game has to know it at once. */
export const readerIsOn = (): boolean => on;

const watch = (tell: () => void): (() => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
/** The same for a component: it is drawn anew when somebody switches the reader on or off. */
export const useReader = (): boolean => useSyncExternalStore(watch, readerIsOn, readerIsOn);
