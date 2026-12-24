/** The path of stages through each globe. */
import type { GameContent, RealmDef, StageDef } from './content-types.ts';
import type { PlayerState, RealmProgress, StageProgress } from './state.ts';
import { targetOf } from './objectives.ts';
import { newStageProgress } from './player.ts';

export const currentStage = (state: PlayerState, content: GameContent): StageDef | null => {
  const realm = content.realmById.get(state.realm);
  return realm?.stages[state.realms[state.realm]?.stage ?? 0] ?? null;
};

export function stageProgress(progress: RealmProgress, def: StageDef): StageProgress {
  progress.stages[def.id] ??= newStageProgress(def.goals.length, def.bonus?.length ?? 0);
  return progress.stages[def.id]!;
}

/** Reads progress without creating it (for screens). */
export const peekStage = (state: PlayerState, realm: RealmDef, def: StageDef): StageProgress =>
  state.realms[realm.id]?.stages[def.id] ?? newStageProgress(def.goals.length, def.bonus?.length ?? 0);

export const goalMet = (def: StageDef, p: StageProgress, i: number): boolean => (p.goals[i] ?? 0) >= targetOf(def.goals[i]!);

/** Everything except the match itself must be done before a Cheer-Off can start. */
export const readyForMatch = (def: StageDef, p: StageProgress): boolean =>
  def.goals.every((g, i) => g.kind === 'match' || isAfterMatch(def, i) || goalMet(def, p, i));

/** Goals listed after the match (purify the guardian) come after it. */
const isAfterMatch = (def: StageDef, i: number): boolean => {
  const m = def.goals.findIndex((g) => g.kind === 'match');
  return m >= 0 && i > m;
};

/** 0-1 progress of a realm for the globe shelf. */
export function realmShare(state: PlayerState, realm: RealmDef): number {
  const p = state.realms[realm.id];
  if (!p) return 0;
  return p.cleared ? 1 : p.stage / Math.max(1, realm.stages.length);
}
