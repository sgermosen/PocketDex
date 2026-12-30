import { useCallback, useEffect, useRef, useState } from 'react';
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
export function useArrival(painted: boolean, left: boolean) {
  const [arrival, setArrival] = useState<Arrival | null>(null);
  const beat = arrival?.beat;
  /** Known at once and not with the next picture: two fingers can touch two pots in the same moment. */
  const moving = useRef(false);
  useEffect(() => {
    if (beat === 'greets') moving.current = false;
    if (!beat || beat === 'greets') return;
    const next = beat === 'climbs' ? 'seen' : 'greets';
    const timer = setTimeout(
      () => setArrival((now) => now && { ...now, beat: next }),
      beat === 'climbs' ? CLIMBS_MS : HELLO_MS,
    );
    return () => clearTimeout(timer);
  }, [beat]);
  // nobody comes back to a card from an hour ago
  const end = useCallback((): void => {
    moving.current = false;
    setArrival(null);
  }, []);
  useEffect(() => end, [end]);
  // a garden that is left falls asleep a moment later. Whoever turns round before that has said hello as well.
  // A sheet is not a way out: the pot is opened in one, and settings may lie over the celebration
  const wasLeft = useRef(false);
  useEffect(() => {
    if (!left && wasLeft.current) end();
    wasLeft.current = left;
  }, [left, end]);

  const begin = (uid: string, isNew: boolean, tints: [string, string] | undefined): void => {
    moving.current = true;
    if (painted) playFx('burst', tints ? { tints } : {});
    setArrival({ uid, isNew, beat: painted ? 'seen' : 'climbs' });
  };
  /** Somebody is just coming out: whatever a finger hits in the picture meanwhile does not count. */
  const isComing = useCallback((): boolean => moving.current, []);
  return { arrival, begin, end, isComing };
}
