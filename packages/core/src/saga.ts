/** The path of stages through each globe. */
import type { GameContent, RealmDef, StageDef } from './content-types.ts';
import type { RealmId } from './ids.ts';
import { targetOf } from './objectives.ts';
import { newStageProgress } from './player.ts';
import type { PlayerState, RealmProgress, StageProgress } from './state.ts';

export const currentStage = (state: PlayerState, content: GameContent): StageDef | null => {
  const realm = content.realmById.get(state.realm);
  return realm?.stages[state.realms[state.realm]?.stage ?? 0] ?? null;
};

export function stageProgress(progress: RealmProgress, def: StageDef): StageProgress {
  progress.stages[def.id] ??= newStageProgress(def.goals.length, def.bonus?.length ?? 0);
  return progress.stages[def.id]!;
}

/**
 * Has everybody who lives in this globe been met? Then a goal that asks for new album pages is met as it is, so
 * that a full album never locks a globe. The legend does not count: it only comes when the globe is free.
 */
export const albumFull = (state: PlayerState, content: GameContent, realm: RealmId): boolean =>
  (content.wildByRealm.get(realm) ?? []).every((s) => s.rarity === 'legendary' || !!state.album[s.id]?.purified);

/** Reads progress without creating it (for screens). */
export const peekStage = (state: PlayerState, realm: RealmDef, def: StageDef): StageProgress =>
  state.realms[realm.id]?.stages[def.id] ?? newStageProgress(def.goals.length, def.bonus?.length ?? 0);

export const goalMet = (def: StageDef, p: StageProgress, i: number): boolean =>
  (p.goals[i] ?? 0) >= targetOf(def.goals[i]!);

/** Everything except the match itself must be done before a Cheer-Off can start. */
export const readyForMatch = (def: StageDef, p: StageProgress): boolean =>
  def.goals.every((g, i) => g.kind === 'match' || isAfterMatch(def, i) || goalMet(def, p, i));

/** Goals listed after the match (purify the guardian) come after it. */
const isAfterMatch = (def: StageDef, i: number): boolean => {
  const m = def.goals.findIndex((g) => g.kind === 'match');
  return m >= 0 && i > m;
};

/**
 * May this Cheer-Off be played now? A won one is over, unless its guardian is neither waiting nor with the player:
 * then it may be played again, so that nobody is ever stuck.
 */
export function matchOpen(state: PlayerState, def: StageDef, p: StageProgress): boolean {
  if (!def.match || !readyForMatch(def, p)) return false;
  const goal = def.goals.findIndex((o) => o.kind === 'match');
  if (goal >= 0 && !goalMet(def, p, goal)) return true;
  const waits = [...state.personal, state.encounter].some((x) => x?.stageId === def.id);
  return !!def.match.guardian && !waits;
}

/** 0-1 progress of a realm for the globe shelf. */
export function realmShare(state: PlayerState, realm: RealmDef): number {
  const p = state.realms[realm.id];
  if (!p) return 0;
  return p.cleared ? 1 : p.stage / Math.max(1, realm.stages.length);
}
