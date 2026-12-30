import { useEffect, useRef } from 'react';
import type { ScreenId } from '../../contracts/nav.ts';
import { nav } from '../../nav/index.ts';

/** Long enough for somebody who drums, short enough for somebody who has read the new words. */
const JUST_CHANGED_MS = 900;

/** Two fingers in one moment open one thing: the second one touches a page that does not lie in front any more. */
export function onlyOn(screen: ScreenId, action: () => void): () => void {
  return () => {
    if (nav.current === screen) action();
  };
}

/**
 * The big step turns into another one under the finger: the present was opened, the other globe is there. The next taps still
 * belong to the old one. `step` = what the button does now.
 */
export function useOneStep(screen: ScreenId, step: string): (action: () => void) => () => void {
  const now = useRef(step);
  const fresh = useRef(false);
  useEffect(() => {
    if (now.current === step) return;
    now.current = step;
    fresh.current = true;
    const timer = setTimeout(() => {
      fresh.current = false;
    }, JUST_CHANGED_MS);
    return () => {
      clearTimeout(timer);
      fresh.current = false;
    };
  }, [step]);
  return (action) =>
    onlyOn(screen, () => {
      if (!fresh.current) action();
    });
}
