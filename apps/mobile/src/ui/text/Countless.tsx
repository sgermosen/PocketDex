import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../theme/theme.tsx';
import type { WordsProps } from './Words.tsx';
import { Words } from './Words.tsx';

export interface CountlessProps extends Omit<WordsProps, 'children'> {
  value: number;
  /** Writes the number the way the language does; pass t.number. */
  format?: (value: number) => string;
  /** Milliseconds for the way from the old to the new number. */
  time?: number;
}

/** A number that runs to its new value, so that a child sees that something was added. */
export function Countless({ value, format = String, time = 700, ...words }: CountlessProps) {
  const { calm } = useTheme();
  const [shown, setShown] = useState(value);
  const from = useRef(value);

  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    if (calm) {
      from.current = value;
      setShown(value);
      return;
    }
    const began = Date.now();
    let frame = 0;
    const step = (): void => {
      const share = Math.min(1, (Date.now() - began) / time);
      const next = Math.round(start + (value - start) * (1 - (1 - share) ** 3));
      from.current = next;
      setShown(next);
      if (share < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, time, calm]);

  return (
    <Words kind="number" lines={1} {...words} accessibilityLabel={format(value)}>
      {format(shown)}
    </Words>
  );
}
