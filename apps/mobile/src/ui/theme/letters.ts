/**
 * Only for the test harness. In a browser expo-font just names the files, they are fetched when a letter is first drawn.
 * Phones have them before the first screen, so the harness waits as well: its pictures must show what a phone shows.
 */
import { useFonts } from 'expo-font';
import { useEffect, useState } from 'react';
import { FONTS } from './type.ts';

export function useLetters(): boolean {
  const [named] = useFonts(FONTS);
  const [here, setHere] = useState(false);
  useEffect(() => {
    if (!named) return;
    const all = Object.keys(FONTS).map((name) => document.fonts.load(`16px "${name}"`));
    void Promise.allSettled(all).then(() => setHere(true));
  }, [named]);
  return here;
}
