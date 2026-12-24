/** Loads data for a page: keeps the old answer while a new one is on its way, and offers a retry after errors. */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Failure } from '../api/failure.ts';
import { asFailure, isAbort } from '../api/failure.ts';

export interface Loaded<T> {
  data: T | undefined;
  failure: Failure | undefined;
  loading: boolean;
  reload: () => void;
  /** Puts a changed answer in place without asking the server again. */
  replace: (change: (data: T) => T) => void;
}

interface State<T> {
  key: string;
  data: T | undefined;
  failure: Failure | undefined;
  loading: boolean;
}

/** `key` names what is loaded. Another key starts a new request. */
export function useLoad<T>(key: string, load: (signal: AbortSignal) => Promise<T>): Loaded<T> {
  const [state, setState] = useState<State<T>>({ key, data: undefined, failure: undefined, loading: true });
  const [round, setRound] = useState(0);
  const loader = useRef(load);
  loader.current = load;

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new round or key is what starts the request
  useEffect(() => {
    const control = new AbortController();
    setState((old) => ({ key, data: old.data, failure: undefined, loading: true }));
    loader.current(control.signal).then(
      (data) => {
        if (!control.signal.aborted) setState({ key, data, failure: undefined, loading: false });
      },
      (error: unknown) => {
        if (control.signal.aborted || isAbort(error)) return;
        setState((old) => ({ key, data: old.data, failure: asFailure(error), loading: false }));
      },
    );
    return () => control.abort();
  }, [key, round]);

  const reload = useCallback(() => setRound((n) => n + 1), []);
  const replace = useCallback((change: (data: T) => T) => {
    setState((old) => (old.data === undefined ? old : { ...old, data: change(old.data) }));
  }, []);
  return { data: state.data, failure: state.failure, loading: state.loading, reload, replace };
}
