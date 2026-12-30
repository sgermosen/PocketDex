import { useEffect, useState } from 'react';
import { cameraNow } from '../camera/now.ts';
import { loop } from '../loop.ts';

/**
 * How large one radius of the glass is for the engine right now. The world shrinks while the camera flies away, and everything in it with it,
 * but not how far a lamp shines and how wide a shadow falls. `step` = share by which it may be wrong: then not every frame brings a new one.
 */
export function useUnit(glass: number, step: number): number {
  const [unit, setUnit] = useState(() => glass * cameraNow.scale);
  useEffect(
    () =>
      loop.onFrame(() => {
        const now = glass * cameraNow.scale;
        setUnit((old) => (Math.abs(now / old - 1) < step ? old : now));
      }),
    [glass, step],
  );
  return unit;
}
