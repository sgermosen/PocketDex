/**
 * Quests for the next walk, for the family and for festivals. They belong to the walk, not to the day: an open quest
 * waits with its progress for as long as it takes. Skipping days has no effect at all, and coming every day has none either.
 */

import { BALANCE } from './balance.ts';
import { activeEvents, eventRun } from './calendar.ts';
import type { GameContent, Objective, QuestDef } from './content-types.ts';
import type { AgeBand } from './ids.ts';
import { targetOf } from './objectives.ts';
import { possibleOn } from './quest-fit.ts';
import { hash32, Rng } from './rng.ts';
import type { PlayerState, QuestState } from './state.ts';
import type { Clock } from './time.ts';

/** Walking goals fit the legs of the player, rounded to 50 m. */
export function fitObjective(o: Objective, ageBand: AgeBand): Objective {
  if (o.kind !== 'walk') return o;
  const { walkFactor, walkStepM } = BALANCE.quests;
  return { ...o, meters: Math.max(1, Math.round((o.meters * walkFactor[ageBand]) / walkStepM)) * walkStepM };
}

const start = (id: string, objective: Objective): QuestState => ({ id, objective, progress: 0, claimed: false });

export const questDone = (q: QuestState): boolean => q.progress + (q.others ?? 0) >= targetOf(q.objective);

/** Quests that everybody can do alone. Every third one fills the button card. */
export const OWN_TIERS = ['walk', 'purify', 'care'] as const;

/**
 * The board for the next walk: three quests of one's own and one to do with somebody. Open ones stay, places that are
 * free get a fresh one that can be done today. An untouched quest that cannot be done here and now makes room as well.
 * @param without A quest that the player wants to swap.
 */
export function walkQuests(content: GameContent, state: PlayerState, day: string, without?: string): QuestState[] {
  const rng = new Rng(hash32(state.id, 'quests', state.quests.page));
  const { ageBand } = state.profile;
  const possible = possibleOn(content, state, day);
  return [...OWN_TIERS, 'together' as const].flatMap((tier) => {
    const all = content.quests
      .filter((q) => q.tier === tier)
      .map((q) => start(q.id, fitObjective(q.objective, ageBand)));
    const old = state.quests.walk.find((q) => all.some((x) => x.id === q.id));
    const waits = old && !old.claimed && old.id !== without && (old.progress > 0 || possible(old.objective));
    if (waits) return [old];
    const today = all.filter((q) => possible(q.objective));
    const others = today.filter((q) => q.id !== old?.id);
    const choice = [others, today, all].find((list) => list.length > 0);
    return choice ? [rng.choose(choice, (q) => q.id)] : [];
  });
}

/** One family quest after the other, in the order of the content, the same for every member. */
export function familyQuest(content: GameContent, number: number): QuestDef | null {
  const pool = content.quests.filter((q) => q.tier === 'family');
  return pool[number % pool.length] ?? null;
}

/** The board of the family. Its goal is not fitted to anybody's legs: all members add up to one number. */
export function familyBoard(content: GameContent, number: number): QuestState[] {
  const q = familyQuest(content, number);
  return q ? [start(q.id, q.objective)] : [];
}

/** Keeps the festival boards in step with the calendar. Finished runs restart next year. */
export function syncEventQuests(content: GameContent, state: PlayerState, clock: Clock): void {
  const running = new Map(activeEvents(content, clock).map((e) => [eventRun(e, clock), e]));
  for (const key of Object.keys(state.quests.events)) if (!running.has(key)) delete state.quests.events[key];
  for (const [key, event] of running) {
    state.quests.events[key] ??= [...event.quests]
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((q) => start(q.id, fitObjective(q.objective, state.profile.ageBand)));
  }
}

/** After a change of age: walking quests that nobody has started yet follow the new legs, and so does the next goal. */
export function refitWalks(content: GameContent, state: PlayerState): void {
  const { walkGoal, profile } = state;
  walkGoal.meters = Math.min(walkGoal.meters, BALANCE.walkGoals[profile.ageBand][walkGoal.reached]! - 1);
  for (const q of [...state.quests.walk, ...Object.values(state.quests.events).flat()]) {
    const def = content.questById.get(q.id);
    if (def?.objective.kind === 'walk' && q.progress === 0) {
      q.objective = fitObjective(def.objective, state.profile.ageBand);
    }
  }
}

/** All boards as one list. */
export const allQuests = (state: PlayerState): QuestState[] => [
  ...state.quests.walk,
  ...state.quests.family,
  ...Object.values(state.quests.events).flat(),
];

/** Festival boards that are open now, with their quests. */
export const openFestivals = (
  _state: PlayerState,
  ctx: Clock & { content: GameContent },
): Array<{ eventId: string; run: string }> =>
  activeEvents(ctx.content, ctx).map((e) => ({ eventId: e.id, run: eventRun(e, ctx) }));
