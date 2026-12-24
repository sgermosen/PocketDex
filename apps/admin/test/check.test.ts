/** What the console refuses to publish, and what it only warns about. */
import { rawContent } from '@game/content';
import type { Announcement, EventDef, LiveConfig } from '@game/core';
import { BALANCE, DAY } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { DraftCheck } from '../src/live/check.ts';
import {
  ANNOUNCEMENT_LIMITS,
  BONUS_LIMITS,
  checkDraft,
  isDay,
  isMonthDay,
  newProblems,
  windowProblem,
} from '../src/live/check.ts';
import { addQuest } from '../src/live/festival.ts';
import { announcementWith, festivalWith, liveWith, NOW } from './support/live.ts';

const check = (patch: Partial<LiveConfig>): DraftCheck => checkDraft(liveWith(patch), rawContent, NOW);
const checkFestival = (patch: Partial<EventDef>): DraftCheck => check({ events: [festivalWith(patch)] });
const checkAnnouncement = (patch: Partial<Announcement>): DraftCheck =>
  check({ announcements: [announcementWith(patch)] });
const errorsOf = (found: DraftCheck): string[] => found.errors.map((p) => `${p.where}: ${p.message}`);
const warningsOf = (found: DraftCheck): string[] => found.warnings.map((p) => `${p.where}: ${p.message}`);

it('the game as it is shipped can always be published', () => {
  expect(check({})).toEqual({ errors: [], warnings: [] });
});

describe('a festival', () => {
  const at = 'festival kite-week';

  it('can be published when everything is filled in', () => {
    expect(checkFestival({}).errors).toEqual([]);
  });

  it('needs all of its texts', () => {
    expect(errorsOf(checkFestival({ name: '', tagline: ' ', description: '' }))).toEqual([
      `${at} name: is empty`,
      `${at} tagline: is empty`,
      `${at} description: is empty`,
    ]);
  });

  it('keeps to the length and the words of the game', () => {
    const long = errorsOf(checkFestival({ name: 'K'.repeat(41) }));
    expect(long).toEqual([`${at} name: has 41 characters, at most 40 are allowed`]);
    const pressure = errorsOf(checkFestival({ tagline: 'Hurry up, this is your last chance' }));
    expect(pressure).toHaveLength(1);
    expect(pressure[0]).toContain('forbidden words');
  });

  it.each<[string, EventDef['window'], string]>([
    ['a day that does not exist', { start: '02-30', end: '03-02' }, 'needs a first and a last day'],
    ['a missing day', { from: '2026-10-01', to: '' }, 'needs a first and a last day'],
    ['an end before the start', { from: '2026-10-04', to: '2026-10-01' }, 'ends before it starts'],
  ])('cannot have %s', (_, window, message) => {
    expect(errorsOf(checkFestival({ window }))).toEqual([`${at}: ${message}`]);
  });

  it('may run into the new year', () => {
    expect(checkFestival({ window: { start: '12-20', end: '01-06' } }).errors).toEqual([]);
  });

  it('cannot promise wild creatures that it does not have', () => {
    expect(errorsOf(checkFestival({ spawnShare: 0.2 }))).toEqual([
      `${at}: has no creatures that may appear, so its share of wild creatures must be 0`,
    ]);
  });

  it('cannot borrow the creatures of another one', () => {
    const { id } = rawContent.species.find((s) => s.eventId)!;
    expect(errorsOf(checkFestival({ species: [id] }))).toEqual([`${at}: lists "${id}", which does not belong to it`]);
  });

  it('keeps its bonus within limits', () => {
    const { min, max } = BONUS_LIMITS;
    for (const times of [min, 1.25, max]) expect(checkFestival({ bonus: { light: times } }).errors).toEqual([]);
    for (const times of [min - 0.01, max + 0.01, Number.NaN])
      expect(errorsOf(checkFestival({ bonus: { light: times } }))).toEqual([
        `${at}: has a bonus for light outside ${min} to ${max}`,
      ]);
  });

  it('needs complete quests', () => {
    const { quests } = addQuest(festivalWith(), []);
    expect(errorsOf(checkFestival({ quests }))).toEqual([
      'quest kite-week-1 title: is empty',
      'quest kite-week-1 text: is empty',
    ]);
    const complete = quests.map((q) => ({ ...q, title: 'Look up', text: 'Help three Brumigos on a windy day.' }));
    expect(checkFestival({ quests: complete }).errors).toEqual([]);
    const unknown = complete.map((q) => ({ ...q, rewards: [{ type: 'item' as const, id: '', qty: 1 }] }));
    expect(errorsOf(checkFestival({ quests: unknown }))).toEqual(['quest kite-week-1: gives an unknown item ""']);
  });

  it('is allowed to be empty, with a warning', () => {
    const { bonus: _bonus, ...plain } = festivalWith();
    const found = check({ events: [plain] });
    expect(found.errors).toEqual([]);
    expect(warningsOf(found)).toContain(
      `${at}: has no creatures, no quests and no bonus: families will hardly notice it`,
    );
  });

  it('warns that texts written here are English only', () => {
    expect(warningsOf(checkFestival({})).join()).toMatch(/in English for everybody.*Spanish/);
  });

  it('that lost all its creatures cannot keep its share of them', () => {
    const shipped = rawContent.events.find((e) => e.spawnShare > 0)!;
    const found = errorsOf(check({ disabledSpecies: [...shipped.species] }));
    expect(found).toContain(
      `festival ${shipped.id}: has no creatures that may appear, so its share of wild creatures must be 0`,
    );
  });
});

