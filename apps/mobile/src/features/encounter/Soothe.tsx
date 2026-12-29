import type { ElementId, ItemId, Profile, Species } from '@game/core';
import { useEffect, useState } from 'react';
import { CharmTable } from '../../meet/index.ts';
import { Speaker, useText } from '../../ui/index.ts';
import type { Scene } from './beats.ts';
import { helpFor } from './beats.ts';
import { GLOW_MS, HELP_MS } from './pace.ts';
import { Treats } from './Treats.tsx';

/** How much help somebody has got in this round: none, a sentence, or the charm that shines. */
export type Help = 0 | 1 | 2;

/** Little ones are helped at once, everybody else after a while or when they ask. It begins again with every round. */
export function useHelp(helper: Profile['helper'], round: number, on: boolean) {
  const first: Help = HELP_MS[helper] === 0 ? 1 : 0;
  const [help, setHelp] = useState<{ round: number; level: Help }>({ round, level: first });
  const level = help.round === round ? help.level : first;
  useEffect(() => {
    if (!on) return;
    const later = (ms: number | null, to: Help) =>
      ms ? setTimeout(() => setHelp((old) => ({ round, level: old.round === round && old.level > to ? old.level : to })), ms) : 0;
    const timers = [later(HELP_MS[helper], 1), later(GLOW_MS[helper], 2)];
    return () => {
      for (const timer of timers) clearTimeout(timer);
    };
  }, [helper, round, on]);
  return { level, more: () => setHelp({ round, level: Math.min(2, level + 1) as Help }) };
}

export interface SootheProps {
  scene: Scene;
  species: Species;
  helper: Profile['helper'];
  help: Help;
  onTreat(id: ItemId): void;
  onCharm(id: ElementId): void;
}

/** "What does it need?" Charms are toys, and the hint is always about a need. */
export function Soothe({ scene, species, helper, help, onTreat, onCharm }: SootheProps) {
  const t = useText();
  const { e, charm, treat } = scene;
  const soft = helpFor(species.element, e.charms);
  const question = t(e.round > 1 ? 'encounter.soothe.next' : 'encounter.soothe.ask');
  const reason = help > 0 && soft ? t(`common.because.${species.element}.${soft.why}`) : null;
  // whoever hears it from the beginning has not heard the question yet
  const line = !reason ? question : HELP_MS[helper] === 0 ? `${question} ${reason}` : reason;
  return (
    <>
      <Speaker text={line} face={reason ? 'happy' : 'calm'} />
      <CharmTable charms={e.charms} chosen={charm} glow={help === 2 && !charm ? soft?.charm : null} onChoose={onCharm} />
      <Treats chosen={treat} closed={charm !== null} onTreat={onTreat} />
    </>
  );
}
