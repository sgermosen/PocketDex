import { useCallback, useEffect, useRef } from 'react';
import { say, useTheme } from '../../ui/index.ts';

/** Says a text after a touch. The voice goes when the screen goes, and it stops nobody else. */
export function useTelling(): (text: string) => void {
  const { language } = useTheme();
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);
  return useCallback(
    (text) => {
      stop.current = say({ text, language });
    },
    [language],
  );
}
