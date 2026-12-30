/** What comes next: the one big button of the journey, and the one of a postcard. Pure: nothing in here writes. */
import type { GameContent, Objective, PlayerState, RealmDef, RealmId, StageDef, StageProgress } from '@game/core';
import { currentStage, goalMet, matchOpen, peekStage, targetOf } from '@game/core';
import type { StoryRef } from '../../state/stories.ts';
import { markerOf } from '../../state/stories.ts';
import { pictureOf } from '../../ui/game/goal.ts';

export type BigStep =
  | { to: 'globe'; realm: RealmDef }
  | { to: 'story'; story: StoryRef }
  | { to: 'stage'; stage: StageDef }
  /** Nothing is left to do here: a walk is always a good idea. */
  | { to: 'walk' };

/** Awake, and not finished: the first one of these is where the journey goes on. */
const openGlobe = (player: PlayerState, content: GameContent): RealmDef | undefined =>
  content.realms.find(({ id }) => player.realms[id]?.unlocked && !player.realms[id]?.cleared);

/** The one big step of the journey while somebody looks at the globe `looked`. */
export function bigStep(player: PlayerState, content: GameContent, looked: RealmId): BigStep {
  const realm = content.realmById.get(looked);
  if (realm && looked !== player.realm) return { to: 'globe', realm };
  const begins: StoryRef = { beats: 'intro', realm: looked };
  if (markerOf(begins, player, content)) return { to: 'story', story: begins };
  const stage = currentStage(player, content);
  if (stage) return { to: 'stage', stage };
  const ends: StoryRef = { beats: 'outro', realm: looked };
  if (markerOf(ends, player, content)) return { to: 'story', story: ends };
  const next = openGlobe(player, content);
  return next ? { to: 'globe', realm: next } : { to: 'walk' };
}

export type NextStep =
  /** Its turn comes later. `stage` is the one that is on. */
  | { step: 'earlier'; stage: StageDef }
  /** Three stars, and the present waits. */
  | { step: 'present' }
  | { step: 'done' }
  /** Goals only count in the globe where the family is. */
  | { step: 'travel' }
  | { step: 'match' }
  | { step: 'garden' }
  | { step: 'walk' };

/** What to do on the postcard of a stage: the first thing that fits. */
export function nextStep(player: PlayerState, content: GameContent, realm: RealmDef, def: StageDef): NextStep {
  const progress = player.realms[realm.id];
  const known = progress?.unlocked ? progress : undefined;
  const index = realm.stages.indexOf(def);
  const on = known ? realm.stages[known.stage] : stageOf(player, openGlobe(player, content));
  if (on && (!known || index > known.stage)) return { step: 'earlier', stage: on };

  const p = peekStage(player, realm, def);
  const bonus = def.bonus ?? [];
  const open = p.cleared
    ? bonus.find((goal, i) => (p.bonus[i] ?? 0) < targetOf(goal))
    : def.goals.find((_, i) => !goalMet(def, p, i));
  if (p.stars === 3 && !p.bonusClaimed) return { step: 'present' };
  if (p.cleared && !open) return { step: 'done' };
  if (player.realm !== realm.id) return { step: 'travel' };
  if (mayPlay(player, realm, def, p)) return { step: 'match' };
  return { step: placeOf(open, content) };
}

/** The rules let a guest of a stage be played only while the stage is on, whatever `matchOpen` says about a finished one. */
const mayPlay = (player: PlayerState, realm: RealmDef, def: StageDef, p: StageProgress): boolean =>
  !p.cleared && stageOf(player, realm) === def && matchOpen(player, def, p);

const stageOf = (player: PlayerState, realm: RealmDef | undefined): StageDef | undefined =>
  realm?.stages[player.realms[realm.id]?.stage ?? 0];

const placeOf = (goal: Objective | undefined, content: GameContent): 'garden' | 'walk' =>
  goal && pictureOf(goal, content).place === 'garden' ? 'garden' : 'walk';

/** Did the family win the Cheer-Off of this stage, or could it play it now? Then it may also cheer with others. */
export function cheersTogether(player: PlayerState, realm: RealmDef, def: StageDef): boolean {
  const p = peekStage(player, realm, def);
  const known = player.realm === realm.id && player.realms[realm.id]?.unlocked === true;
  return def.match !== undefined && (wonMatch(def, p) || (known && mayPlay(player, realm, def, p)));
}
export function wonMatch(def: StageDef, p: StageProgress): boolean {
  const match = def.goals.findIndex(({ kind }) => kind === 'match');
  return match >= 0 && goalMet(def, p, match);
}

/** The guardian whose Cheer-Off is won and who waits out there to be helped. */
export function waitingGuardian(def: StageDef, p: StageProgress): string | null {
  const goal = def.goals.findIndex((one) => one.kind === 'purify' && one.speciesId !== undefined);
  if (goal < 0 || !wonMatch(def, p) || goalMet(def, p, goal)) return null;
  const { speciesId } = def.goals[goal] as Extract<Objective, { kind: 'purify' }>;
  return speciesId ?? null;
}
