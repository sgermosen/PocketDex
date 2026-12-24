/** Changing one festival. Pure functions, used by the festival form. */
import type { EventDef, LiveConfig, QuestDef } from '@game/core';
import { DAY, isEventActive } from '@game/core';
import { freeId } from '../lib/slug.ts';
import { windowProblem } from './check.ts';
import { stretchesOf } from './year.ts';

export function newFestival(id: string, name: string): EventDef {
  return {
    id,
    name,
    tagline: '',
    description: '',
    window: { start: '06-01', end: '06-14' },
    theme: { icon: 'lantern', sky: ['#3a2a66', '#ff9a6b'], accent: '#ffb648', particles: 'fireflies' },
    species: [],
    spawnShare: 0,
    quests: [],
    bonus: { buttons: 1.25 },
  };
}

/** The place in the list is the place on the path. */
export const orderedQuests = (festival: EventDef): QuestDef[] =>
  [...festival.quests].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

export const withQuests = (festival: EventDef, quests: readonly QuestDef[]): EventDef => ({
  ...festival,
  quests: quests.map((q, i) => ({ ...q, order: i + 1 })),
});

export function addQuest(festival: EventDef, takenIds: readonly string[]): EventDef {
  const quests = orderedQuests(festival);
  const id = freeId(`${festival.id}-${quests.length + 1}`, [...takenIds, ...quests.map((q) => q.id)]);
  const quest: QuestDef = {
    id,
    tier: 'event',
    eventId: festival.id,
    title: '',
    text: '',
    objective: { kind: 'purify', count: 3 },
    rewards: [{ type: 'buttons', amount: 80 }],
  };
  return withQuests(festival, [...quests, quest]);
}

export function moveQuest(festival: EventDef, index: number, step: -1 | 1): EventDef {
  const quests = orderedQuests(festival);
  const other = index + step;
  if (!quests[index] || !quests[other]) return festival;
  [quests[index], quests[other]] = [quests[other]!, quests[index]!];
  return withQuests(festival, quests);
}

export function setBonus(festival: EventDef, stat: keyof NonNullable<EventDef['bonus']>, times: number): EventDef {
  const { [stat]: _old, ...others } = festival.bonus ?? {};
  const bonus = times === 1 ? others : { ...others, [stat]: times };
  const { bonus: _all, ...rest } = festival;
  return Object.keys(bonus).length ? { ...rest, bonus } : rest;
}

/** Between two kinds of window the days stay the same, as far as possible. */
export function repeatWindow(window: EventDef['window'], yearly: boolean, now: number): EventDef['window'] {
  if ('start' in window === yearly) return window;
  if ('from' in window) return { start: window.from.slice(5), end: window.to.slice(5) };
  const year = new Date(now).getFullYear();
  const wraps = window.end < window.start;
  const past = !wraps && `${year}-${window.end}` < new Date(now).toISOString().slice(0, 10);
  const first = past ? year + 1 : year;
  return { from: `${first}-${window.start}`, to: `${wraps ? first + 1 : first}-${window.end}` };
}

/** Days from the first to the last, both included. */
export function lengthOf(window: EventDef['window']): number | undefined {
  if (windowProblem(window)) return undefined;
  if ('from' in window) return Math.round((Date.parse(window.to) - Date.parse(window.from)) / DAY) + 1;
  // 2025 and 2026 have no 29 February, so the count is the one of a usual year
  const last = window.end < window.start ? 2026 : 2025;
  return Math.round((Date.parse(`${last}-${window.end}`) - Date.parse(`2025-${window.start}`)) / DAY) + 1;
}

export type FestivalState = { kind: 'running' } | { kind: 'coming'; days: number } | { kind: 'off' } | { kind: 'over' };

export function stateOf(festival: EventDef, live: LiveConfig, now: number): FestivalState {
  if (live.disabledEvents.includes(festival.id)) return { kind: 'off' };
  const tz = -new Date(now).getTimezoneOffset();
  if (windowProblem(festival.window)) return { kind: 'over' };
  if (isEventActive(festival, { now, tz })) return { kind: 'running' };
  const year = new Date(now).getFullYear();
  const today = Math.floor((now + tz * 60_000 - Date.UTC(year, 0, 1)) / DAY);
  const days = [year, year + 1].flatMap((y) =>
    stretchesOf(festival, y).map((s) => s.first + (Date.UTC(y, 0, 1) - Date.UTC(year, 0, 1)) / DAY - today),
  );
  const next = Math.min(...days.filter((d) => d > 0));
  if (Number.isFinite(next)) return { kind: 'coming', days: next };
  return 'from' in festival.window && Date.parse(festival.window.from) > now
    ? { kind: 'coming', days: Math.ceil((Date.parse(festival.window.from) - now) / DAY) }
    : { kind: 'over' };
}
