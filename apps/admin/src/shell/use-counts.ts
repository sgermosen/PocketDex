/** Numbers next to "Grants" and "Risk queue": work that waits for a person. */
import { createContext, useContext, useEffect, useState } from 'react';
import { useClient, useMay } from '../api/context.tsx';
import { usePlace } from '../hooks/use-route.ts';

export interface Waiting {
  grants: number;
  risk: number;
  /** Asks again, after a decision. */
  refresh: () => void;
}

const EVERY_MS = 3 * 60_000;

export const WaitingContext = createContext<Waiting>({ grants: 0, risk: 0, refresh: () => undefined });
export const useWaiting = (): Waiting => useContext(WaitingContext);

export function useCounts(): Waiting {
  const client = useClient();
  const may = useMay();
  const helps = may('GET /admin/api/grants') && may('GET /admin/api/risk');
  const { page } = usePlace();
  const [counts, setCounts] = useState({ grants: 0, risk: 0 });
  const [round, setRound] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new page or round asks again
  useEffect(() => {
    if (!helps) return;
    const control = new AbortController();
    const ask = (): void => {
      if (document.hidden) return;
      const { signal } = control;
      Promise.all([
        client.call('GET /admin/api/grants', { signal }),
        client.call('GET /admin/api/risk', { signal }),
      ]).then(
        ([grants, risk]) =>
          // whoever is paused stands on that page as well, but somebody has decided about them already
          setCounts({ grants: grants.length, risk: risk.filter((p) => !p.suspended).length }),
        // The pages themselves explain errors; the numbers simply stay as they were.
        () => undefined,
      );
    };
    ask();
    const timer = setInterval(ask, EVERY_MS);
    return () => {
      control.abort();
      clearInterval(timer);
    };
  }, [client, helps, page, round]);

  return { ...counts, refresh: () => setRound((n) => n + 1) };
}
