import { useEffect, useMemo } from 'react';
import { services } from '../services/index.ts';

/** The ribbon hums while it grows, higher and higher, and the hand feels every stitch. */
export function useRibbonSound() {
  const sound = useMemo(() => {
    let hum: ReturnType<typeof services.audio.loop> | null = null;
    return {
      /** share 0-1 of the whole line. */
      grow(share: number): void {
        const rate = 1 + Math.min(1, share) / 2;
        if (hum) hum.set({ rate });
        else hum = services.audio.loop('ribbon-draw', { rate, volume: 0.7 });
        services.haptics.play('tick');
      },
      rest(): void {
        hum?.stop();
        hum = null;
      },
    };
  }, []);
  useEffect(() => sound.rest, [sound]);
  return sound;
}
