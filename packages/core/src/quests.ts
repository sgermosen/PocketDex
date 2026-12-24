/** Daily, weekly and festival quests. Skipping days has no effect at all. */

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

/** Three quests of the day (walk, clear, care) and one to do with somebody. Never one that cannot be done today. */
export function dailyQuests(content: GameContent, state: PlayerState, day: string): QuestState[] {
  const rng = new Rng(hash32(state.id, 'daily', day));
  const { ageBand } = state.profile;
  const possible = possibleOn(content, state, day);
  return (['walk', 'purify', 'care', 'together'] as const).flatMap((tier) => {
    const all = content.quests
      .filter((q) => q.tier === tier)
      .map((q) => start(q.id, fitObjective(q.objective, ageBand)));
    const today = all.filter((q) => possible(q.objective));
    return all.length ? [rng.pick(today.length ? today : all)] : [];
  });
}

/** The family quest of a week: the same for everybody, so that every member works on the same one. */
export function weeklyQuest(content: GameContent, week: string): QuestDef | null {
  const pool = content.quests.filter((q) => q.tier === 'family');
  return pool.length ? new Rng(hash32('family', week)).pick(pool) : null;
}

/** The weekly board. Its goal is not fitted to anybody's legs: all members add up to one number. */
export function weeklyBoard(content: GameContent, week: string): QuestState[] {
  const q = weeklyQuest(content, week);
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

/** After a change of age: walking goals that nobody has started yet follow the new legs. */
export function refitWalks(content: GameContent, state: PlayerState): void {
  for (const q of [...state.quests.daily, ...Object.values(state.quests.events).flat()]) {
    const def = content.questById.get(q.id);
    if (def?.objective.kind === 'walk' && q.progress === 0) {
      q.objective = fitObjective(def.objective, state.profile.ageBand);
    }
  }
}

/** All boards as one list. */
export const allQuests = (state: PlayerState): QuestState[] => [
  ...state.quests.daily,
  ...state.quests.weekly,
  ...Object.values(state.quests.events).flat(),
];

/** Festival boards that are open now, with their quests. */
export const openFestivals = (_state: PlayerState, ctx: Clock & { content: GameContent }): Array<{ eventId: string; run: string }> =>
  activeEvents(ctx.content, ctx).map((e) => ({ eventId: e.id, run: eventRun(e, ctx) }));
