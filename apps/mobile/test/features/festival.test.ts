import { content } from '@game/content';
import type { AgeBand, EventDef, GameContent, PersonalSpawn, PlayerState, QuestState } from '@game/core';
import { execute, newPlayer } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { Poster } from '../../src/features/festival/poster.ts';
import {
  allCollected,
  cardOf,
  coloursOf,
  datesOf,
  guestsOf,
  postersOf,
  presentsOf,
  seenOf,
  stepOf,
  whereIsLegend,
} from '../../src/features/festival/poster.ts';
import { pictureOf } from '../../src/ui/game/goal.ts';
import { isIconName } from '../../src/ui/icons/names.ts';

const festival = (id: string): EventDef => content.events.find((event) => event.id === id)!;
/** Somebody who has opened the game on this day: the first command puts the tasks up. */
function on(day: string, more: GameContent = content, ageBand: AgeBand = 'kid'): PlayerState {
  const now = Date.parse(`${day}T15:00:00Z`);
  const fresh = newPlayer(content, { id: 'p1', now, guest: true, profile: { ageBand } });
  const begun = execute(fresh, { type: 'flag', key: 'ui:test', value: 1 }, { now, tz: 0, content: more });
  if (!begun.ok) throw new Error(begun.message);
  return begun.state;
}
/** The same player when these tasks have come so far. */
function having(player: PlayerState, run: string, progress: Record<string, Partial<QuestState>>): PlayerState {
  const board = player.quests.events[run]!.map((task) => ({ ...task, ...progress[task.id] }));
  return { ...player, quests: { ...player.quests, events: { ...player.quests.events, [run]: board } } };
}
const only = (player: PlayerState, more = content): Poster => {
  const { now } = postersOf(player, more);
  expect(now).toHaveLength(1);
  return now[0]!;
};
const firstDayOf = ({ window }: EventDef): string => ('start' in window ? `2026-${window.start}` : window.from);

