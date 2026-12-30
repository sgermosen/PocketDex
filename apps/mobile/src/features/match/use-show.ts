import { useCallback, useEffect, useRef, useState } from 'react';
import type { Beat, Say, View } from './beats.ts';

/** Long enough for five words, and gone before they are in the way. */
const WORDS_MS = 1_900;

interface Show {
  view: View;
  /** The first one is running. Empty = the table waits for somebody. */
  beats: readonly Beat[];
  /** Somebody has touched the picture: the rest goes twice as fast. */
  fast: boolean;
}

/**
 * Plays one beat after the other. `tell` hears each of them once, when it begins: cue, sound and tick in the hand. runs = false holds it,
 * for example behind a question: the beat goes on where it was.
 */
export function useShow(first: () => View, tell: (beat: Beat) => void, runs: boolean) {
  const [show, setShow] = useState<Show>(() => ({ view: first(), beats: [], fast: false }));
  const [words, setWords] = useState<Say | null>(null);
  const latest = useRef(tell);
  latest.current = tell;
  const told = useRef<Beat | null>(null);
  /** What the running beat still has to go, in its own time. */
  const left = useRef(0);

  const [beat] = show.beats;
  const { fast } = show;
  useEffect(() => {
    if (!beat || !runs) return;
    if (told.current !== beat) {
      told.current = beat;
      left.current = beat.ms;
      latest.current(beat);
      if (beat.words) setWords(beat.words);
    }
    const speed = fast ? 2 : 1;
    const start = performance.now();
    const timer = setTimeout(
      () =>
        setShow(({ beats: [, ...rest], view, fast }) => ({
          view: rest[0]?.view ?? view,
          beats: rest,
          fast: fast && rest.length > 0,
        })),
      left.current / speed,
    );
    return () => {
      clearTimeout(timer);
      left.current = Math.max(0, left.current - (performance.now() - start) * speed);
    };
  }, [beat, runs, fast]);
  useEffect(() => {
    if (!words) return;
    const timer = setTimeout(() => setWords(null), WORDS_MS);
    return () => clearTimeout(timer);
  }, [words]);

  /** Behind those that are still running: nothing that has happened is left out. */
  const play = useCallback((more: readonly Beat[]) => {
    setShow((now) => {
      const beats = [...now.beats, ...more];
      return beats[0] ? { ...now, beats, view: beats[0].view } : now;
    });
  }, []);
  /** Another match: the table is set anew. */
  const reset = useCallback((view: View) => {
    told.current = null;
    setWords(null);
    setShow({ view, beats: [], fast: false });
  }, []);
  const sooner = useCallback(() => setShow((now) => (now.beats.length ? { ...now, fast: true } : now)), []);
  return { view: show.view, words, plays: show.beats.length > 0, play, reset, sooner };
}
