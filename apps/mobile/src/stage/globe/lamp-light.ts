/** The light in the windows and lamps of the globe. While the house sleeps it breathes, and it answers a touch. */
import { useCallback, useEffect, useRef } from 'react';
import { paint } from '../look/materials.ts';
import { loop } from '../loop.ts';
import { useCalm } from '../use-quality.ts';
import { swellAt } from './small-moves.ts';

/** `held` = somebody holds the whole globe. The result makes the light swell once. */
export function useLampLight(dark: boolean, held: boolean): () => void {
  const calm = useCalm();
  const touched = useRef(Number.NEGATIVE_INFINITY);
  useEffect(() => {
    const rest = dark ? 1 : 0.6;
    const show = (light: number): void => paint('lamp', 'stage_lamp', [light, 0, 0, 0]);
    show(rest);
    if (!held) return;
    return loop.onFrame(({ time }) => {
      const breath = dark && !calm ? 0.08 * Math.sin(time * 1.05) : 0;
      show(rest * (1 + breath) + 0.45 * swellAt(time - touched.current));
    });
  }, [dark, held, calm]);
  return useCallback(() => {
    touched.current = loop.frame.time;
  }, []);
}
