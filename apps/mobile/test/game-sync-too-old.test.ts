/** An app that is too old for our server: the five ways to find out, and in none of them a step or a friend gets lost. */
import type { Creature, LiveConfig, PlayerState } from '@game/core';
import { createContent, DAY, DEFAULT_LIVE, defaultSafety, HOUR, SCHEMA_VERSION } from '@game/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SavedGame } from '../src/state/game/saved.ts';
import { GAME_KEY, LEFT_KEY } from '../src/state/game/saved.ts';
import { Phone } from './support/phone.ts';
import { friendsOf, meetUntil } from './support/walk.ts';

/** The last release has brought a globe with everybody who lives there. The server has it, the app gets it with its update. */
const release = vi.hoisted(() => ({ globe: '', somebody: '', other: '', isInTheApp: false }));
vi.mock('@game/content', async (original) => {
  const real = await original<typeof import('@game/content')>();
  const globe = real.rawContent.realms.at(-1)!.id;
  const [somebody, other] = real.rawContent.species.filter((one) => one.realm === globe);
  Object.assign(release, { globe, somebody: somebody!.id, other: other!.id });
  return {
    ...real,
    // only a phone asks in the language of somebody
    contentWith(live: LiveConfig, language?: string) {
      if (language === undefined || release.isInTheApp) return real.contentWith(live, language);
      const raw = real.rawContentIn(language);
      const species = raw.species.filter((one) => one.realm !== globe);
      return createContent({ ...raw, species, realms: raw.realms.filter(({ id }) => id !== globe) }, live);
    },
  };
});
beforeEach(() => {
  release.isInTheApp = false;
});

const SYNC = 'POST /v1/player/sync';
/** Only apps from this version on are good enough for the server. */
const liveFrom = (oldest: string, version = 2): LiveConfig => ({
  ...DEFAULT_LIVE,
  version,
  apps: { ios: { newest: '1.1.0', oldest } },
});
const family = async (): Promise<Phone> => {
  const phone = new Phone();
  await phone.signIn();
  phone.run({ type: 'outing.start', together: true });
  await phone.time.pass(5_000);
  return phone;
};
/** Somebody presses "update" in the store and opens the game again. */
async function update(phone: Phone): Promise<void> {
  await phone.game.settle();
  release.isInTheApp = true;
  phone.version = '1.1.0';
  phone.server.outdated = null;
  await phone.restart();
  await phone.time.pass(1_000);
}
const saved = (phone: Phone): Promise<SavedGame | null> => phone.local.get<SavedGame>(GAME_KEY);
const stranger = (over: Partial<Creature> = {}): Creature => ({
  uid: 'gift-1',
  speciesId: release.somebody,
  level: 1,
  love: 0,
  prismatic: false,
  size: 'normal',
  metAt: 0,
  metRealm: release.globe,
  origin: 'gift',
  buddyMeters: 0,
  sinceGlowUp: 0,
  ...over,
});
const seedOf = (speciesId: string) => ({ speciesId, pool: [], meters: 500, walked: 0, plantedAt: 0 });

interface Way {
  begins(phone: Phone): void | Promise<void>;
  /** What makes it right again besides the update. */
  ends?(phone: Phone): void;
  /** And this is there afterwards. */
  brings?(state: PlayerState): unknown;
}
const WAYS: Record<string, Way> = {
  'the number in the live settings': {
    async begins(phone) {
      phone.server.live = liveFrom('1.1.0');
      phone.server.outdated = {};
      await phone.game.refreshLive();
    },
  },
  'the server refuses': {
    begins(phone) {
      phone.server.outdated = {};
    },
  },
  'a save in a newer form': {
    begins(phone) {
      phone.server.change((state) => ({ ...state, schema: SCHEMA_VERSION + 1 }));
    },
    // the constant is the one of this version, so the form goes back instead
    ends(phone) {
      phone.server.change((state) => ({ ...state, schema: SCHEMA_VERSION }));
    },
  },
  'a friend whom this app does not know': {
    begins(phone) {
      phone.server.change((state) => ({ ...state, creatures: { ...state.creatures, 'gift-1': stranger() } }));
    },
    brings: (state) => state.creatures['gift-1'],
  },
  'somebody unknown who grows in a pot': {
    begins(phone) {
      const [first, ...pots] = phone.server.state.pots;
      const seed = seedOf(release.somebody);
      phone.server.change((state) => ({ ...state, pots: [{ ...first!, seed }, ...pots] }));
    },
    brings: (state) => state.pots[0]!.seed,
  },
  'a globe that this app does not know': {
    // the child has travelled there on a tablet with a newer app
    begins(phone) {
      const { globe } = release;
      phone.server.change((state) => ({
        ...state,
        realm: globe,
        realms: { ...state.realms, [globe]: { ...state.realms[globe]!, unlocked: true, introSeen: true } },
      }));
    },
    brings: (state) => state.realms[release.globe]!.introSeen,
  },
};

