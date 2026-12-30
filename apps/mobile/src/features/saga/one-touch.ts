import { useRef } from 'react';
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
 * The big step turns into another one under the finger: the present was opened, the other globe is there. The taps that come right
 * behind it still belong to the old one. `step` = what the button does now.
 */
export function useOneStep(screen: ScreenId, step: string): (action: () => void) => () => void {
  const done = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  return (action) =>
    onlyOn(screen, () => {
      if (done.current !== null && done.current !== step) return;
      done.current = step;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        done.current = null;
      }, JUST_CHANGED_MS);
      action();
    });
}
