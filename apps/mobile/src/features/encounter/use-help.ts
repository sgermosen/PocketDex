import type { Profile } from '@game/core';
import { useEffect, useState } from 'react';
import { GLOW_MS, HELP_MS } from './pace.ts';

/** How much help there is in this round: none, a sentence, or the charm that shines. */
export type Help = 0 | 1 | 2;

/** Little ones are helped at once, everybody else after a while or when they ask. Every round begins anew. */
export function useHelp(helper: Profile['helper'], round: number, on: boolean): { help: Help; more: () => void } {
  const first: Help = HELP_MS[helper] === 0 ? 1 : 0;
  const [given, setGiven] = useState<{ round: number; help: Help }>({ round, help: first });
  const help = given.round === round ? given.help : first;
  useEffect(() => {
    if (!on) return;
    const after = (ms: number | null, more: Help) =>
      setTimeout(
        () => setGiven((old) => (old.round === round && old.help >= more ? old : { round, help: more })),
        ms ?? undefined,
      );
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    if (HELP_MS[helper]) timers.push(after(HELP_MS[helper], 1));
    if (GLOW_MS[helper]) timers.push(after(GLOW_MS[helper], 2));
    return () => {
      for (const timer of timers) clearTimeout(timer);
    };
  }, [helper, round, on]);
  return { help, more: () => setGiven({ round, help: help === 0 ? 1 : 2 }) };
}