describe.each(Object.entries(WAYS))('too old, because: %s', (_, { begins, ends, brings }) => {
  it('plays on with everything, is silent, and after the update all of it is on the server', async () => {
    const phone = await family();
    meetUntil(phone, 2);
    await phone.time.pass(60_000);
    expect(phone.store.sync).toBe('synced');

    await begins(phone);
    const before = phone.player;
    meetUntil(phone, 5);
    const { realm, stats } = phone.player;
    const friends = friendsOf(phone.player);
    await phone.time.pass(2 * 60_000);
    expect(phone.store.sync).toBe('outdated');
    expect(friendsOf(phone.player)).toEqual(friends);
    expect(phone.player).toMatchObject({ realm, stats, schema: SCHEMA_VERSION });
    expect(stats.meters).toBeGreaterThan(before.stats.meters);

    // nobody asks again by itself, whatever is played and however often the phone goes into the pocket
    const asked = phone.server.requests.length;
    meetUntil(phone, 6);
    phone.game.sendSoon(0);
    await phone.time.pass(HOUR);
    await phone.game.settle();
    expect(phone.server.requests).toHaveLength(asked);
    expect((await saved(phone))!.queue.length).toBeGreaterThan(20);
    expect(phone.store.sync).toBe('outdated');
    const all = friendsOf(phone.player);
    const { meters } = phone.player.stats;

    ends?.(phone);
    await update(phone);
    expect(phone.store.sync).toBe('synced');
    expect(friendsOf(phone.server.state)).toEqual(expect.arrayContaining(all));
    expect(phone.server.state.stats.meters).toBeCloseTo(meters, 5);
    expect(phone.agrees).toBe(true);
    if (brings) expect(brings(phone.player)).toBeTruthy();
    expect(phone.store.wentBack).toBeNull();
  });
});

