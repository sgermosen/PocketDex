/** Daily, weekly and festival quests. Skipping days has no effect at all. */
import type { AgeBand } from './ids.ts';
import type { GameContent, Objective, QuestDef } from './content-types.ts';
import type { PlayerState, QuestState } from './state.ts';
import type { Clock } from './time.ts';
import { activeEvents, eventRun } from './calendar.ts';
import { targetOf } from './objectives.ts';
import { Rng, hash32 } from './rng.ts';

const WALK_FACTOR: Record<AgeBand, number> = { little: 0.5, kid: 0.8, tween: 1, adult: 1.2 };

/** Walking goals fit the legs of the player, rounded to 50 m. */
export const fitObjective = (o: Objective, ageBand: AgeBand): Objective =>
  o.kind === 'walk' ? { ...o, meters: Math.max(50, Math.round((o.meters * WALK_FACTOR[ageBand]) / 50) * 50) } : o;

const start = (q: QuestDef, ageBand: AgeBand): QuestState => ({
  id: q.id,
  objective: fitObjective(q.objective, ageBand),
  progress: 0,
  claimed: false,
});

export const questDone = (q: QuestState): boolean => q.progress + (q.others ?? 0) >= targetOf(q.objective);

/** Three quests of the day (walk, clear, care) and one to do with somebody. */
export function dailyQuests(content: GameContent, state: PlayerState, day: string): QuestState[] {
  const rng = new Rng(hash32(state.id, 'daily', day));
  const out: QuestState[] = [];
  for (const tier of ['walk', 'purify', 'care', 'together'] as const) {
    const pool = content.quests.filter((q) => q.tier === tier);
    if (pool.length) out.push(start(rng.pick(pool), state.profile.ageBand));
  }
  return out;
}

/** The family quest of a week: the same for everybody, so that every member works on the same one. */
export function weeklyQuest(content: GameContent, week: string): QuestDef | null {
  const pool = content.quests.filter((q) => q.tier === 'family');
  return pool.length ? new Rng(hash32('family', week)).pick(pool) : null;
}

/** Keeps the festival boards in step with the calendar. Finished runs restart next year. */
export function syncEventQuests(content: GameContent, state: PlayerState, clock: Clock): void {
  const running = new Map(activeEvents(content, clock).map((e) => [eventRun(e, clock), e]));
  for (const key of Object.keys(state.quests.events)) if (!running.has(key)) delete state.quests.events[key];
  for (const [key, event] of running) {
    state.quests.events[key] ??= [...event.quests]
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((q) => start(q, state.profile.ageBand));
  }
}

/** All boards as one list. */
export const allQuests = (state: PlayerState): QuestState[] => [
  ...state.quests.daily,
  ...state.quests.weekly,
  ...Object.values(state.quests.events).flat(),
];
