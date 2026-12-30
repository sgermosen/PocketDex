/** The list of changes that somebody reads before publishing. Nothing may be missing from it. */
import { rawContent } from '@game/content';
import type { EventDef, LiveConfig, QuestDef } from '@game/core';
import { describe, expect, it } from 'vitest';
import { sameData } from '../src/live/config.ts';
import type { Area, Change } from '../src/live/diff.ts';
import { AREA_NAMES, compareFields, describeChanges, windowText } from '../src/live/diff.ts';
import { addQuest, withQuests } from '../src/live/festival.ts';
import { announcementWith, festivalWith, frozen, liveWith, NOW } from './support/live.ts';

const kites = addQuest(addQuest(festivalWith(), []), []);
const [first, second] = kites.quests as [QuestDef, QuestDef];
const named = withQuests(kites, [
  { ...first, title: 'Look up', text: 'Help three Brumigos on a windy day.' },
  { ...second, title: 'Hold tight', text: 'Help three more.' },
]);
const offer = rawContent.offers[0]!;
const creature = rawContent.species[0]!;
const before = frozen(
  liveWith({ events: [named], announcements: [announcementWith()], flags: { sellShortcuts: true } }),
);

const diff = (patch: Partial<LiveConfig>): Change[] => describeChanges(before, { ...before, ...patch }, rawContent);
const festival = (patch: Partial<EventDef>): Change[] => diff({ events: [{ ...named, ...patch }] });

describe('the difference', () => {
  it('is empty when nothing has changed, also after a round trip', () => {
    expect(describeChanges(before, structuredClone(before), rawContent)).toEqual([]);
    expect(diff({ version: 99 })).toEqual([]);
  });

  it('names numbers and switches with their old and new value', () => {
    expect(diff({ multipliers: { ...before.multipliers, buttons: 1.25 }, flags: { night: false } })).toEqual([
      {
        area: 'multipliers',
        kind: 'changed',
        title: 'Buttons',
        fields: [{ field: 'Factor', before: '1', after: '1.25' }],
      },
      {
        area: 'flags',
        kind: 'changed',
        title: 'sellShortcuts',
        fields: [{ field: 'Switch', before: 'on', after: 'not set' }],
      },
      {
        area: 'flags',
        kind: 'changed',
        title: 'night',
        fields: [{ field: 'Switch', before: 'not set', after: 'off' }],
      },
    ]);
  });

  it('says in one line what appears and what disappears', () => {
    const titles = (patch: Partial<LiveConfig>): string[] => diff(patch).map((c) => c.title);
    expect(titles({ hiddenOffers: [offer.id] })).toEqual([`Hide "${offer.name}"`]);
    expect(titles({ disabledSpecies: [creature.id] })).toEqual([`${creature.name} stops appearing`]);
    expect(titles({ disabledEvents: [named.id] })).toEqual([`Switch off "${named.name}"`]);
    const back = describeChanges(
      liveWith({ hiddenOffers: [offer.id], disabledSpecies: [creature.id], disabledEvents: [named.id] }),
      liveWith(),
      rawContent,
    );
    expect(back.map((c) => c.title)).toEqual([
      `Show "${offer.name}" again`,
      `${creature.name} appears again`,
      `Switch on "${named.id}"`,
    ]);
  });

  it('shows a new announcement with all its texts, and a deleted one only by name', () => {
    const extra = announcementWith({ id: 'new', title: 'Hello' });
    const [added] = diff({ announcements: [announcementWith(), extra] });
    expect(added).toMatchObject({ area: 'announcements', kind: 'added', title: 'Hello' });
    expect(added!.fields.map((f) => f.field)).toEqual(['Title', 'Text', 'Shown from', 'Shown until']);
    expect(added!.fields.every((f) => f.before === undefined && f.after)).toBe(true);
    expect(diff({ announcements: [] })).toEqual([
      { area: 'announcements', kind: 'removed', title: 'Thank you!', fields: [] },
    ]);
  });

  it('compares a changed shipped festival with what the app has, not with nothing', () => {
    const shipped = rawContent.events[0]!;
    const changed = { ...shipped, tagline: 'A new line' };
    const list = diff({ events: [named, changed] });
    expect(list).toEqual([
      {
        area: 'festivals',
        kind: 'changed',
        title: shipped.name,
        fields: [{ field: 'Tagline', before: shipped.tagline, after: 'A new line' }],
      },
    ]);
    const back = describeChanges({ ...before, events: [named, changed] }, before, rawContent);
    expect(back).toMatchObject([{ kind: 'changed', fields: [{ before: 'A new line', after: shipped.tagline }] }]);
  });
});

describe('a version of the app', () => {
  const fields = (apps: LiveConfig['apps'], next: LiveConfig['apps']): Change[] =>
    describeChanges({ ...before, apps }, { ...before, apps: next }, rawContent);
  const ios = { newest: '1.2.0', oldest: '1.0.0' };

  it('is named with its store, and only the number that has changed', () => {
    expect(fields({ ios, android: ios }, { ios, android: { ...ios, newest: '1.3.0' } })).toEqual([
      {
        area: 'apps',
        kind: 'changed',
        title: 'Android',
        fields: [{ field: 'Newest in the store', before: '1.2.0', after: '1.3.0' }],
      },
    ]);
  });

  it('appears and disappears', () => {
    expect(fields({}, { ios })).toEqual([
      {
        area: 'apps',
        kind: 'added',
        title: 'iPhone and iPad',
        fields: [
          { field: 'Newest in the store', before: undefined, after: '1.2.0' },
          { field: 'Oldest that still saves', before: undefined, after: '1.0.0' },
        ],
      },
    ]);
    expect(fields({ ios }, {})).toEqual([{ area: 'apps', kind: 'removed', title: 'iPhone and iPad', fields: [] }]);
  });
});

