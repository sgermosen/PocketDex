/** The festival form: how a festival starts, how its parts change, and what its state is called. */
import { rawContent } from '@game/content';
import type { EventDef, Grant } from '@game/core';
import { DAY } from '@game/core';
import { describe, expect, it } from 'vitest';
import { emptyGrant, FESTIVAL_REWARDS, GRANT_TYPES } from '../src/lib/grants.ts';
import { changeKind, FESTIVAL_GOALS, OBJECTIVE_KINDS } from '../src/lib/objectives.ts';
import { freeId, isId, slug } from '../src/lib/slug.ts';
import { checkDraft } from '../src/live/check.ts';
import {
  addQuest,
  lengthOf,
  moveQuest,
  newFestival,
  orderedQuests,
  repeatWindow,
  setBonus,
  stateOf,
  withQuests,
} from '../src/live/festival.ts';
import { nameProblem } from '../src/live/problems.ts';
import { festivalWith, frozen, liveWith, NOW } from './support/live.ts';

const titles = (festival: EventDef): string[] => orderedQuests(festival).map((q) => q.title);
const withTitles = (...names: string[]): EventDef => {
  const festival = names.reduce((f) => addQuest(f, []), festivalWith());
  return frozen(
    withQuests(
      festival,
      festival.quests.map((q, i) => ({ ...q, title: names[i]! })),
    ),
  );
};

describe('a new festival', () => {
  it('lacks nothing but its texts', () => {
    const events = [newFestival('kite-week', 'Kite Week')];
    const { errors } = checkDraft(liveWith({ events }), rawContent, NOW);
    expect(errors.map((e) => nameProblem(e, events).where)).toEqual(['Tagline', 'Description']);
  });

  it('gets its id from its name', () => {
    expect(slug('Back to school!')).toBe('back-to-school');
    expect(slug('  Fête de l’Été -- 2027 ')).toBe('fete-de-l-ete-2027');
    expect(slug('祭り')).toBe('');
    expect(slug('x'.repeat(90))).toHaveLength(48);
    expect(isId(slug('Kite Week 2'))).toBe(true);
    for (const bad of ['', '-kites', 'Kites', 'kite week']) expect(isId(bad)).toBe(false);
  });

  it('never takes the id of another one', () => {
    expect(freeId('kites', [])).toBe('kites');
    expect(freeId('kites', ['kites', 'kites-2'])).toBe('kites-3');
  });
});

