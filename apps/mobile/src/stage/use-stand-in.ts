import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { arrivals } from './actors/arrivals.ts';
import { director } from './director.ts';

/** With an open curtain nobody shall look at an empty place. The usual blink between two friends is no empty place. */
const OPEN_MS = 400;
/** Behind the closed one a phone may take its time, but not so long that nothing seems to happen. */
const CLOSED_MS = 2_500;

/**
 * true = none of them has come to the stage, and it takes too long: the screen draws them itself, tells its scene that they are `painted`, and
 * the stage gets them ready behind the picture. false again as soon as the first one stands there. Names come from nameOf().
 * Not for phones without a 3D picture: ask useStageMissing().
 */
export function useStandIn(names: readonly string[]): boolean {
  const visit = useStore(director.store, (state) => state.visit);
  const open = useStore(director.store, ({ phase }) => phase === 'open' || phase === 'opening');
  // in the real room the camera has a cast of its own
  const elsewhere = useStore(director.store, ({ absent, engine }) => absent || engine !== 'stage');
  const here = useStore(arrivals.store, () => arrivals.hasOneOf(names, visit));
  const waits = !elsewhere && !here && names.length > 0;
  const whom = names.join();
  const [late, setLate] = useState<string | null>(null);
  useEffect(() => {
    if (!waits) return setLate(null);
    const timer = setTimeout(() => setLate(whom), open ? OPEN_MS : CLOSED_MS);
    return () => clearTimeout(timer);
  }, [waits, open, whom]);
  return waits && late === whom;
}
