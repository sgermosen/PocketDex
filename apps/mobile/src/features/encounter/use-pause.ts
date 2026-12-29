import { useEffect, useRef } from 'react';

/** Goes on after a while. null = not now, for example while a question is open. */
export function usePause(ms: number | null, onEnd: () => void): void {
  const latest = useRef(onEnd);
  latest.current = onEnd;
  useEffect(() => {
    if (ms === null) return;
    const timer = setTimeout(() => latest.current(), ms);
    return () => clearTimeout(timer);
  }, [ms]);
}
