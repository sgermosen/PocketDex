import type { ComponentRef, RefObject } from 'react';
import { useEffect, useSyncExternalStore } from 'react';
import type { Text, View } from 'react-native';
import { AccessibilityInfo, Platform } from 'react-native';
import { BEGINS_MS } from './surfaces/room.ts';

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

let pretended = false;
/** Only an iPhone has to be told what is new (text/live.ts), and a browser that plays by ear in a test. */
export const hasToBeTold = (): boolean => Platform.OS === 'ios' || pretended;
/** From now on a browser behaves like an iPhone with VoiceOver. Only for tests, see debug/ears.ts. */
export function pretendReader(): void {
  pretended = true;
  remember(true);
}

const watch = (tell: () => void): (() => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
/** The same for a component: it is drawn anew when somebody switches the reader on or off. */
export const useReader = (): boolean => useSyncExternalStore(watch, readerIsOn, readerIsOn);

/** Lets the reader begin here instead of somewhere on what was there before. */
export function readFrom(target: ComponentRef<typeof Text> | ComponentRef<typeof View> | null): void {
  if (target && on) AccessibilityInfo.sendAccessibilityEvent(target, 'focus');
}
/** For a question that opens above everything else: the reader begins at its title. Otherwise it stays on what lies below, and nobody hears that something was asked. */
export function useReadFrom(title: RefObject<ComponentRef<typeof Text> | null>, open = true): void {
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => readFrom(title.current), BEGINS_MS);
    return () => clearTimeout(timer);
  }, [title, open]);
}
