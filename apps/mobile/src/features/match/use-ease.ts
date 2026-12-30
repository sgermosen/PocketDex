import { useEffect, useState } from 'react';
import { watchForeground } from '../../state/foreground.ts';
import { say, useReader, useTheme } from '../../ui/index.ts';

/** true = no ring: whoever has big buttons or listens to a screen reader plays with one touch, and nobody waits for it. */
export function useSteady(): boolean {
  const { bigButtons } = useTheme();
  const listens = useReader();
  return bigButtons || listens;
}

/** Whoever has switched the voice on hears what stands here, once. null = nothing at the moment. */
export function useAloud(text: string | null): void {
  const { readAloud, language } = useTheme();
  useEffect(() => (readAloud && text ? say({ text, language }) : undefined), [readAloud, text, language]);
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