describe('a changed festival', () => {
  const quest = (patch: Partial<QuestDef>): EventDef['quests'] => [{ ...named.quests[0]!, ...patch }, named.quests[1]!];
  const edits: Array<[string, Partial<EventDef>]> = [
    ['name', { name: 'Kite Days' }],
    ['tagline', { tagline: 'Hold on!' }],
    ['description', { description: 'Another text.' }],
    ['window', { window: { start: '06-01', end: '06-15' } }],
    ['kind of window', { window: { from: '2027-06-01', to: '2027-06-14' } }],
    ['share', { spawnShare: 0.2 }],
    ['bonus', { bonus: { buttons: 1.5 } }],
    ['no bonus', { bonus: {} }],
    ['creatures', { species: [creature.id] }],
    ['icon', { theme: { ...named.theme, icon: 'kite' } }],
    ['sky', { theme: { ...named.theme, sky: ['#000000', '#ffffff'] } }],
    ['title of a quest', { quests: quest({ title: 'Look far' }) }],
    ['text of a quest', { quests: quest({ text: 'Another text.' }) }],
    ['goal of a quest', { quests: quest({ objective: { kind: 'purify', count: 4 } }) }],
    ['rewards of a quest', { quests: quest({ rewards: [{ type: 'buttons', amount: 81 }] }) }],
    ['order of the quests', withQuests(named, [...named.quests].reverse())],
    ['one quest less', { quests: named.quests.slice(0, 1) }],
    ['one more quest', { quests: addQuest(named, []).quests }],
  ];
  it.each(edits)('shows up: %s', (_, patch) => {
    const list = festival(patch);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ area: 'festivals', kind: 'changed' });
    expect(list[0]!.fields.length).toBeGreaterThan(0);
  });

  it('calls quests by the title that is published, also when the title itself changes', () => {
    expect(festival({ quests: quest({ text: 'Another text.' }) })[0]!.fields).toEqual([
      { field: 'Quest "Look up": text', before: 'Help three Brumigos on a windy day.', after: 'Another text.' },
    ]);
    expect(festival({ quests: quest({ title: 'Look far' }) })[0]!.fields).toEqual([
      { field: 'Quest "Look up": title', before: 'Look up', after: 'Look far' },
    ]);
  });

  it('calls a new quest by its id as long as the title is empty or not the only one', () => {
    const fieldsWith = (title: string): string[] => {
      const added = addQuest(named, []);
      const quests = added.quests.map((q, i) => (i === 2 ? { ...q, title } : q));
      return festival({ quests })[0]!.fields.map((f) => f.field);
    };
    const { id } = addQuest(named, []).quests[2]!;
    expect(fieldsWith('')).toContain(`Quest ${id}: goal`);
    expect(fieldsWith(named.quests[1]!.title)).toContain(`Quest ${id}: goal`);
    expect(fieldsWith('Let go')).toContain('Quest "Let go": goal');
  });

  it('shows fields that this console does not know', () => {
    const strange = { ...named, music: 'waltz' } as EventDef;
    expect(diff({ events: [strange] })[0]!.fields).toEqual([{ field: 'music', before: undefined, after: 'waltz' }]);
  });

  it('shows the stored data when two versions read the same', () => {
    const list = festival({ spawnShare: 0.001 });
    expect(list[0]!.fields).toEqual([{ field: 'Data', before: expect.any(String), after: expect.any(String) }]);
  });
});

it('every kind of change is found, and only real ones', () => {
  const edits: Array<[Area, Partial<LiveConfig>]> = [
    ['multipliers', { multipliers: { ...before.multipliers, spawn: 0.9 } }],
    ['flags', { flags: { sellShortcuts: false } }],
    ['shop', { hiddenOffers: [offer.id] }],
    ['shop', { offers: [{ ...offer, name: 'Renamed' }] }],
    ['creatures', { disabledSpecies: [creature.id] }],
    ['announcements', { announcements: [announcementWith({ to: NOW + 1 })] }],
    ['apps', { apps: { web: { newest: '1.0.0', oldest: '1.0.0' } } }],
    ['festivals', { events: [] }],
    ['festivals', { disabledEvents: [rawContent.events[0]!.id] }],
  ];
  for (const [area, patch] of edits) {
    expect(sameData(before, { ...before, ...patch })).toBe(false);
    expect(diff(patch).map((c) => c.area)).toEqual([area]);
    expect(AREA_NAMES[area]).toBeTruthy();
  }
});

describe('small parts', () => {
  it('treats empty and missing texts as the same', () => {
    expect(
      compareFields(
        [
          ['a', ''],
          ['b', 'x'],
          ['c', '1'],
        ],
        [
          ['b', 'x'],
          ['c', '2'],
          ['d', ''],
        ],
      ),
    ).toEqual([{ field: 'c', before: '1', after: '2' }]);
  });

  it('writes the time of a festival', () => {
    expect(windowText({ start: '12-20', end: '01-06' })).toBe('20 Dec to 6 Jan, every year');
    expect(windowText({ from: '2026-10-01', to: '2026-10-04' }).replaceAll('\u00a0', ' ')).toBe(
      '1 Oct 2026 to 4 Oct 2026, once',
    );
  });
});
