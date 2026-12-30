import type { AtlasPack } from '@game/core';
import { DAY, dayKey, unproject } from '@game/core';
import type { PlacedGlobe } from '@game/globe';
import { decodeShare, encodeShare, flavourOf, packsFor } from '@game/globe';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Services } from '../src/contracts/services.ts';
import { NetError } from '../src/contracts/services.ts';
import { SECURE } from '../src/services/shared/keys.ts';
import type { Device } from '../src/state/device.ts';
import { createDeviceStore, DEFAULT_SETTINGS } from '../src/state/device.ts';
import { createRegions } from '../src/state/regions.ts';
import { MemorySecure } from './support/memory.ts';
import { Phone } from './support/phone.ts';
import { settled } from './support/time.ts';

const GLOBE: PlacedGlobe = { center: { lat: 48.2, lng: 11.6 }, radiusM: 800, salt: 'c2FsdHNhbHRzYWx0c2FsdA' };
const ELSEWHERE: PlacedGlobe = { ...GLOBE, center: { lat: 40.4, lng: -3.7 } };
const ATLAS = 'GET /v1/atlas/12/:x/:y';

describe('what belongs to this phone', () => {
  let phone: Phone;
  let secure: MemorySecure;
  let device: Device;
  let volumes: unknown;
  let vibrates: boolean | null;
  let spoken: string[];
  let grownUpSays: boolean | Promise<boolean>;
  let questions: Array<{ reason: string; question: boolean | undefined }>;
  let kid: boolean;
  let maps: Array<{ globe: PlacedGlobe | null; packs: number }>;
  let salts: number;
  const now = () => device.store.getState();

  const open = async (): Promise<void> => {
    device = createDeviceStore({
      services: {
        local: phone.local,
        secure,
        clock: { now: () => phone.time.now, tz: () => 0 },
        audio: { setVolumes: (v: unknown) => void (volumes = v) } as Services['audio'],
        haptics: { enable: (on: boolean) => void (vibrates = on) } as Services['haptics'],
        device: {
          locales: () => ['fr-CH', 'es-MX', 'en-GB'],
          async confirmGrownUp(reason: string, options?: { question?: boolean }) {
            questions.push({ reason, question: options?.question });
            return grownUpSays;
          },
        } as Services['device'],
      },
      game: phone.game.store,
      regions: createRegions({
        local: () => phone.local,
        net: () => phone.server.net,
        secure: () => secure,
        today: () => dayKey({ now: phone.time.now, tz: 0 }),
      }),
      isKid: () => kid,
      random: (n) => new Uint8Array(n).fill(++salts),
      speak: (locale) => spoken.push(locale),
      timers: phone.time,
    });
    device.onMap((globe, packs) => maps.push({ globe, packs: packs.length }));
    await device.open();
  };

  beforeEach(async () => {
    phone = new Phone();
    phone.server.routes[ATLAS] = ({ params }): AtlasPack => ({
      id: `12/${params!.x}/${params!.y}`,
      origin: { lat: 0, lng: 0 },
      roads: [],
      parks: [],
      water: [],
      buildings: [],
      spots: [],
      attribution: 'OpenStreetMap',
      fetchedAt: 1,
    });
    secure = new MemorySecure();
    spoken = [];
    questions = [];
    maps = [];
    salts = 0;
    grownUpSays = true;
    kid = false;
    vibrates = null;
    await phone.game.open('en');
    phone.store.startGuest({ ageBand: 'adult' });
    await open();
  });

  describe('settings', () => {
    it('start with the first language of the phone that the game speaks', () => {
      expect(now().settings).toEqual(DEFAULT_SETTINGS);
      expect(now().locale).toBe('es-MX');
      expect(spoken).toEqual(['es-MX']);
      expect(volumes).toEqual({ music: 0.6, sounds: 0.85 });
    });

    it('work at once and are still there after a restart', async () => {
      now().change({ music: 0, haptics: false, locale: 'en' });
      expect(volumes).toEqual({ music: 0, sounds: 0.85 });
      expect(vibrates).toBe(false);
      expect(now().locale).toBe('en');
      expect(phone.player.profile.locale).toBe('en');
      await phone.time.pass(1);
      await open();
      expect(now().settings).toEqual({ ...DEFAULT_SETTINGS, music: 0, haptics: false, locale: 'en' });
      expect(now().locale).toBe('en');
    });

    it('get new ones from an update of the app', async () => {
      await phone.local.set('settings', { music: 0.1 });
      await open();
      expect(now().settings).toEqual({ ...DEFAULT_SETTINGS, music: 0.1 });
    });
  });

  describe('the door to the parent area', () => {
    it('stays open for a while and then asks again', async () => {
      expect(await now().askGrownUp('Settings')).toBe(true);
      expect(await now().askGrownUp('Settings')).toBe(true);
      expect(questions).toHaveLength(1);
      phone.time.now += 6 * 60_000;
      await now().askGrownUp('Settings');
      expect(questions).toHaveLength(2);
      now().closeParentArea();
      await now().askGrownUp('Settings');
      expect(questions).toHaveLength(3);
    });

    it('asks one question at a time, and everybody who waits gets the answer', async () => {
      const both = Promise.all([now().askGrownUp('Rules'), now().askGrownUp('Rules')]);
      expect(await both).toEqual([true, true]);
      expect(questions).toHaveLength(1);
      now().closeParentArea();
      grownUpSays = false;
      expect(await Promise.all([now().askGrownUp('Rules'), now().askGrownUp('Report')])).toEqual([false, false]);
      expect(questions).toHaveLength(2);
    });

    it('asks before every purchase, and a yes keeps the rooms open', async () => {
      await now().askGrownUp('Settings');
      phone.time.now += 4 * 60_000;
      expect(await device.confirm('Buying')).toBe(true);
      expect(questions.map(({ reason }) => reason)).toEqual(['Settings', 'Buying']);
      phone.time.now += 4 * 60_000;
      expect(await now().askGrownUp('Settings')).toBe(true);
      expect(questions).toHaveLength(2);
    });

    it('does not push away the question of a purchase when the five minutes are over', async () => {
      let say: (yes: boolean) => void = () => undefined;
      grownUpSays = new Promise((done) => (say = done));
      const buying = device.confirm('Buying');
      const staying = now().askGrownUp('Still here?');
      await settled();
      expect(questions.map(({ reason }) => reason)).toEqual(['Buying']);
      say(true);
      // whoever has just agreed to a purchase is here
      expect(await Promise.all([buying, staying])).toEqual([true, true]);
      expect(questions).toHaveLength(1);

      now().closeParentArea();
      grownUpSays = new Promise((done) => (say = done));
      const again = device.confirm('Buying');
      const still = now().askGrownUp('Still here?');
      await settled();
      grownUpSays = true;
      say(false);
      expect(await Promise.all([again, still])).toEqual([false, true]);
      expect(questions.map(({ reason }) => reason).slice(1)).toEqual(['Buying', 'Still here?']);
    });

    it('stays closed for everybody else', async () => {
      grownUpSays = false;
      expect(await now().askGrownUp('Settings')).toBe(false);
      expect(now().parentUntil).toBe(0);
    });

    it('does not trust the finger of a child on the phone of the child', async () => {
      kid = true;
      await now().askGrownUp('Settings');
      expect(questions[0]!.question).toBe(true);
    });
  });

  describe('the globe', () => {
    it('is placed by grown-ups only', async () => {
      await expect(now().placeGlobe(GLOBE)).rejects.toThrow(/grown-up/);
      expect(now().globe).toBeNull();
      expect(secure.items.has(SECURE.globe)).toBe(false);
    });

    it('may take longer than five minutes, with a second yes', async () => {
      await now().askGrownUp('Place the globe');
      phone.time.now += 6 * 60_000;
      await expect(now().placeGlobe(GLOBE)).rejects.toThrow(/grown-up/);
      await now().askGrownUp('Still here?');
      await now().placeGlobe(GLOBE);
      expect(questions).toHaveLength(2);
      expect(now().globe).toEqual(GLOBE);
    });

    it('is kept in secure storage, and its map is loaded once', async () => {
      await now().askGrownUp('Place the globe');
      await now().placeGlobe(GLOBE);
      const needed = packsFor(GLOBE).length;
      expect(now()).toMatchObject({ globe: GLOBE, region: 'ready' });
      // first a meadow, then the streets
      expect(maps).toEqual([
        { globe: GLOBE, packs: 0 },
        { globe: GLOBE, packs: needed },
      ]);
      expect(JSON.parse(secure.items.get(SECURE.globe)!)).toEqual(GLOBE);
      expect(phone.player.flavour).toBeGreaterThanOrEqual(0);
      const saved = [...phone.local.items].filter(([key]) => !key.startsWith('region/')).map(([, value]) => value);
      expect(saved.join()).not.toContain(GLOBE.salt);

      await open();
      expect(now()).toMatchObject({ globe: GLOBE, region: 'loading' });
      await device.loadRegions();
      expect(phone.server.count(ATLAS)).toBe(needed);
    });

    it('is ready when its streets are drawn, not when they have arrived', async () => {
      let finish: (shown: boolean) => void = () => undefined;
      device.onMap((_, packs) => (packs.length ? new Promise((done) => (finish = done)) : true));
      await now().askGrownUp('Place the globe');
      const placing = now().placeGlobe(GLOBE);
      await settled();
      // an old phone draws longer than an empty stage waits for its meadow
      await phone.time.pass(10_000);
      expect(maps).toHaveLength(2);
      expect(now().region).toBe('loading');
      finish(true);
      await placing;
      expect(now().region).toBe('ready');
    });

    it('never asks the server for more than the number of a region', async () => {
      await now().askGrownUp('Place the globe');
      await now().placeGlobe(GLOBE);
      expect(phone.server.requests.every((r) => r.body === undefined)).toBe(true);
    });

    it('gets its streets later when there is no network now', async () => {
      await now().askGrownUp('Place the globe');
      phone.server.online = false;
      await expect(now().placeGlobe(GLOBE)).rejects.toBeInstanceOf(NetError);
      expect(now()).toMatchObject({ globe: GLOBE, region: 'missing' });
      phone.server.online = true;
      await device.loadRegions();
      expect(now().region).toBe('ready');
      expect(maps.at(-1)!.packs).toBeGreaterThan(0);
    });

    describe('when its streets take their time', () => {
      const needed = packsFor(GLOBE).length;
      const meadow = { globe: GLOBE, packs: 0 };
      const streets = { globe: GLOBE, packs: needed };
      let arrive: () => void;
      beforeEach(async () => {
        const later = new Promise<void>((done) => (arrive = done));
        phone.server.before = () => later;
        secure.items.set(SECURE.globe, JSON.stringify(GLOBE));
        await open();
      });

      it('is a calm meadow after three seconds', async () => {
        const loading = device.loadRegions();
        await phone.time.pass(2_900);
        expect(maps).toEqual([]);
        await phone.time.pass(100);
        expect(maps).toEqual([meadow]);
        expect(now().region).toBe('loading');
        arrive();
        await loading;
        expect(maps).toEqual([meadow, streets]);
        expect(now().region).toBe('ready');
        await phone.time.pass(60_000);
        expect(maps).toHaveLength(2);
      });

      it('never loses streets that can be seen already', async () => {
        arrive();
        await device.loadRegions();
        phone.local.items.clear();
        phone.server.before = () => new Promise(() => undefined);
        // a grown-up has changed the size of the globe
        void device.loadRegions();
        await phone.time.pass(60_000);
        expect(maps).toEqual([streets]);
      });

      it('waits for the streets of the globe that stands now, not for those of the last one', async () => {
        void device.loadRegions();
        await phone.time.pass(1_000);
        await now().removeGlobe();
        await phone.time.pass(60_000);
        expect(maps).toEqual([{ globe: null, packs: 0 }]);
      });

      it('has a meadow already when there is no map of this region', async () => {
        delete phone.server.routes[ATLAS];
        const loading = device.loadRegions();
        await phone.time.pass(5_000);
        arrive();
        await expect(loading).rejects.toMatchObject({ code: 'notFound' });
        expect(now().region).toBe('missing');
        // asked again when the network comes back: nothing moves in front of the children
        await expect(device.loadRegions()).rejects.toBeInstanceOf(NetError);
        await phone.time.pass(60_000);
        expect(maps).toEqual([meadow]);
      });
    });

    it('has the streets that there are when one of its squares has no map', async () => {
      const [first, ...others] = packsFor(GLOBE);
      expect(others.length).toBeGreaterThan(0);
      const answer = phone.server.routes[ATLAS]!;
      phone.server.routes[ATLAS] = (options) => {
        if (first === `12/${options.params!.x}/${options.params!.y}`) throw new NetError('notFound', 'No map', 404);
        return answer(options);
      };
      await now().askGrownUp('Place the globe');
      await now().placeGlobe(GLOBE);
      expect(now().region).toBe('ready');
      expect(maps.at(-1)).toEqual({ globe: GLOBE, packs: others.length });
      // without a connection nobody knows yet what there is
      phone.local.items.clear();
      phone.server.online = false;
      await expect(device.loadRegions()).rejects.toMatchObject({ code: 'offline' });
      expect(now().region).toBe('missing');
    });

    it('leaves no trace of the old place', async () => {
      await now().askGrownUp('Place the globe');
      await now().placeGlobe(GLOBE);
      const shared = ['region/list', 'region/news'];
      const old = [...phone.local.items.keys()].filter((key) => key.startsWith('region/') && !shared.includes(key));
      expect(old).toHaveLength(packsFor(GLOBE).length);
      await now().placeGlobe(ELSEWHERE);
      expect(old.some((key) => phone.local.items.has(key))).toBe(false);
      for (const id of packsFor(GLOBE)) expect([...phone.local.items.values()].join()).not.toContain(id);
      await now().removeGlobe();
      expect([...phone.local.items.keys()].filter((key) => key.startsWith('region/'))).toEqual([]);
      expect(secure.items.has(SECURE.globe)).toBe(false);
      expect(now()).toMatchObject({ globe: null, region: 'none' });
    });

    it('does not say that it has gone when the phone could not forget it', async () => {
      await now().askGrownUp('Place the globe');
      await now().placeGlobe(GLOBE);
      const { remove } = secure;
      secure.remove = () => Promise.reject(new Error('The safe of the phone does not open'));
      await expect(now().removeGlobe()).rejects.toThrow('does not open');
      expect(now()).toMatchObject({ globe: GLOBE, region: 'ready' });
      expect(maps.at(-1)!.globe).toEqual(GLOBE);
      secure.remove = remove;
      await now().removeGlobe();
      expect(now().globe).toBeNull();
      expect(secure.items.has(SECURE.globe)).toBe(false);
    });

    it('moves to three other places a day. The fourth is refused before anything has changed', async () => {
      const places = [GLOBE, ELSEWHERE, { lat: -33.9, lng: 18.4 }, { lat: 60.2, lng: 24.9 }].map((place) =>
        'center' in place ? place : { ...GLOBE, center: place },
      );
      const [, , third, fourth] = places as [PlacedGlobe, PlacedGlobe, PlacedGlobe, PlacedGlobe];
      expect(new Set(places.map(({ center }) => flavourOf(center))).size).toBe(4);
      const everything = () => ({
        ...now(),
        saved: secure.items.get(SECURE.globe),
        maps: maps.length,
        flavour: phone.player.flavour,
      });
      await now().askGrownUp('Place the globe');
      for (const place of places.slice(0, 3)) await now().placeGlobe(place);
      const before = everything();
      expect(before.globe).toEqual(third);
      await expect(now().placeGlobe(fourth)).rejects.toMatchObject({ ok: false, error: 'dailyCap' });
      expect(everything()).toEqual(before);

      // larger, and one street further, is still the same neighbourhood
      const nearby = { ...third, radiusM: 1_200, center: { lat: third.center.lat + 0.001, lng: third.center.lng } };
      expect(flavourOf(nearby.center)).toBe(before.flavour);
      await now().placeGlobe(nearby);
      expect(now()).toMatchObject({ globe: nearby, region: 'ready' });

      phone.time.now += DAY;
      await now().askGrownUp('Place the globe');
      await now().placeGlobe(fourth);
      expect(now().globe).toEqual(fourth);
      expect(phone.player.flavour).toBe(flavourOf(fourth.center));
    });

    describe('its secret, which says where everybody stands', () => {
      const { center, radiusM } = GLOBE;
      const secret = () => now().globe!.salt;
      beforeEach(() => now().askGrownUp('Place the globe'));

      it('is a new one for every new place', async () => {
        await now().placeGlobe({ center, radiusM });
        const first = secret();
        expect(decodeShare(encodeShare(now().globe!))).toEqual(now().globe);
        await now().placeGlobe({ center: unproject(center, { x: 30, y: 0 }), radiusM });
        expect(secret()).not.toBe(first);
        await now().placeGlobe({ center, radiusM });
        expect(new Set([first, secret()]).size).toBe(2);
      });

      it('stays with another size, also when the middle has been on a little trip', async () => {
        await now().placeGlobe({ center, radiusM });
        const first = now().globe!;
        await now().placeGlobe({ center, radiusM: 1_200 });
        expect(now().globe).toEqual({ ...first, radiusM: 1_200 });
        // there and back again, and what the code for another phone has rounded
        const north = unproject(center, { x: 0, y: 300 });
        const east = unproject(north, { x: 300, y: 0 });
        const back = unproject(unproject(east, { x: 0, y: -300 }), { x: -300, y: 0 });
        expect(back).not.toEqual(center);
        await now().placeGlobe({ center: back, radiusM: 400 });
        expect(now().globe).toEqual({ ...first, radiusM: 400 });
      });

      it('comes along from another phone of the family', async () => {
        await now().placeGlobe({ center, radiusM });
        await now().placeGlobe(ELSEWHERE);
        expect(now().globe).toEqual(ELSEWHERE);
        const other = { ...ELSEWHERE, salt: 'b3RoZXJzYWx0b3RoZXJzYQ' };
        await now().placeGlobe(other);
        expect(now().globe).toEqual(other);
      });
    });

    it('can be placed before anybody plays on this phone', async () => {
      await phone.store.forget();
      await now().askGrownUp('Place the globe');
      await now().placeGlobe(GLOBE);
      expect(now()).toMatchObject({ globe: GLOBE, region: 'ready' });
    });

    it('refuses a map of another place', async () => {
      const answer = phone.server.routes[ATLAS]!;
      phone.server.routes[ATLAS] = (options) => ({ ...(answer(options) as AtlasPack), id: '12/1/1' });
      await now().askGrownUp('Place the globe');
      await expect(now().placeGlobe(GLOBE)).rejects.toThrow(/another region/);
      expect(now().region).toBe('missing');
    });

    describe('looking around before it stands', () => {
      const [here] = packsFor(GLOBE) as [string];
      const [there] = packsFor(ELSEWHERE) as [string];

      it('shows a square of the map without a grown-up, and keeps nothing', async () => {
        const before = [...phone.local.items.keys()];
        expect(await now().lookAround(there)).toMatchObject({ id: there, attribution: 'OpenStreetMap' });
        expect(phone.server.requests.filter(({ route }) => route === ATLAS)).toEqual([
          { route: ATLAS, body: undefined },
        ]);
        expect([...phone.local.items.keys()]).toEqual(before);
        expect(now()).toMatchObject({ globe: null, region: 'none' });
        expect(maps).toEqual([]);
      });

      it('takes what the phone has, and leaves it alone', async () => {
        await now().askGrownUp('Place the globe');
        await now().placeGlobe(GLOBE);
        const before = new Map(phone.local.items);
        phone.server.online = false;
        expect((await now().lookAround(here)).id).toBe(here);
        await expect(now().lookAround(there)).rejects.toBeInstanceOf(NetError);
        expect(phone.local.items).toEqual(before);
        expect(now().region).toBe('ready');
      });

      it('refuses a square of another place', async () => {
        const answer = phone.server.routes[ATLAS]!;
        phone.server.routes[ATLAS] = (options) => ({ ...(answer(options) as AtlasPack), id: '12/1/1' });
        await expect(now().lookAround(here)).rejects.toThrow(/another region/);
      });

      it('loads nothing twice: the streets are there at once, also when the network has gone', async () => {
        const seen = await Promise.all(packsFor(GLOBE).map((id) => now().lookAround(id)));
        phone.server.online = false;
        await now().askGrownUp('Place the globe');
        await now().placeGlobe(GLOBE, seen);
        expect(now()).toMatchObject({ globe: GLOBE, region: 'ready' });
        expect(phone.server.count(ATLAS)).toBe(seen.length);
        // from now on the phone keeps them
        await open();
        await device.loadRegions();
        expect(now().region).toBe('ready');
      });
    });

    it('asks only once for a square that is on its way already', async () => {
      let arrive = (): void => undefined;
      phone.server.before = () => new Promise<void>((done) => (arrive = done));
      const [first] = packsFor(GLOBE) as [string];
      const looking = now().lookAround(first);
      await now().askGrownUp('Place the globe');
      const placing = now().placeGlobe({ ...GLOBE, radiusM: 200 });
      await settled();
      expect(phone.server.count(ATLAS)).toBe(1);
      phone.server.before = () => undefined;
      arrive();
      await Promise.all([looking, placing]);
      expect(phone.server.count(ATLAS)).toBe(packsFor({ ...GLOBE, radiusM: 200 }).length);
    });

    it('can be placed again when the saved one cannot be read', async () => {
      secure.items.set(SECURE.globe, '{"center":{}}');
      await open();
      expect(now().globe).toBeNull();
      secure.items.set(SECURE.globe, 'nonsense');
      await open();
      expect(now().globe).toBeNull();
    });
  });
});
