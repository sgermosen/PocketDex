/**
 * What a newer server may send to an app that has been out for a year: things, tasks and festivals that this version has never heard of. They
 * may do nothing here, but they must not stop anything either, because nobody can teach an old app any more.
 */
import { describe, expect, it } from 'vitest';
import type { Command, EventDef, Grant, OfferDef, PlayerState, QuestDef, QuestState, Result } from '../src/index.ts';
import { DEFAULT_AVATAR, drawable, execute, MINUTE, withoutStrangers } from '../src/index.ts';
import { examples } from './support/examples.ts';
import { Play } from './support/play.ts';
import { toy, toyWith } from './support/toy-content.ts';

/** Words of a later version, where the compiler only knows those of today. */
const later = <T>(value: unknown): T => value as T;
const all = examples().map(([p, cmd], i) => [`${i} ${cmd.type}`, p, cmd] as const);
const answer = (p: Play, cmd: Command, state = p.state, content = toy): Result =>
  execute(state, cmd, { ...p.ctx, content, parent: true });
const said = (r: Result): string => (r.ok ? 'yes' : `${r.error}: ${r.message}`);

describe('a player from a newer server', () => {
  const task: QuestState = later({ id: 'sing', objective: { kind: 'sing', songs: 3 }, progress: 1, claimed: false });
  /** Everything that fits into the form of today under a name of tomorrow. Whoever changes the form itself raises SCHEMA_VERSION. */
  const news = (state: PlayerState, now: number): PlayerState => ({
    ...state,
    bag: { ...state.bag, 'moon-lamp': 2 },
    wardrobe: later({
      owned: [...state.wardrobe.owned, 'felt-cape'],
      equipped: { ...state.wardrobe.equipped, cape: 'felt-cape' },
    }),
    boosts: [...state.boosts, later({ stat: 'songs', multiplier: 2, until: now + 30 * MINUTE })],
    album: { ...state.album, 'moon-moth': { seen: 1, purified: 1, prismatic: 0 } },
    realms: { ...state.realms, moon: { unlocked: true, stage: 1, stages: {}, cleared: false, introSeen: false } },
    quests: {
      ...state.quests,
      walk: [...state.quests.walk, task],
      family: [...state.quests.family, { ...task, id: 'sing-together' }],
      events: { ...state.quests.events, 'moon-days:2026': [{ ...task, id: 'moon-song' }] },
    },
    flags: { ...state.flags, 'seen:moon': 1 },
    profile: { ...state.profile, avatar: later({ ...state.profile.avatar, hairColor: 'silver', beard: 'long' }) },
  });

  it.each(all)('does what was asked: %s', (_, p, cmd) => {
    const usual = answer(p, cmd);
    const now = answer(p, cmd, news(p.state, p.now));
    expect(said(now)).toBe(said(usual));
    if (!now.ok) return;
    // and keeps what it does not know
    const { bag, wardrobe, album, realms, flags } = now.state;
    expect(bag['moon-lamp']).toBe(2);
    expect(wardrobe).toMatchObject({ owned: expect.arrayContaining(['felt-cape']), equipped: { cape: 'felt-cape' } });
    expect([album['moon-moth']?.purified, realms['moon']?.stage, flags['seen:moon']]).toEqual([1, 1, 1]);
  });

  it('moves the goals that it knows, beside one that it does not', () => {
    const p = new Play({ now: '2026-10-14T10:00:00Z' }).outside();
    const walk: QuestState = {
      id: 'walk',
      objective: { kind: 'walk', meters: 1000 },
      progress: 0,
      claimed: false,
    };
    p.set((s) => void (s.quests.walk = [task, walk]));
    p.walk(200);
    expect(p.state.quests.walk.map(({ progress }) => Math.round(progress))).toEqual([1, 200]);
  });

  it('is put away without what no screen has words or pictures for', () => {
    const [, { state, now }] = all[0]!;
    const { quests, profile } = withoutStrangers(news(state, now), toy);
    expect(quests).toEqual({ ...state.quests, events: { ...state.quests.events, 'moon-days:2026': [] } });
    expect(profile).toEqual(state.profile);
  });

  it('a person wears what can be drawn here, and only the part of tomorrow looks like that of everybody', () => {
    const grandma = { ...DEFAULT_AVATAR, skin: 's7', hair: 'bun', hairColor: 'white', aid: 'glasses' } as const;
    expect(drawable(grandma)).toEqual(grandma);
    for (const part of ['body', 'skin', 'hair', 'hairColor', 'aid', 'color'] as const)
      expect(drawable(later({ ...grandma, [part]: 'silver' })), part).toEqual({
        ...grandma,
        [part]: DEFAULT_AVATAR[part],
      });
  });
});

describe('a festival and a shelf of the operators, made for a newer app', () => {
  const quest = (id: string, objective: unknown, rewards: unknown[]): QuestDef => ({
    ...toy.events[0]!.quests[0]!,
    id,
    objective: later(objective),
    rewards: later<Grant[]>(rewards),
    eventId: 'moon-days',
  });
  const festival: EventDef = {
    ...toy.events[0]!,
    id: 'moon-days',
    // every example plays while it is on
    window: { from: '2026-10-01', to: '2026-12-31' },
    species: ['moon-moth'],
    quests: [
      quest('moon-song', { kind: 'sing', songs: 3 }, [{ type: 'item', id: 'moon-lamp', qty: 1 }]),
      quest('moon-walk', { kind: 'walk', meters: 10 }, [
        { type: 'item', id: 'moon-lamp', qty: 1 },
        { type: 'cosmetic', id: 'felt-cape' },
        { type: 'song', id: 'lullaby' },
      ]),
      quest('moon-meeting', { kind: 'purify', count: 1, speciesId: 'moon-moth', element: 'moss' }, []),
    ],
  };
  const known = toy.offerById.get('apples')!;
  const offer = (id: string, grant: unknown): OfferDef => ({ ...known, id, grants: [...known.grants, later(grant)] });
  const offers = [
    offer('lamp', { type: 'item', id: 'moon-lamp', qty: 1 }),
    offer('cape', { type: 'cosmetic', id: 'felt-cape' }),
    offer('moth', { type: 'seed', speciesId: 'moon-moth', meters: 900 }),
    offer('song', { type: 'song', id: 'lullaby' }),
    offer('more-apples', { type: 'item', id: 'berry', qty: 1 }),
  ];
  const content = toyWith({ events: [festival], offers });

  it.each(all)('stop nothing: %s', (_, p, cmd) => {
    expect(said(answer(p, cmd, p.state, content))).toBe(said(answer(p, cmd)));
  });

  it('the tasks that can be done here are done, and their presents wait under their names for the update', () => {
    const p = new Play({ now: '2026-12-10T10:00:00Z', content }).outside();
    expect(p.state.quests.events['moon-days:2026-10-01']?.map(({ id }) => id)).toEqual(['moon-walk', 'moon-meeting']);
    p.walk(200);
    p.run({ type: 'quest.claim', id: 'moon-walk' });
    expect(p.state.bag['moon-lamp']).toBe(1);
    expect(p.state.wardrobe.owned).toContain('felt-cape');
  });

  it('nothing with an unknown thing lies on the shelf, and what was paid is still known by its name', () => {
    const ids = content.offers.map(({ id }) => id);
    expect(ids).toEqual([...toy.offers.map(({ id }) => id), 'more-apples']);
    expect([...content.offerById.keys()]).toEqual(ids);
    expect([...content.allOffersById.keys()]).toEqual([...toy.offerById.keys(), ...offers.map(({ id }) => id)]);
  });
});
