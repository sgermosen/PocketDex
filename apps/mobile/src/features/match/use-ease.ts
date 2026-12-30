import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { watchForeground } from '../../state/foreground.ts';
import { useTheme } from '../../ui/index.ts';

/** true = no ring: whoever has big buttons or listens to a screen reader plays with one touch, and nobody waits for it. */
export function useSteady(): boolean {
  const { bigButtons } = useTheme();
  const [listens, setListens] = useState(false);
  useEffect(() => {
    // a browser always says yes
    if (Platform.OS === 'web') return;
    void AccessibilityInfo.isScreenReaderEnabled().then(setListens);
    const watching = AccessibilityInfo.addEventListener('screenReaderChanged', setListens);
    return () => watching.remove();
  }, []);
  return bigButtons || listens;
}

/** false while the app is away. */
export function useForeground(): boolean {
  const [here, setHere] = useState(true);
  useEffect(() => watchForeground(setHere), []);
  return here;
}

/** So long somebody may look at the toys before one of them hops. */
const HINT_MS = 8_000;
/** The youngest see it as soon as the toys are there. */
const AT_ONCE_MS = 500;

/** Is it time for the hint? Every turn begins anew. */
export function useHint(turn: number, on: boolean, little: boolean): boolean {
  const [shown, setShown] = useState(-1);
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => setShown(turn), little ? AT_ONCE_MS : HINT_MS);
    return () => clearTimeout(timer);
  }, [turn, on, little]);
  return on && shown === turn;
}
