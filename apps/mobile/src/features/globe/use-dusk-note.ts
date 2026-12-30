import type { Outing, WalkMode } from '@game/core';
import { useCallback, useEffect, useState } from 'react';
import { useDusk } from '../../state/dusk.ts';
import type { DuskWatch } from './now.ts';
import { watchDusk } from './now.ts';

/**
 * "Soon it gets dark. Shall we walk home?" Whether it was said is remembered here and nowhere else: a command at this moment would
 * tell the server when the sun goes down where this family lives.
 */
export function useDuskNote(outing: Outing | null, mode: WalkMode): { waits: boolean; said(): void } {
  const dusk = useDusk();
  const walk = outing?.startedAt ?? null;
  const onTheSofa = mode === 'stroll';
  const [watch, setWatch] = useState<DuskWatch | null>(null);
  useEffect(() => setWatch((before) => watchDusk(before, { walk, dusk, onTheSofa })), [walk, dusk, onTheSofa]);
  const said = useCallback(() => setWatch((now) => now && { ...now, note: 'over' }), []);
  return { waits: watch?.note === 'waits', said };
}
