import { useEffect, useRef } from 'react';
import type { StageCue } from '../../contracts/stage.ts';
import { director } from '../director.ts';

/** The set answers to calls of the screen. */
export function useCue(answer: (cue: StageCue) => void): void {
  const latest = useRef(answer);
  useEffect(() => {
    latest.current = answer;
  });
  useEffect(() => director.onCue((cue) => latest.current(cue)), []);
}
