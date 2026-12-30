/** A browser has no screen reader. This one writes down what the game would say to VoiceOver, so that a test can play without looking. */
import { AccessibilityInfo } from 'react-native';
import { pretendReader } from '../ui/reader.ts';

let heard: string[] | null = null;
const nameOf = (place: HTMLElement): string => place.getAttribute('aria-label') ?? place.textContent ?? '';

/** The first call switches the reader on. Each one after it gives what was heard since the last one; "> ..." is where the reader has jumped to. */
export function ears(): string[] {
  if (!heard) {
    AccessibilityInfo.announceForAccessibility = (text) => void heard?.push(text);
    AccessibilityInfo.sendAccessibilityEvent = (place) =>
      void heard?.push(`> ${nameOf(place as unknown as HTMLElement)}`);
    pretendReader();
  }
  const lines = heard ?? [];
  heard = [];
  return lines;
}