describe('quests on the path', () => {
  it('may have every goal that the form offers, and no other one', () => {
    const quest = addQuest(festivalWith(), []).quests[0]!;
    const quests = OBJECTIVE_KINDS.map(({ value }) => ({
      ...quest,
      id: `goal-${value}`,
      title: 'Kites',
      text: 'Everybody together.',
      objective: changeKind(quest.objective, value),
      // so many quests would give more than one person may give alone
      rewards: [],
    }));
    const { errors } = checkDraft(liveWith({ events: [festivalWith({ quests })] }), rawContent, NOW);
    const isRefused = (kind: string): boolean => errors.some((e) => e.where === `quest goal-${kind}`);
    expect(FESTIVAL_GOALS).toEqual(OBJECTIVE_KINDS.filter(({ value }) => !isRefused(value)));
    expect(errors).toHaveLength(OBJECTIVE_KINDS.length - FESTIVAL_GOALS.length);
  });

  it('may give every kind of reward that the form offers, and no other one', () => {
    const shipped = rawContent.events[0]!;
    /** Of everything one that exists, and another creature of this festival for each kind: it gives each of them once. */
    const filled = (grant: Grant, i: number): Grant => {
      if (grant.type === 'item') return { ...grant, id: rawContent.items[0]!.id };
      if (grant.type === 'cosmetic') return { ...grant, id: rawContent.cosmetics[0]!.id };
      return 'speciesId' in grant ? { ...grant, speciesId: shipped.species[i % shipped.species.length]! } : grant;
    };
    const quests = GRANT_TYPES.map(({ value }, i) => ({
      ...shipped.quests[0]!,
      id: `reward-${value}`,
      rewards: [filled(emptyGrant(value), i)],
    }));
    const { errors } = checkDraft(liveWith({ events: [{ ...shipped, quests }] }), rawContent, NOW);
    const isRefused = (kind: string): boolean => errors.some((e) => e.where === `quest reward-${kind}`);
    expect(FESTIVAL_REWARDS).toEqual(GRANT_TYPES.filter(({ value }) => !isRefused(value)));
    expect(FESTIVAL_REWARDS.length).toBeLessThan(GRANT_TYPES.length);
  });

  it('come in the order of their number, whatever the order in the list', () => {
    const festival = withTitles('one', 'two', 'three');
    expect(titles({ ...festival, quests: [...festival.quests].reverse() })).toEqual(['one', 'two', 'three']);
  });

  it('are added at the end, belong to the festival and have an id of their own', () => {
    const { id } = festivalWith();
    const festival = addQuest(addQuest(festivalWith(), [`${id}-2`]), [`${id}-2`]);
    expect(festival.quests.map((q) => q.id)).toEqual([`${id}-1`, `${id}-2-2`]);
    expect(festival.quests.map((q) => q.order)).toEqual([1, 2]);
    expect(festival.quests.every((q) => q.tier === 'event' && q.eventId === id)).toBe(true);
  });

  it('get a new id even after one in the middle was removed', () => {
    const festival = withTitles('one', 'two', 'three');
    const fewer = withQuests(
      festival,
      orderedQuests(festival).filter((q) => q.title !== 'one'),
    );
    const ids = addQuest(fewer, []).quests.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('move up and down, but not over the ends', () => {
    const festival = withTitles('one', 'two', 'three');
    expect(titles(moveQuest(festival, 0, 1))).toEqual(['two', 'one', 'three']);
    expect(titles(moveQuest(festival, 2, -1))).toEqual(['one', 'three', 'two']);
    expect(moveQuest(festival, 0, -1)).toBe(festival);
    expect(moveQuest(festival, 2, 1)).toBe(festival);
    expect(moveQuest(festival, 0, 1).quests.map((q) => q.order)).toEqual([1, 2, 3]);
  });
});

describe('the bonus', () => {
  it('keeps only what differs from one', () => {
    const { bonus: _bonus, ...plain } = festivalWith();
    const festival = frozen<EventDef>(plain);
    const light = setBonus(festival, 'light', 1.5);
    expect(light.bonus).toEqual({ light: 1.5 });
    expect(setBonus(light, 'xp', 2).bonus).toEqual({ light: 1.5, xp: 2 });
    expect(setBonus(light, 'light', 1)).toEqual(festival);
    expect('bonus' in setBonus(light, 'light', 1)).toBe(false);
  });
});

describe('the time', () => {
  const once = { from: '2027-03-05', to: '2027-03-19' };

  it('keeps its days when it changes between every year and once', () => {
    expect(repeatWindow(once, true, NOW)).toEqual({ start: '03-05', end: '03-19' });
    expect(repeatWindow(once, false, NOW)).toBe(once);
  });

  it('means the next time when a yearly festival becomes a single one', () => {
    expect(repeatWindow({ start: '11-01', end: '11-08' }, false, NOW)).toEqual({
      from: '2026-11-01',
      to: '2026-11-08',
    });
    expect(repeatWindow({ start: '03-05', end: '03-19' }, false, NOW)).toEqual(once);
    expect(repeatWindow({ start: '12-20', end: '01-06' }, false, NOW)).toEqual({
      from: '2026-12-20',
      to: '2027-01-06',
    });
  });

  it('has a length that counts the first and the last day', () => {
    expect(lengthOf({ start: '06-01', end: '06-14' })).toBe(14);
    expect(lengthOf({ start: '12-20', end: '01-06' })).toBe(18);
    expect(lengthOf({ start: '10-01', end: '10-01' })).toBe(1);
    expect(lengthOf({ from: '2028-02-28', to: '2028-03-01' })).toBe(3);
    expect(lengthOf({ from: '2028-03-01', to: '2028-02-28' })).toBeUndefined();
  });
});

describe('the state', () => {
  const stateWith = (patch: Partial<EventDef>, off = false) => {
    const festival = festivalWith(patch);
    return stateOf(festival, liveWith({ disabledEvents: off ? [festival.id] : [] }), NOW);
  };

  it('says whether a yearly festival is running or how long it takes', () => {
    expect(stateWith({ window: { start: '09-16', end: '09-20' } })).toEqual({ kind: 'running' });
    expect(stateWith({ window: { start: '09-10', end: '09-16' } })).toEqual({ kind: 'running' });
    expect(stateWith({ window: { start: '09-17', end: '09-20' } })).toEqual({ kind: 'coming', days: 1 });
    expect(stateWith({ window: { start: '09-01', end: '09-15' } })).toEqual({ kind: 'coming', days: 350 });
    expect(stateWith({ window: { start: '12-20', end: '01-06' } })).toEqual({ kind: 'coming', days: 95 });
  });

  it('waits for the next leap year when it has to', () => {
    const days = (Date.UTC(2028, 1, 29) - Date.UTC(2026, 8, 16)) / DAY;
    expect(stateWith({ window: { start: '02-29', end: '02-29' } })).toEqual({ kind: 'coming', days });
  });

  it('knows festivals that come only once', () => {
    expect(stateWith({ window: { from: '2026-09-10', to: '2026-09-16' } })).toEqual({ kind: 'running' });
    expect(stateWith({ window: { from: '2026-09-01', to: '2026-09-02' } })).toEqual({ kind: 'over' });
    expect(stateWith({ window: { from: '2026-09-20', to: '2026-09-22' } })).toEqual({ kind: 'coming', days: 4 });
    expect(stateWith({ window: { from: '2029-09-16', to: '2029-09-17' } })).toEqual({
      kind: 'coming',
      days: 3 * 365 + 1,
    });
  });

  it('is off when somebody has switched it off, even on its days', () => {
    expect(stateWith({ window: { start: '09-16', end: '09-20' } }, true)).toEqual({ kind: 'off' });
  });

  it('fits to the day before and the day after, all year round', () => {
    const window = { start: '02-27', end: '03-02' };
    const live = liveWith();
    const kinds = Array.from({ length: 400 }, (_, i) => stateOf(festivalWith({ window }), live, NOW + i * DAY));
    for (const [i, state] of kinds.entries()) {
      const next = kinds[i + 1];
      if (state.kind !== 'coming' || !next) continue;
      expect(next).toEqual(state.days === 1 ? { kind: 'running' } : { kind: 'coming', days: state.days - 1 });
    }
  });
});

describe('problems in words', () => {
  const festival = withTitles('one', 'two');
  const second = orderedQuests(festival)[1]!;
  const named = (where: string) => nameProblem({ level: 'error', where, message: 'is empty' }, [festival]);

  it('say which festival and which part of it', () => {
    expect(named(`festival ${festival.id} tagline`)).toEqual({ festival, where: 'Tagline', message: 'is empty' });
    expect(named(`festival ${festival.id}`)).toMatchObject({ festival, where: 'The festival' });
  });

  it('count the quests as the path does', () => {
    expect(named(`quest ${second.id} title`)).toMatchObject({ festival, where: 'Quest 2, title' });
    expect(named(`quest ${second.id}`)).toMatchObject({ festival, where: 'Quest 2' });
  });

  it('do not mix up ids that start the same', () => {
    expect(named(`festival ${festival.id}-2 tagline`)).toEqual({
      where: `Festival ${festival.id}-2 tagline`,
      message: 'is empty',
    });
  });
});
