import { useEffect, useState } from 'react';
import { useStageApi } from '../../stage/index.ts';

const LOOK_MS = 120;
/** Longer than this nobody waits for the 3D picture. */
const PATIENCE_MS = 6_000;

/** true = the scene of this beat can be seen, or the phone is so slow that the game goes on without it. */
export function useCurtain(): boolean {
  const stage = useStageApi();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (open) return;
    const look = setInterval(() => {
      if (stage.ready()) setOpen(true);
    }, LOOK_MS);
    const late = setTimeout(() => setOpen(true), PATIENCE_MS);
    return () => {
      clearInterval(look);
      clearTimeout(late);
    };
  }, [open, stage]);
  return open;
}
