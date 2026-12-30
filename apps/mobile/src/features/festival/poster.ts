/** What hangs on the wall: every festival of the day with its path. The rules decide what is done, and nothing in here counts days. */
import type { EventDef, GameContent, PlayerState, QuestDef, QuestState, RealmTheme, SpeciesId } from '@game/core';
import { activeEvents, clockOfDay, eventRun, fitObjective, nextEvent, questDone, targetOf } from '@game/core';

export interface Task {
  quest: QuestDef;
  state: QuestState;
  /** What has been done, never more than `need`. */
  have: number;
  need: number;
  /** full = finished, its present waits. collected = the present was taken. */
  status: 'open' | 'full' | 'collected';
}

export interface Poster {
  event: EventDef;
  /** This festival in this year. */
  run: string;
  /** In the order of the path. All of them are open from the first day on. */
  tasks: Task[];
  /** Who comes when the path has been walked. Festivals of the operators may have nobody. */
  legend: SpeciesId | null;
}

/** Today's posters, and the festival that comes next. */
export function postersOf(
  player: Pick<PlayerState, 'day' | 'quests' | 'profile'>,
  content: GameContent,
): { now: Poster[]; next: EventDef | null } {
  // the rules go by the day of the game: with the clock of the phone, somebody who flies over the date line would see a poster without tasks
  const day = clockOfDay(player.day.dayKey);
  const posterOf = (event: EventDef): Poster => {
    const run = eventRun(event, day);
    const tasks = (player.quests.events[run] ?? firstDay(event, player)).flatMap((state) => {
      const quest = content.questById.get(state.id);
      return quest ? [taskOf(quest, state)] : [];
    });
    return { event, run, tasks, legend: legendOf(tasks) };
  };
  return { now: activeEvents(content, day).map(posterOf), next: nextEvent(content, day)?.event ?? null };
}

/** The rules put the tasks up with the first command of a day. Until then the poster shows what they are going to be. */
const firstDay = (event: EventDef, { profile }: Pick<PlayerState, 'profile'>): QuestState[] =>
  [...event.quests]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map(({ id, objective }) => ({
      id,
      objective: fitObjective(objective, profile.ageBand),
      progress: 0,
      claimed: false,
    }));

function taskOf(quest: QuestDef, state: QuestState): Task {
  const need = targetOf(state.objective);
  const status = state.claimed ? 'collected' : questDone(state) ? 'full' : 'open';
  return { quest, state, need, have: status === 'open' ? state.progress : need, status };
}

const guestOf = ({ quest }: Task): SpeciesId | undefined =>
  quest.rewards.flatMap((reward) => (reward.type === 'meet' ? [reward.speciesId] : []))[0];

const legendOf = (tasks: readonly Task[]): SpeciesId | null => tasks.map(guestOf).find((id) => id) ?? null;

/** Who comes for this festival and can be found on any walk. */
export const guestsOf = ({ event, legend }: Pick<Poster, 'event' | 'legend'>): SpeciesId[] =>
  event.species.filter((id) => id !== legend);

/** path = at the end of the path, waiting = out there on the next walk, been = the family has been with it. */
export type Whereabouts = 'path' | 'waiting' | 'been';

export function whereIsLegend({ tasks, legend }: Poster, { personal }: Pick<PlayerState, 'personal'>): Whereabouts {
  if (personal.some(({ speciesId }) => speciesId === legend)) return 'waiting';
  return tasks.some((task) => task.status === 'collected' && guestOf(task) === legend) ? 'been' : 'path';
}

export type Step = { do: 'collect'; id: string } | { do: 'walk' };

/** The one big next step. The present of the open card comes first. */
export function stepOf({ tasks }: Pick<Poster, 'tasks'>, open?: string | null): Step {
  const full = tasks.filter(({ status }) => status === 'full').map(({ quest }) => quest.id);
  const id = full.find((one) => one === open) ?? full[0];
  return id ? { do: 'collect', id } : { do: 'walk' };
}

/** How many presents wait on it. */
export const presentsOf = ({ tasks }: Pick<Poster, 'tasks'>): number =>
  tasks.filter(({ status }) => status === 'full').length;

/** The task whose card lies open when nobody has touched one: its present waits, or it is the first one that is not done. */
export const cardOf = ({ tasks }: Pick<Poster, 'tasks'>): Task | null =>
  tasks.find(({ status }) => status === 'full') ?? tasks.find(({ status }) => status === 'open') ?? null;

export const allCollected = ({ tasks }: Pick<Poster, 'tasks'>): boolean =>
  tasks.length > 0 && tasks.every(({ status }) => status === 'collected');

/** A yearly festival has days without a year: '12-15'. */
export const datesOf = ({ window }: Pick<EventDef, 'window'>): { from: string; to: string; yearly: boolean } =>
  'start' in window
    ? { from: window.start, to: window.end, yearly: true }
    : { from: window.from, to: window.to, yearly: false };

/** Festivals of the operators may leave colours out. Then they wear those of the globe that is placed. */
export const coloursOf = (
  { theme }: Pick<EventDef, 'theme'>,
  realm: Pick<RealmTheme, 'accent' | 'sky' | 'ground'>,
): Pick<RealmTheme, 'accent' | 'sky' | 'ground'> => ({
  accent: theme.accent ?? realm.accent,
  sky: theme.sky ?? realm.sky,
  ground: theme.ground ?? realm.ground,
});

/** The poster unrolls once in every run. The marker keeps the year: one for each festival, and not one more every year. */
export const seenOf = ({ event, run }: Pick<Poster, 'event' | 'run'>): { key: string; value: number } => ({
  key: `seen:festival:${event.id}`,
  value: Number(run.slice(run.indexOf(':') + 1).slice(0, 4)),
});
