import { useEffect, useState } from 'react';
import { stageApi } from './hooks.ts';

const LOOK_MS = 120;
/** The stage opens its curtain after eight seconds at the latest, whatever is missing. Longer than that nobody waits for it. */
const PATIENCE_MS = 9_000;

/** true = the scene of this screen can be seen, or the phone is so slow that the game goes on without it. For everything that would be over before that. */
export function useCurtain(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (open) return;
    const look = setInterval(() => {
      if (stageApi.ready()) setOpen(true);
    }, LOOK_MS);
    const late = setTimeout(() => setOpen(true), PATIENCE_MS);
    return () => {
      clearInterval(look);
      clearTimeout(late);
    };
  }, [open]);
  return open;
}