describe('an app that is too old', () => {
  /** Twenty moves that wait, and an answer that says no. */
  async function tooOld(alone: Phone['server']['outdated'] = {}): Promise<Phone> {
    const phone = await family();
    phone.server.outdated = alone;
    for (let i = 0; i < 10; i++) {
      phone.run({ type: 'flag', key: 'onboarded', value: i });
      phone.walk(20);
    }
    await phone.time.pass(2 * 60_000);
    expect(phone.store.sync).toBe('outdated');
    return phone;
  }

  it('sends everything as soon as the operators put the limit back, without a new start', async () => {
    const phone = await tooOld();
    phone.server.outdated = null;
    await phone.game.refreshLive();
    await phone.time.pass(1);
    expect(phone.store.sync).toBe('synced');
    expect(phone.server.state.stats.meters).toBeCloseTo(200, 5);
    expect(phone.agrees).toBe(true);
    // and from now on as usual
    phone.run({ type: 'flag', key: 'onboarded', value: 99 });
    await phone.time.pass(2_000);
    expect(phone.server.state.flags.onboarded).toBe(99);
  });

  it('asks once for every good reason: the app comes to the front, or somebody waits for the answer', async () => {
    const phone = await tooOld();
    const asked = phone.server.count(SYNC);
    phone.game.ask();
    await phone.time.pass(HOUR);
    expect(phone.server.count(SYNC)).toBe(asked + 1);
    await phone.store.syncNow();
    await phone.time.pass(HOUR);
    expect(phone.server.count(SYNC)).toBe(asked + 2);
    // and never with a move in the letter
    expect(phone.server.letters.slice(-2)).toEqual([[], []]);
    phone.server.outdated = null;
    phone.game.ask();
    await phone.time.pass(1);
    expect(phone.agrees).toBe(true);
  });

  it('gets the seeds of the coming days with every no, so that somebody waits on the map', async () => {
    const phone = await tooOld({ seeds: { '2026-10-20': 20 } });
    expect(phone.player.seeds).toMatchObject({ '2026-10-14': 7, '2026-10-15': 8, '2026-10-20': 20 });
    phone.server.outdated = { seeds: { '2026-10-29': 29 } };
    await phone.time.pass(9 * DAY);
    phone.game.ask();
    await phone.time.pass(1);
    expect(phone.player.seeds).toMatchObject({ '2026-10-29': 29 });
    // what the server gave does not wait in the queue as something that was played here
    await phone.game.settle();
    expect((await saved(phone))!.queue.every(({ cmd }) => !cmd.type.startsWith('sys.'))).toBe(true);
  });

  it('follows the rules of the grown-up, who may have changed them on another phone', async () => {
    const phone = await tooOld();
    const strict = { ...defaultSafety('tween'), radiusM: 300, trading: 'off' as const };
    phone.server.outdated = { safety: strict };
    phone.game.ask();
    await phone.time.pass(1);
    expect(phone.player.safety).toEqual(strict);
    expect(phone.store.sync).toBe('outdated');
  });

  it.each([{ seeds: { tomorrow: 'x' }, safety: { radiusM: 'far' } }, { seeds: [], safety: null }, 'something else'])(
    'stays with what it has when it cannot read what comes along: %j',
    async (alone) => {
      const phone = await family();
      const { seeds, safety } = phone.player;
      phone.server.outdated = alone as never;
      phone.run({ type: 'flag', key: 'onboarded', value: 1 });
      await phone.time.pass(2_000);
      expect(phone.store.sync).toBe('outdated');
      expect(phone.player).toMatchObject({ seeds, safety });
      expect(phone.player.flags.onboarded).toBe(1);
    },
  );

  it('knows its age without a network, too, also after a new start', async () => {
    const phone = await family();
    phone.server.live = liveFrom('1.1.0');
    await phone.game.refreshLive();
    expect(phone.store.sync).toBe('outdated');
    await phone.game.settle();
    phone.server.online = false;
    await phone.restart();
    expect(phone.store.sync).toBe('outdated');
    phone.version = '1.1.0';
    await phone.restart();
    expect(phone.store.sync).toBe('offline');
  });

  it('does nothing in the account any more, and says why', async () => {
    const phone = await tooOld();
    const call = vi.fn(async () => undefined);
    await expect(phone.store.onServer(call)).rejects.toMatchObject({ code: 'outdated', status: 426 });
    expect(call).not.toHaveBeenCalled();
    phone.server.outdated = null;
    await phone.store.onServer(call);
    expect(call).toHaveBeenCalledOnce();
    expect(phone.store.sync).toBe('synced');
  });

  it('never calls something a failure that the server has done', async () => {
    const phone = await family();
    phone.server.routes['POST /v1/gifts/:id/open'] = () => {
      phone.server.change((state) => ({ ...state, creatures: { ...state.creatures, 'gift-1': stranger() } }));
      return { gift: 'gift-1', player: phone.server.view() };
    };
    const open = () => phone.server.net.call('POST /v1/gifts/:id/open', { params: { id: 'gift-1' } });
    expect(await phone.store.onServer(open)).toMatchObject({ gift: 'gift-1' });
    expect(phone.store.sync).toBe('outdated');
    await update(phone);
    expect(phone.player.creatures['gift-1']).toMatchObject({ speciesId: release.somebody });
  });
});

