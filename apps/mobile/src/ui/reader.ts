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