describe('the poster of a festival', () => {
  it('has the whole path from the first day on, and everything on it is open', () => {
    const { event, run, tasks, legend } = only(on('2026-03-14'));
    expect(event.id).toBe('color-day');
    expect(run).toBe('color-day:2026');
    expect(tasks.map(({ quest }) => quest.id)).toEqual(['cd-1', 'cd-2', 'cd-3', 'cd-4', 'cd-5']);
    for (const task of tasks) expect(task).toMatchObject({ have: 0, status: 'open' });
    expect(legend).toBe('noonight');
    expect(guestsOf({ event, legend })).toEqual(['thumblot', 'handprince', 'brownbow']);
  });

  it.each(['little', 'adult'] as const)(
    'shows the same path before the rules have put the tasks up (%s)',
    (ageBand) => {
      // a festival that the operators have switched on a minute ago
      const player = on('2026-03-14', content, ageBand);
      const early = { ...player, quests: { ...player.quests, events: {} } };
      expect(only(early)).toEqual(only(player));
    },
  );

  it('belongs to the year in which it has begun', () => {
    const { event, run, tasks } = only(on('2027-01-03'));
    expect(run).toBe('home-lights:2026');
    expect(tasks).toHaveLength(5);
    expect(seenOf({ event, run })).toEqual({ key: 'seen:festival:home-lights', value: 2026 });
  });

  it('knows what is open, what waits to be collected and what was collected', () => {
    const player = having(on('2026-03-20'), 'color-day:2026', {
      'cd-1': { progress: 2, claimed: true },
      'cd-2': { progress: 400 },
      'cd-3': { progress: 7 },
      'cd-4': { progress: 4 },
    });
    const poster = only(player);
    expect(poster.tasks.map(({ status, have, need }) => [status, have, need])).toEqual([
      ['collected', 2, 2],
      ['open', 400, 800],
      ['full', 3, 3],
      ['full', 4, 4],
      ['open', 0, 5],
    ]);
    expect(presentsOf(poster)).toBe(2);
    expect(stepOf(poster)).toEqual({ do: 'collect', id: 'cd-3' });
    expect(cardOf(poster)?.quest.id).toBe('cd-3');
    // the button takes what lies open, and nobody loses a present by looking at another task
    expect(stepOf(poster, 'cd-4')).toEqual({ do: 'collect', id: 'cd-4' });
    expect(stepOf(poster, 'cd-1')).toEqual({ do: 'collect', id: 'cd-3' });
    expect(stepOf(poster, 'cd-5')).toEqual({ do: 'collect', id: 'cd-3' });
    expect(allCollected(poster)).toBe(false);
  });

  it('has one step after the other: collect what is full, otherwise go for a walk', () => {
    const player = on('2026-03-20');
    expect(stepOf(only(player))).toEqual({ do: 'walk' });
    expect(cardOf(only(player))?.quest.id).toBe('cd-1');
    const done = Object.fromEntries(
      player.quests.events['color-day:2026']!.map(({ id }) => [id, { progress: 9_999, claimed: true }]),
    );
    const poster = only(having(player, 'color-day:2026', done));
    expect(allCollected(poster)).toBe(true);
    expect(stepOf(poster)).toEqual({ do: 'walk' });
    expect(cardOf(poster)).toBeNull();
  });

  it('knows where the one at the end of the path is', () => {
    const player = on('2026-03-20');
    const poster = only(player);
    const collected = only(having(player, 'color-day:2026', { 'cd-5': { progress: 5, claimed: true } }));
    const waits = [{ id: 'p1', speciesId: 'noonight' }] as PersonalSpawn[];
    expect(whereIsLegend(poster, { personal: [] })).toBe('path');
    expect(whereIsLegend(collected, { personal: waits })).toBe('waiting');
    expect(whereIsLegend(collected, { personal: [] })).toBe('been');
    // somebody else who waits says nothing about it
    expect(whereIsLegend(poster, { personal: [{ ...waits[0]!, speciesId: 'thumblot' }] })).toBe('path');
  });

  it('hangs beside another one when there are two at once', () => {
    const fair: EventDef = {
      ...festival('ice-pop-parade'),
      id: 'street-fair',
      window: { from: '2026-03-18', to: '2026-03-22' },
      species: [],
      quests: [{ ...festival('ice-pop-parade').quests[0]!, id: 'sf-1', eventId: 'street-fair' }],
    };
    const more: GameContent = {
      ...content,
      events: [...content.events, fair],
      questById: new Map([...content.questById, ['sf-1', fair.quests[0]!]]),
    };
    const { now } = postersOf(on('2026-03-20', more), more);
    expect(now.map(({ run }) => run)).toEqual(['color-day:2026', 'street-fair:2026-03-18']);
    expect(now[1]).toMatchObject({ legend: null, tasks: [{ status: 'open' }] });
    expect(guestsOf(now[1]!)).toEqual([]);
    expect(datesOf(fair)).toEqual({ from: '2026-03-18', to: '2026-03-22', yearly: false });
    expect(seenOf(now[1]!).value).toBe(2026);
  });

  it('leaves out a task that this version of the game does not know', () => {
    const player = on('2026-03-20');
    const board = [...player.quests.events['color-day:2026']!, { ...player.quests.walk[0]!, id: 'from-tomorrow' }];
    const newer = { ...player, quests: { ...player.quests, events: { 'color-day:2026': board } } };
    expect(only(newer).tasks).toHaveLength(5);
  });

  it('names the next one between two festivals', () => {
    expect(postersOf(on('2026-05-30'), content)).toMatchObject({ now: [], next: { id: 'long-light' } });
    // the festival that is on is never its own successor
    expect(postersOf(on('2026-12-20'), content).next?.id).toBe('lantern-friends');
    expect(postersOf(on('2026-05-30'), { ...content, events: [] })).toEqual({ now: [], next: null });
  });

  it('has dates without a year when it comes back, and nothing that could be counted down', () => {
    expect(datesOf(festival('home-lights'))).toEqual({ from: '12-15', to: '01-07', yearly: true });
  });

  it('borrows the colours that it does not have from the globe that is placed', () => {
    const { theme } = content.realms[0]!;
    const lights = festival('home-lights');
    expect(coloursOf(lights, theme)).toEqual({
      accent: '#ffcf6b',
      sky: lights.theme.sky,
      ground: lights.theme.ground ?? theme.ground,
    });
    expect(coloursOf({ theme: { icon: 'candle' } }, theme)).toEqual({
      accent: theme.accent,
      sky: theme.sky,
      ground: theme.ground,
    });
  });
});

describe.each(content.events.map((event) => [event.id, event] as const))('the poster of %s', (_, event) => {
  const { tasks, legend } = only(on(firstDayOf(event)));

  it('has somebody at the end of its path, and more friends who come along', () => {
    expect(content.speciesById.get(legend!)?.rarity).toBe('legendary');
    expect(guestsOf({ event, legend }).length).toBeGreaterThan(0);
  });

  it('has a picture for every task, and no two of them in a row look the same', () => {
    const pictures = tasks.map(({ state }) => pictureOf(state.objective, content));
    for (const { icon } of pictures) expect(isIconName(icon), icon).toBe(true);
    const looks = pictures.map(({ icon, about = 'alone' }) => `${icon} ${about}`);
    looks.forEach((look, i) => {
      expect(look, tasks[i]!.quest.id).not.toBe(looks[i - 1]);
    });
    expect(isIconName(event.theme.icon)).toBe(true);
  });
});