describe('what a release brings for everybody', () => {
  it('makes no app too old: a globe that is asleep, quests, things and clothes', async () => {
    const phone = await family();
    // the server gives it to every player on the day of a release
    expect(phone.server.state.realms[release.globe]).toMatchObject({ unlocked: false });
    phone.server.change((state) => ({
      ...state,
      bag: { ...state.bag, 'star-net': 2 },
      wardrobe: { ...state.wardrobe, owned: [...state.wardrobe.owned, 'hat-of-tomorrow'] },
      quests: {
        ...state.quests,
        walk: [
          { id: 'q-of-tomorrow', objective: { kind: 'walk', meters: 300 }, progress: 0, claimed: false },
          ...state.quests.walk.slice(1),
        ],
      },
    }));
    phone.game.sendSoon(0);
    await phone.time.pass(1);
    expect(phone.store.sync).toBe('synced');
    expect(phone.player.bag['star-net']).toBe(2);
    phone.walk(100);
    await phone.time.pass(60_000);
    expect(phone.agrees).toBe(true);
  });

  it('leaves out whoever is only passing by and has no picture here, and forgets nobody else', async () => {
    const phone = await family();
    const visitor = { kind: 'walkby', ring: 0, prismatic: false, size: 'normal', placeSeed: 1, bornAt: 0 } as const;
    const expiresAt = phone.time.now + DAY;
    const trail = { ring: 0, prismatic: false, size: 'normal', metersLeft: 100, mistShare: 1, expiresAt } as const;
    const [known, unknown] = [phone.store.content.species[0]!.id, release.other];
    phone.server.change((state) => ({
      ...state,
      personal: [
        { ...visitor, id: 'p1', speciesId: unknown, expiresAt },
        { ...visitor, id: 'p2', speciesId: known, expiresAt },
      ],
      trails: [
        { ...trail, id: 't1', speciesId: unknown },
        { ...trail, id: 't2', speciesId: known },
      ],
      seedBox: [
        { id: 's1', speciesId: unknown, meters: 500 },
        { id: 's2', speciesId: known, meters: 500 },
      ],
    }));
    phone.game.sendSoon(0);
    await phone.time.pass(1);
    expect(phone.store.sync).toBe('synced');
    const here = ({ personal, trails, seedBox }: PlayerState) =>
      [personal, trails, seedBox].map((l) => l.map((x) => x.id));
    expect(here(phone.player)).toEqual([['p2'], ['t2'], ['s2']]);
    expect(here(phone.server.state)).toEqual([
      ['p1', 'p2'],
      ['t1', 't2'],
      ['s1', 's2'],
    ]);
    await update(phone);
    expect(here(phone.player)).toEqual([
      ['p1', 'p2'],
      ['t1', 't2'],
      ['s1', 's2'],
    ]);
  });
});

describe('a guest', () => {
  it('has nothing to do with the server, and never hears that the app is too old', async () => {
    const phone = new Phone();
    await phone.game.open('en');
    phone.store.startGuest({ ageBand: 'kid' });
    phone.server.live = liveFrom('9.0.0');
    phone.server.outdated = {};
    await phone.game.refreshLive();
    phone.walk(50);
    await phone.time.pass(HOUR);
    expect(phone.store.sync).toBe('guest');
    expect(phone.server.requests.map(({ route }) => route)).toEqual(['GET /v1/live']);
  });

  it('keeps the own game when the player of the account needs a newer app, and gets both right after the update', async () => {
    const phone = new Phone();
    await phone.game.open('en');
    phone.store.startGuest({ ageBand: 'adult' });
    phone.run({ type: 'outing.start', together: true });
    meetUntil(phone, 3);
    const here = friendsOf(phone.player);
    phone.server.imported = true;
    phone.server.change((state) => ({ ...state, creatures: { 'gift-1': stranger() } }));

    phone.session = { playerId: phone.server.state.id, role: 'adult' };
    const signsIn = phone.game.join(phone.server.state.id, 'import', async () => undefined);
    await expect(signsIn).rejects.toMatchObject({ code: 'outdated' });
    expect(phone.store).toMatchObject({ sync: 'outdated', phase: 'playing' });
    expect(friendsOf(phone.player)).toEqual(here);
    expect(await phone.local.get(LEFT_KEY)).toBeNull();
    phone.walk(20);
    await phone.time.pass(HOUR);
    expect(friendsOf(phone.player)).toEqual(here);

    await update(phone);
    await phone.time.pass(2 * 60_000);
    expect(phone.store.sync).toBe('synced');
    expect(Object.keys(phone.player.creatures)).toEqual(['gift-1']);
    // the account had a game of its own, so the one of the guest waits here, as always
    expect(friendsOf((await phone.local.get<SavedGame>(LEFT_KEY))!.state)).toEqual(here);
    expect(phone.outside).toBe(1);
  });
});