describe('an announcement', () => {
  const at = 'announcement "Thank you!"';

  it('can be published when it is complete', () => expect(checkAnnouncement({})).toEqual({ errors: [], warnings: [] }));

  it('needs a title and a text', () => {
    expect(errorsOf(checkAnnouncement({ title: '', body: '' }))).toEqual([
      'announcement "1" title: is empty',
      'announcement "1" text: is empty',
    ]);
  });

  it('keeps to the length that the app can show', () => {
    const { title, body } = ANNOUNCEMENT_LIMITS;
    expect(checkAnnouncement({ title: 'T'.repeat(title), body: 'b'.repeat(body) }).errors).toEqual([]);
    expect(checkAnnouncement({ title: 'T'.repeat(title + 1) }).errors).toHaveLength(1);
    expect(checkAnnouncement({ body: 'b'.repeat(body + 1) }).errors).toHaveLength(1);
  });

  it('never puts anybody under pressure', () => {
    expect(errorsOf(checkAnnouncement({ body: 'Buy now, or your friend misses you!' }))[0]).toMatch(
      /^announcement "Thank you!" text: uses "Buy now"/,
    );
  });

  it('ends after it starts', () => {
    expect(errorsOf(checkAnnouncement({ to: NOW - 2 * DAY }))).toEqual([`${at}: must end after it starts`]);
    expect(errorsOf(checkAnnouncement({ from: Number.NaN }))).toEqual([`${at}: must end after it starts`]);
    expect(warningsOf(checkAnnouncement({ from: NOW - 3 * DAY, to: NOW - DAY }))).toEqual([`${at}: is already over`]);
  });
});

describe('numbers, creatures and offers', () => {
  const { min, max } = BALANCE.live;
  const light = (value: number): DraftCheck => check({ multipliers: { light: value, buttons: 1, xp: 1, spawn: 1 } });

  it('refuses multipliers outside the limits of the game', () => {
    for (const value of [min - 0.01, max + 0.01, 0, -1, Number.NaN])
      expect(errorsOf(light(value))).toEqual([`multiplier "Light from walking": must be between ${min} and ${max}`]);
    for (const value of [min, max]) expect(light(value).errors).toEqual([]);
  });

  it('warns about multipliers that nobody has played through', () => {
    expect(warningsOf(light(max))).toEqual([
      'multiplier "Light from walking": is far away from the balance that was tested',
    ]);
    expect(light(1.5).warnings).toEqual([]);
  });

  it('never leaves a globe without creatures', () => {
    const globe = rawContent.realms[0]!;
    const wild = rawContent.species.filter((s) => s.realm === globe.id && s.rarity !== 'legendary').map((s) => s.id);
    expect(errorsOf(check({ disabledSpecies: wild }))).toContain(
      `globe ${globe.name}: has no creature left that may appear`,
    );
    const few = check({ disabledSpecies: wild.slice(2) });
    expect(errorsOf(few)).toEqual([]);
    expect(warningsOf(few).join()).toMatch(new RegExp(`globe ${globe.name}: keeps only \\d creatures? of \\d+`));
    expect(check({ disabledSpecies: wild.slice(0, 1) })).toEqual({ errors: [], warnings: [] });
  });

  it('warns about ids that this version of the game does not have', () => {
    const found = check({ hiddenOffers: ['old-offer'], disabledSpecies: ['old-one'], disabledEvents: ['old-days'] });
    expect(found.errors).toEqual([]);
    expect(warningsOf(found)).toEqual([
      'hidden offer: "old-offer" is not in this version of the game',
      'resting creature: "old-one" is not in this version of the game',
      'switched off festival: "old-days" is not in this version of the game',
    ]);
  });

  it('checks changed offers like shipped ones', () => {
    const offer = { ...rawContent.offers[0]!, name: '' };
    expect(errorsOf(check({ offers: [offer] }))).toEqual([`offer ${offer.id} name: is empty`]);
  });
});

describe('small parts', () => {
  it('blames nobody for problems that were there before', () => {
    const broken = { ...rawContent, starters: ['nobody'] };
    expect(newProblems(broken, { ...broken })).toEqual([]);
    expect(newProblems(rawContent, broken).length).toBeGreaterThan(0);
  });

  it('knows which days exist', () => {
    expect(['01-01', '02-29', '12-31'].map(isMonthDay)).toEqual([true, true, true]);
    expect(['', '2-3', '02-30', '13-01', '00-10', '06-31'].some(isMonthDay)).toBe(false);
    expect(['2028-02-29', '2026-12-31'].map(isDay)).toEqual([true, true]);
    expect(['2026-02-29', '26-01-01', '2026-1-1', ''].some(isDay)).toBe(false);
  });

  it('accepts a festival of a single day', () => {
    expect(windowProblem({ from: '2026-10-01', to: '2026-10-01' })).toBeUndefined();
    expect(windowProblem({ start: '10-01', end: '10-01' })).toBeUndefined();
  });
});
