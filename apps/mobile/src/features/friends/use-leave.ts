import { useCallback, useRef } from 'react';
import { nav, useInFront } from '../../nav/index.ts';

/** Closes the tray around it and nothing else: the answer of the server may come when somebody has closed it already, and the page below stays. */
export function useLeave(): () => void {
  const inFront = useInFront();
  const front = useRef(inFront);
  front.current = inFront;
  return useCallback(() => {
    if (front.current) nav.back();
  }, []);
}
