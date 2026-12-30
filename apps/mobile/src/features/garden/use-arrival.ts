import { useCallback, useEffect, useState } from 'react';
import { playFx } from '../../fx/index.ts';

/** In the picture somebody climbs out of the pot first, and nobody has to read meanwhile. */
const CLIMBS_MS = 1_200;
/** Whoever drums on "Open" must not say hello before anybody has seen who came. */
const HELLO_MS = 700;

export interface Arrival {
  uid: string;
  isNew: boolean;
  /** climbs = only the picture, seen = its name and its story, greets = and the button. */
  beat: 'climbs' | 'seen' | 'greets';
}

/** The small celebration when a dream pot opens. It ends with a touch, and by itself when the garden is left. */
export function useArrival(painted: boolean) {
  const [arrival, setArrival] = useState<Arrival | null>(null);
  const beat = arrival?.beat;
  useEffect(() => {
    if (!beat || beat === 'greets') return;
    const next = beat === 'climbs' ? 'seen' : 'greets';
    const timer = setTimeout(
      () => setArrival((now) => now && { ...now, beat: next }),
      beat === 'climbs' ? CLIMBS_MS : HELLO_MS,
    );
    return () => clearTimeout(timer);
  }, [beat]);
  // nobody comes back to a card from an hour ago
  useEffect(() => () => setArrival(null), []);

  const begin = (uid: string, isNew: boolean, tints: [string, string] | undefined): void => {
    if (painted) playFx('burst', tints ? { tints } : {});
    setArrival({ uid, isNew, beat: painted ? 'seen' : 'climbs' });
  };
  const end = useCallback(() => setArrival(null), []);
  return { arrival, begin, end };
}
