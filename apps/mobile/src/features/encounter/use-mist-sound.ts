import { useEffect, useRef } from 'react';
import { services } from '../../services/index.ts';

/** The Mist breathes. The less of it is left, the quieter it is. */
export function useMistSound(mist: number, on: boolean): void {
  const loop = useRef<ReturnType<typeof services.audio.loop> | null>(null);
  const volume = useRef(mist);
  volume.current = mist * 0.8;
  useEffect(() => {
    if (!on) return;
    const sound = services.audio.loop('mist-loop', { volume: volume.current });
    loop.current = sound;
    return () => {
      loop.current = null;
      sound.stop();
    };
  }, [on]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the volume is read from the reference
  useEffect(() => loop.current?.set({ volume: volume.current }), [mist]);
}
