import { useEffect, useRef } from 'react';

export interface ArrowKeys {
  up(): void;
  upEnd(): void;
  down(): void;
  left(): void;
  right(): void;
}

/** Arrow keys of a computer. Not while somebody types. */
export function useArrowKeys(keys: ArrowKeys): void {
  const now = useRef(keys);
  now.current = keys;
  useEffect(() => {
    const names: Record<string, 'up' | 'down' | 'left' | 'right'> = {
      ArrowUp: 'up',
      ArrowDown: 'down',
      ArrowLeft: 'left',
      ArrowRight: 'right',
    };
    const typing = (e: KeyboardEvent): boolean =>
      e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    const down = (e: KeyboardEvent): void => {
      const name = names[e.key];
      if (!name || typing(e)) return;
      e.preventDefault();
      if (!e.repeat || name === 'left' || name === 'right') now.current[name]();
    };
    const up = (e: KeyboardEvent): void => {
      if (e.key === 'ArrowUp' && !typing(e)) now.current.upEnd();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);
}
