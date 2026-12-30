/**
 * The unpublished changes to the running game. They survive a change of the page and a reload of the tab,
 * and they are put on top of whatever somebody else publishes meanwhile.
 */

import { rawContent } from '@game/content';
import type { LiveConfig } from '@game/core';
import { DEFAULT_LIVE } from '@game/core';
import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useClient, useSession } from '../api/context.tsx';
import type { Loaded } from '../hooks/use-load.ts';
import { useLoad } from '../hooks/use-load.ts';
import { rebase } from './config.ts';
import type { Change } from './diff.ts';
import { describeChanges } from './diff.ts';

/** Everybody gets back only the own draft, also on a shared computer. */
const keyOf = (email: string): string => `console.draft.${email}`;

interface Draft {
  /** What the changes are based on. */
  base: LiveConfig;
  mine: LiveConfig;
}

export interface DraftApi {
  load: Loaded<LiveConfig>;
  /** The configuration with the unpublished changes. Undefined until the first answer. */
  draft: LiveConfig | undefined;
  published: LiveConfig | undefined;
  changes: Change[];
  edit: (change: (old: LiveConfig) => LiveConfig) => void;
  discard: () => void;
  /** Takes over a newer published version and keeps the own changes on top. */
  accept: (published: LiveConfig) => void;
}

const DraftContext = createContext<DraftApi | null>(null);

/** A draft may be from before a field was there: the console was updated while the tab stayed open. */
function readSaved(key: string): Draft | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null') as Draft | null;
    return saved && { base: { ...DEFAULT_LIVE, ...saved.base }, mine: { ...DEFAULT_LIVE, ...saved.mine } };
  } catch {
    return null;
  }
}

export function DraftProvider({ children }: { children: ReactNode }) {
  const client = useClient();
  const key = keyOf(useSession().email);
  const load = useLoad('live', (signal) => client.call('GET /admin/api/live', { signal }));
  const [draft, setDraft] = useState<Draft | null>(null);

  const accept = useCallback(
    (published: LiveConfig) => {
      setDraft((old) => {
        const known = old ?? readSaved(key);
        return { base: published, mine: known ? rebase(known.base, known.mine, published) : published };
      });
    },
    [key],
  );
  useEffect(() => {
    if (load.data) accept(load.data);
  }, [load.data, accept]);

  const changes = useMemo(() => (draft ? describeChanges(draft.base, draft.mine, rawContent) : []), [draft]);
  const unsaved = changes.length > 0;
  useEffect(() => {
    if (!draft) return;
    if (unsaved) sessionStorage.setItem(key, JSON.stringify(draft));
    else sessionStorage.removeItem(key);
  }, [draft, key, unsaved]);

  const edit = useCallback(
    (change: (old: LiveConfig) => LiveConfig) => setDraft((old) => old && { ...old, mine: change(old.mine) }),
    [],
  );
  const discard = useCallback(() => setDraft((old) => old && { ...old, mine: old.base }), []);
  const api = useMemo<DraftApi>(
    () => ({ load, draft: draft?.mine, published: draft?.base, changes, edit, discard, accept }),
    [load, draft, changes, edit, discard, accept],
  );
  return <DraftContext value={api}>{children}</DraftContext>;
}

export function useDraft(): DraftApi {
  const api = useContext(DraftContext);
  if (!api) throw new Error('useDraft needs a DraftProvider');
  return api;
}
