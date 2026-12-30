/** Changing the live configuration, and what happens when two people do it at the same time. */
import { rawContent } from '@game/content';
import type { LiveConfig } from '@game/core';
import { describe, expect, it } from 'vitest';
import {
  byId,
  contentWithDraft,
  dropFestival,
  festivalsOf,
  offersOf,
  putFestival,
  rebase,
  sameData,
  setMember,
} from '../src/live/config.ts';
import { announcementWith, festivalWith, frozen, liveWith } from './support/live.ts';

const shipped = rawContent.events[0]!;

describe('festivals in a draft', () => {
  const live = frozen(liveWith());

  it('are added behind the shipped ones', () => {
    const next = putFestival(live, festivalWith(), rawContent);
    expect(next.events).toEqual([festivalWith()]);
    expect(festivalsOf(rawContent, next).at(-1)).toEqual(festivalWith());
    expect(festivalsOf(rawContent, next)).toHaveLength(rawContent.events.length + 1);
  });

  it('take the place of the shipped one with the same id', () => {
    const mine = { ...shipped, tagline: 'Something else' };
    const next = putFestival(live, mine, rawContent);
    expect(festivalsOf(rawContent, next)).toHaveLength(rawContent.events.length);
    expect(byId(festivalsOf(rawContent, next), shipped.id)).toEqual(mine);
  });

  it('are not stored when they are the same as the shipped one', () => {
    const changed = putFestival(live, { ...shipped, tagline: 'Something else' }, rawContent);
    expect(putFestival(changed, structuredClone(shipped), rawContent).events).toEqual([]);
  });

  it('go back to the shipped version when they are dropped, and stay switched off', () => {
    const changed = { ...putFestival(live, { ...shipped, name: 'Other' }, rawContent), disabledEvents: [shipped.id] };
    const next = dropFestival(frozen(changed), shipped.id, rawContent);
    expect(byId(festivalsOf(rawContent, next), shipped.id)).toEqual(shipped);
    expect(next.disabledEvents).toEqual([shipped.id]);
  });

  it('leave nothing behind when a new one is deleted', () => {
    const { id } = festivalWith();
    const changed = { ...putFestival(live, festivalWith(), rawContent), disabledEvents: [shipped.id, id] };
    expect(dropFestival(changed, id, rawContent)).toEqual({ ...live, disabledEvents: [shipped.id] });
  });

  it('and offers are both part of what the content check looks at', () => {
    const offer = { ...rawContent.offers[0]!, name: 'Renamed' };
    const draft = liveWith({ events: [festivalWith()], offers: [offer] });
    expect(offersOf(rawContent, draft)[0]).toEqual(offer);
    const all = contentWithDraft(rawContent, draft);
    expect(all.offers).toHaveLength(rawContent.offers.length);
    expect(all.events).toHaveLength(rawContent.events.length + 1);
    expect(all.species).toBe(rawContent.species);
  });
});

describe('small parts', () => {
  it('adds and removes ids without doubles', () => {
    const ids = frozen(['a', 'b']);
    expect(setMember(ids, 'c', true)).toEqual(['a', 'b', 'c']);
    expect(setMember(ids, 'a', true)).toEqual(['a', 'b']);
    expect(setMember(ids, 'a', false)).toEqual(['b']);
    expect(setMember(ids, 'x', false)).toEqual(['a', 'b']);
  });

  it('compares data and not the order of the keys', () => {
    expect(sameData({ a: 1, b: [1, { c: 2 }] }, { b: [1, { c: 2 }], a: 1 })).toBe(true);
    expect(sameData({ a: 1 }, { a: 1, b: undefined })).toBe(true);
    expect(sameData([1, 2], [2, 1])).toBe(false);
    expect(sameData([], {})).toBe(false);
    expect(sameData({ a: null }, { a: {} })).toBe(false);
    expect(sameData(null, undefined)).toBe(false);
  });
});

describe('when somebody else has published in the meantime', () => {
  const old = frozen(
    liveWith({
      multipliers: { light: 1, buttons: 1, xp: 1, spawn: 1 },
      flags: { sellShortcuts: true, tradeFair: false },
      hiddenOffers: ['one', 'two'],
      disabledSpecies: ['sleepy'],
      announcements: [announcementWith({ id: 'a' }), announcementWith({ id: 'b' })],
      events: [festivalWith({ id: 'kites' }), festivalWith({ id: 'boats' })],
    }),
  );
  const change = (patch: Partial<LiveConfig>): LiveConfig => frozen({ ...old, ...patch });

  it('nothing of mine changes what they did, if I did nothing', () => {
    const theirs = change({ version: 8, flags: { sellShortcuts: false }, hiddenOffers: [], events: [] });
    expect(rebase(old, old, theirs)).toEqual(theirs);
  });

  it('my changes stay when they only published something else', () => {
    const mine = change({ hiddenOffers: ['one'], disabledSpecies: ['sleepy', 'tired'], events: [] });
    const theirs = change({ version: 8, flags: { sellShortcuts: false, tradeFair: false } });
    expect(rebase(old, mine, theirs)).toEqual({ ...mine, version: 8, flags: theirs.flags });
  });

  it('both sides are kept as long as they touch different things in one list', () => {
    const mine = change({
      multipliers: { ...old.multipliers, light: 1.5 },
      hiddenOffers: ['two', 'three'],
      announcements: [announcementWith({ id: 'a', title: 'Mine' }), old.announcements[1]!],
    });
    const theirs = change({
      version: 8,
      multipliers: { ...old.multipliers, xp: 2 },
      hiddenOffers: ['one', 'two', 'four'],
      announcements: [old.announcements[0]!, announcementWith({ id: 'c' })],
    });
    const both = rebase(old, mine, theirs);
    expect(both.multipliers).toEqual({ light: 1.5, buttons: 1, xp: 2, spawn: 1 });
    expect([...both.hiddenOffers].sort()).toEqual(['four', 'three', 'two']);
    expect(both.announcements).toEqual([announcementWith({ id: 'a', title: 'Mine' }), announcementWith({ id: 'c' })]);
  });

  it('keeps the versions of the app of both: one of us looks after iPhones, the other one after Android', () => {
    const ios = { newest: '1.2.0', oldest: '1.0.0' };
    const android = { newest: '1.1.0', oldest: '1.0.0' };
    const start = change({ apps: { ios, android } });
    const mine = { ...start, apps: { ios: { ...ios, newest: '1.3.0' }, android } };
    const theirs = { ...start, version: 8, apps: { ios, android: { ...android, newest: '1.3.0' } } };
    expect(rebase(start, mine, theirs).apps).toEqual({ ...mine.apps, ...{ android: theirs.apps.android } });
  });

  it('my version wins where both changed the same entry, and the difference will show it', () => {
    const mine = change({ events: [festivalWith({ id: 'kites', name: 'Mine' }), old.events[1]!] });
    const theirs = change({ version: 8, events: [festivalWith({ id: 'kites', name: 'Theirs' }), old.events[1]!] });
    expect(rebase(old, mine, theirs).events.map((e) => e.name)).toEqual(['Mine', old.events[1]!.name]);
  });

  it('what I have deleted stays deleted, and what they have deleted does not come back', () => {
    const mine = change({ announcements: [old.announcements[1]!], flags: { sellShortcuts: true } });
    const theirs = change({ version: 8, announcements: [old.announcements[0]!] });
    const both = rebase(old, mine, theirs);
    expect(both.announcements).toEqual([]);
    expect(both.flags).toEqual({ sellShortcuts: true });
  });
});
