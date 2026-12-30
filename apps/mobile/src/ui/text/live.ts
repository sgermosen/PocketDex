/**
 * What changes by itself is said to whoever listens to the reader of the phone (VoiceOver, TalkBack). Every phone does its half in another
 * way: Android watches a "live region" and reads what is new in it, an iPhone does not know them and has to be told.
 * Components take <Words accessibilityLiveRegion="polite"> or <Live says={text}>, and never write a live region themselves.
 */
import type { ReactNode } from 'react';
import { isValidElement, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { hasToBeTold } from '../reader.ts';
import { BEGINS_MS, useRoom } from '../surfaces/room.ts';

/** polite = waits until the reader has finished. assertive = instead of what it is saying: only the newest counts, for example the number of a stepper. */
export type How = 'polite' | 'assertive';

/** Tells whoever listens, from the handler of a touch or because of something that nobody can see. */
export function tellListener(text: string, how: How = 'polite'): void {
  if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: how === 'polite' });
  else AccessibilityInfo.announceForAccessibility(text);
}

/** Android tells its reader about a region only when it changes on the glass: after so long the new view surely lies there. */
const LIES_THERE_MS = 100;
/** The title of a page that has just come would cut off whatever is said before it. */
const AFTER_TITLE_MS = BEGINS_MS + 200;

/**
 * Says `text` whenever it is another one. null = nothing there, and whatever comes after it is new. What a screen brings along is not said: the
 * reader begins at its title and finds the rest. What appears later on a screen that stands already is news, and so is its first text.
 * The result belongs into `accessibilityLiveRegion`.
 */
export function useLive(text: string | null, how: How = 'polite'): How | 'none' {
  const { isHeard, stands } = useRoom();
  /** A region that appears together with its text is silent on Android. So it becomes one a moment later. */
  const [late, setLate] = useState(() => Platform.OS === 'android' && !!text && stands?.() === true);
  useEffect(() => {
    if (!late) return;
    const timer = setTimeout(setLate, LIES_THERE_MS, false);
    return () => clearTimeout(timer);
  }, [late]);

  const before = useRef<string | null | undefined>(undefined);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only another text is news
  useEffect(() => {
    const isFirst = before.current === undefined;
    if (before.current === text) return;
    before.current = text;
    if (!hasToBeTold() || !text) return;
    if (isFirst && !stands?.()) return;
    // whatever lies below another page or a question is not talked about
    const news = (wait: How): void => {
      if (isHeard?.() !== false) tellListener(text, wait);
    };
    if (stands?.() !== false) return news(how);
    const timer = setTimeout(news, AFTER_TITLE_MS, 'polite');
    return () => clearTimeout(timer);
  }, [text]);
  return late ? 'none' : how;
}

/** All words in it, also the bold ones and those that lead somewhere. */
export function wordsOf(children: ReactNode): string {
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children)) return children.map(wordsOf).join('');
  return isValidElement<{ children?: ReactNode }>(children) ? wordsOf(children.props.children) : '';
}
