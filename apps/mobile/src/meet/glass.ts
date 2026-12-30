import { useRef } from 'react';
import type { Sized } from '../ui/surfaces/use-size.ts';
import { useSize } from '../ui/surfaces/use-size.ts';
import type { Place } from './pane.ts';
import { placeOf } from './pane.ts';

export interface Glass {
  /** null until the room is known. */
  place: Place | null;
  room: Sized;
  words: Sized;
  buttons: Sized;
}
/** Measures the room, the words and the buttons, and knows where the pane lies between them. */
export function useGlass(): Glass {
  const [free, room] = useSize();
  const [{ height: now }, words] = useSize();
  const [{ height: below }, buttons] = useSize();
  // a shorter sentence is no reason to move the pane under a finger
  const longest = useRef(0);
  longest.current = Math.max(longest.current, now);
  const known = free.height > 0 && longest.current > 0 && below > 0;
  return { place: known ? placeOf(free, longest.current, below) : null, room, words, buttons };
}
