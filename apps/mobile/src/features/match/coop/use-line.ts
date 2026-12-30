import { useEffect, useState } from 'react';
import { services } from '../../../services/index.ts';
import type { Line } from './room.ts';
import { lineAfter } from './room.ts';

/** After a new line the server tells everything once more, in several sentences. Until then the old picture is the right one. */
export const TELLS_MS = 500;
const LOOK_EVERY_MS = 500;

/**
 * The line to the table. fresh = it has just come back, and the server is still telling how things are. known = this phone has heard at
 * least once who sits where, so an empty table is really empty.
 */
export function useLine(on: boolean): { line: Line; fresh: boolean; known: boolean } {
  const [line, setLine] = useState<Line>('open');
  const [fresh, setFresh] = useState(false);
  const [known, setKnown] = useState(() => services.realtime.state() === 'open');
  useEffect(() => {
    if (!on) return;
    let lostAt: number | null = null;
    let told: ReturnType<typeof setTimeout> | undefined;
    const look = (): void => {
      if (services.realtime.state() === 'open') lostAt = null;
      else lostAt ??= performance.now();
      setLine(lineAfter(lostAt === null ? 0 : performance.now() - lostAt));
    };
    look();
    const looking = setInterval(look, LOOK_EVERY_MS);
    const deaf = services.realtime.listen(({ t }) => {
      if (t !== 'ready') return;
      setFresh(true);
      look();
      clearTimeout(told);
      told = setTimeout(() => {
        setFresh(false);
        setKnown(true);
      }, TELLS_MS);
    });
    return () => {
      clearInterval(looking);
      clearTimeout(told);
      deaf();
      setFresh(false);
    };
  }, [on]);
  return { line, fresh, known };
}
