/** The map on the phone: asked for once a day, never changed during a walk, and the places that a grown-up has taken out. */
import type { AtlasPack, QuietCircle, Vec2 } from '@game/core';
import { DAY, dayKey, HOUR, MINUTE, project, unproject } from '@game/core';
import type { PlacedGlobe } from '@game/globe';
import { packsFor } from '@game/globe';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Services } from '../src/contracts/services.ts';
import { NetError } from '../src/contracts/services.ts';
import { SECURE } from '../src/services/shared/keys.ts';
import type { Device } from '../src/state/device.ts';
import { createDeviceStore } from '../src/state/device.ts';
import { createRegions } from '../src/state/regions.ts';
import { MemorySecure } from './support/memory.ts';
import { Phone } from './support/phone.ts';

/** Its circle lies in two squares. */
const GLOBE: PlacedGlobe = { center: { lat: 48.2, lng: 11.6 }, radiusM: 800, salt: 'c2FsdHNhbHRzYWx0c2FsdA' };
const SQUARES = packsFor(GLOBE);
const ATLAS = 'GET /v1/atlas/12/:x/:y';
const POS: Vec2 = { x: 120, y: -80 };

let phone: Phone;
let secure: MemorySecure;
let device: Device;
let maps: AtlasPack[][];
/** What our server has written down for each square. */
let taken: Record<string, QuietCircle[]>;
let tag: string;

const now = () => device.store.getState();
const asked = (): number => phone.server.count(ATLAS);
const quietOf = (packs: readonly AtlasPack[]): QuietCircle[] => packs.flatMap(({ quiet = [] }) => quiet);

async function start(): Promise<void> {
  device = createDeviceStore({
    services: {
      local: phone.local,
      secure,
      clock: { now: () => phone.time.now, tz: () => 0 },
      audio: { setVolumes: () => undefined } as unknown as Services['audio'],
      haptics: { enable: () => undefined } as unknown as Services['haptics'],
      device: { locales: () => ['en'], confirmGrownUp: async () => true } as unknown as Services['device'],
    },
    game: phone.game.store,
    regions: createRegions({
      local: () => phone.local,
      net: () => phone.server.net,
      secure: () => secure,
      today: () => dayKey({ now: phone.time.now, tz: 0 }),
    }),
    isKid: () => false,
    random: (n) => new Uint8Array(n),
    speak: () => undefined,
  });
  device.onMap((_, packs) => maps.push(packs));
  await device.open();
}
const later = (ms: number): void => void (phone.time.now += ms);

beforeEach(async () => {
  phone = new Phone();
  secure = new MemorySecure();
  maps = [];
  taken = {};
  tag = 'one';
  phone.server.routes[ATLAS] = ({ params }): AtlasPack => {
    const id = `12/${params!.x}/${params!.y}`;
    return {
      id,
      origin: { lat: 0, lng: 0 },
      roads: [],
      parks: [],
      water: [],
      buildings: [],
      spots: [],
      ...(taken[id] ? { quiet: taken[id] } : {}),
      attribution: tag,
      fetchedAt: 1,
    };
  };
  await phone.game.open('en');
  phone.store.startGuest({ ageBand: 'adult' });
  await start();
  await now().askGrownUp('Place the globe');
  await now().placeGlobe(GLOBE);
  phone.server.requests.length = 0;
  maps = [];
});

describe('the map of a phone', () => {
  it('is asked for once a day, square by square', async () => {
    // the last minute of the day on which the globe was placed, and the first one of the next
    later(DAY - 1 - (phone.time.now % DAY));
    await device.renewRegions();
    expect(asked()).toBe(0);
    later(1);
    await device.renewRegions();
    expect(asked()).toBe(SQUARES.length);
    for (let i = 0; i < 5; i++) await device.renewRegions();
    // the app was closed in between
    await start();
    await device.loadRegions();
    await device.renewRegions();
    expect(asked()).toBe(SQUARES.length);
    later(DAY);
    await Promise.all([device.renewRegions(), device.renewRegions()]);
    expect(asked()).toBe(2 * SQUARES.length);
  });

  it('is neither written nor drawn again when nothing has changed', async () => {
    later(DAY);
    const before = new Map(phone.local.items);
    await device.renewRegions();
    expect(asked()).toBe(SQUARES.length);
    expect(maps).toEqual([]);
    for (const [key, text] of phone.local.items) if (key !== 'region/news') expect(text).toBe(before.get(key));
    expect(phone.local.items.size).toBe(before.size);
  });

  it('brings on the next day what our server has taken out, also for the start after that', async () => {
    taken[SQUARES[0]!] = [{ x: 5, y: 6, r: 80 }];
    later(DAY);
    await device.renewRegions();
    expect(maps).toHaveLength(1);
    expect(maps[0]!.map(({ id }) => id)).toEqual(SQUARES);
    expect(quietOf(maps[0]!)).toEqual([{ x: 5, y: 6, r: 80 }]);
    phone.server.online = false;
    await start();
    await device.loadRegions();
    expect(quietOf(maps.at(-1)!)).toEqual([{ x: 5, y: 6, r: 80 }]);
  });

  it('is looked after also when nobody has made one of its squares', async () => {
    const answer = phone.server.routes[ATLAS]!;
    phone.server.routes[ATLAS] = (question) => {
      if (`12/${question.params!.x}/${question.params!.y}` === SQUARES[0])
        throw new NetError('notFound', 'no map', 404);
      return answer(question);
    };
    await now().removeGlobe();
    await now().placeGlobe(GLOBE);
    expect(maps.at(-1)!.map(({ id }) => id)).toEqual(SQUARES.slice(1));
    // a street of the other square has become dangerous
    taken[SQUARES[1]!] = [{ x: 5, y: 6, r: 80 }];
    later(DAY);
    await device.renewRegions();
    expect(quietOf(maps.at(-1)!)).toEqual([{ x: 5, y: 6, r: 80 }]);
  });

  it('is there without a network although nobody has made one of its squares, and "not here" waits for nobody', async () => {
    const answer = phone.server.routes[ATLAS]!;
    phone.server.routes[ATLAS] = (question) => {
      if (`12/${question.params!.x}/${question.params!.y}` === SQUARES[0])
        throw new NetError('notFound', 'no map', 404);
      return answer(question);
    };
    await now().removeGlobe();
    await now().placeGlobe(GLOBE);
    phone.server.requests.length = 0;
    // a slow network outside: whoever says "not safe" does not stand there and wait for a square that is not there
    await now().keepQuiet(POS);
    expect(asked()).toBe(0);
    expect(maps.at(-1)!.map(({ id }) => id)).toEqual(SQUARES.slice(1));

    later(DAY);
    phone.server.online = false;
    await start();
    await device.loadRegions();
    expect(now().region).toBe('ready');
    expect(maps.at(-1)!.map(({ id }) => id)).toEqual(SQUARES.slice(1));

    // somebody has made it: it comes on the next day without anybody doing anything
    phone.server.online = true;
    phone.server.routes[ATLAS] = answer;
    await device.renewRegions();
    expect(maps.at(-1)!.map(({ id }) => id)).toEqual(SQUARES);
  });

  it('is drawn without the dangerous place also when the phone has no room left to write it down', async () => {
    taken[SQUARES[0]!] = [{ x: 5, y: 6, r: 80 }];
    later(DAY);
    const { set } = phone.local;
    phone.local.set = async (key, value) => {
      if (key.startsWith('region/')) throw new Error('No space left on device');
      return set.call(phone.local, key, value);
    };
    await device.renewRegions();
    expect(quietOf(maps.at(-1) ?? [])).toHaveLength(1);
    phone.local.set = set;
    // it was not written down, so it is asked for once more
    phone.server.requests.length = 0;
    await device.renewRegions();
    expect(asked()).toBeGreaterThan(0);
  });

  it('stays when nobody answers, and is asked for as soon as somebody does', async () => {
    taken[SQUARES[0]!] = [{ x: 5, y: 6, r: 80 }];
    later(DAY);
    phone.server.online = false;
    await device.renewRegions();
    expect(maps).toEqual([]);
    phone.server.online = true;
    const answer = phone.server.routes[ATLAS]!;
    for (const broken of [
      () => ({ id: '12/1/1' }),
      () => null,
      () => {
        throw new Error('503');
      },
    ]) {
      phone.server.routes[ATLAS] = broken;
      await device.renewRegions();
      expect(maps).toEqual([]);
      expect(now().region).toBe('ready');
    }
    phone.server.routes[ATLAS] = answer;
    await device.renewRegions();
    expect(quietOf(maps[0]!)).toHaveLength(1);
  });

  it('does not change in front of a child: not when a walk is on, and not when it has begun meanwhile', async () => {
    taken[SQUARES[0]!] = [{ x: 5, y: 6, r: 80 }];
    later(DAY);
    phone.run({ type: 'outing.start', together: true });
    expect(phone.player.outing).not.toBeNull();
    await device.renewRegions();
    expect(asked()).toBe(0);
    later(HOUR / 2);
    phone.run({ type: 'outing.end' });

    // the answer arrives in the middle of the next walk
    phone.server.before = () => void phone.run({ type: 'outing.start', together: true });
    await device.renewRegions();
    expect(asked()).toBe(SQUARES.length);
    expect(phone.player.outing).not.toBeNull();
    expect(maps).toEqual([]);
    phone.run({ type: 'outing.end' });
    await device.renewRegions();
    expect(asked()).toBe(SQUARES.length);
    expect(quietOf(maps[0]!)).toHaveLength(1);
    await device.renewRegions();
    expect(maps).toHaveLength(1);
  });

  it('of an older version of the app gets one whole answer, and from then on a short one', async () => {
    await phone.local.remove('region/news');
    const answers: unknown[] = [];
    const { renew } = phone.server.net;
    phone.server.net.renew = (async (...args: Parameters<typeof renew>) => {
      const answer = await renew(...args);
      answers.push([args[2] === null, answer === null]);
      return answer;
    }) as typeof renew;
    await device.renewRegions();
    later(DAY);
    await device.renewRegions();
    expect(answers).toEqual([...SQUARES.map(() => [true, false]), ...SQUARES.map(() => [false, true])]);
  });

  it('of a place that has gone does not come back with a slow answer', async () => {
    taken[SQUARES[0]!] = [{ x: 5, y: 6, r: 80 }];
    later(DAY);
    let gone: Promise<void> | null = null;
    phone.server.before = async () => {
      gone ??= now().removeGlobe();
      await gone;
    };
    await device.renewRegions();
    expect([...phone.local.items.keys()].filter((key) => key.startsWith('region/'))).toEqual([]);
    expect(maps.flat()).toEqual([]);
  });

  it('that was still on its way is not written down any more when the globe has gone', async () => {
    await now().removeGlobe();
    let arrive = (): void => undefined;
    phone.server.before = () => new Promise<void>((done) => void (arrive = done));
    const placing = now().placeGlobe(GLOBE);
    await expect.poll(() => asked()).toBe(1);
    await now().removeGlobe();
    phone.server.before = () => undefined;
    arrive();
    await placing;
    expect([...phone.local.items.keys()].filter((key) => key.startsWith('region/'))).toEqual([]);
    expect(now()).toMatchObject({ globe: null, region: 'none' });
  });

  it('is asked for again when the clock of the phone was years ahead once', async () => {
    later(900 * DAY);
    await device.renewRegions();
    later(-899 * DAY);
    await device.renewRegions();
    expect(asked()).toBe(2 * SQUARES.length);
  });
});

describe('"not here"', () => {
  /** Where the circles of these packs lie, in metres on the map of the globe. */
  const drawn = (packs: readonly AtlasPack[], globe = GLOBE): Vec2[] =>
    packs.flatMap(({ id, quiet = [] }) => {
      const [, x, y] = id.split('/').map(Number) as [number, number, number];
      const origin = {
        lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 1)) / 4096))) * 180) / Math.PI,
        lng: (x / 4096) * 360 - 180,
      };
      return quiet.map((circle) => project(globe.center, unproject(origin, circle)));
    });
  const isAt = (found: Vec2 | undefined, wanted: Vec2): void => {
    expect(found).toBeDefined();
    expect(Math.hypot(found!.x - wanted.x, found!.y - wanted.y)).toBeLessThan(2);
  };

  it('is drawn at once, also in the middle of a walk and without a network', async () => {
    phone.run({ type: 'outing.start', together: true });
    phone.server.online = false;
    await now().keepQuiet(POS);
    expect(now()).toMatchObject({ quietPlaces: 1, region: 'ready' });
    expect(maps).toHaveLength(1);
    expect(quietOf(maps[0]!)).toMatchObject([{ r: 40 }]);
    isAt(drawn(maps[0]!)[0], POS);
    await now().keepQuiet({ x: -200, y: 30 });
    expect(quietOf(maps[1]!)).toHaveLength(2);
  });

  it('is still there after a new start, a new map and an empty cache', async () => {
    taken[SQUARES[0]!] = [{ x: 5, y: 6, r: 80 }];
    await now().keepQuiet(POS);
    await start();
    expect(now().quietPlaces).toBe(1);
    await device.loadRegions();
    later(DAY);
    await device.renewRegions();
    expect(
      quietOf(maps.at(-1)!)
        .map(({ r }) => r)
        .sort(),
    ).toEqual([40, 80]);
    // a phone that is full empties the folder with the maps
    for (const key of phone.local.items.keys()) if (key.startsWith('region/')) phone.local.items.delete(key);
    await start();
    await device.loadRegions();
    expect(quietOf(maps.at(-1)!)).toHaveLength(2);
    expect(now().quietPlaces).toBe(1);
  });

  it('never comes back only because the phone does not open its vault: until then there is no map at all', async () => {
    await now().keepQuiet(POS);
    const get = secure.get.bind(secure);
    secure.get = async (key) => {
      if (key === SECURE.quiet) throw new Error('Could not decrypt');
      return get(key);
    };
    await start();
    maps = [];
    await expect(device.loadRegions()).rejects.toThrow('Could not decrypt');
    await expect(now().keepQuiet({ x: -200, y: 30 })).rejects.toThrow('Could not decrypt');
    expect(now().region).toBe('missing');
    expect(maps.flat()).toEqual([]);
    secure.get = get;
    await device.loadRegions();
    expect(quietOf(maps.at(-1)!)).toHaveLength(1);
    expect(now()).toMatchObject({ region: 'ready', quietPlaces: 1 });
  });

  it('stays at its place when the globe is moved a little, and goes away with the globe or to another town', async () => {
    await now().askGrownUp('Place the globe');
    await now().keepQuiet(POS);
    const center = unproject(GLOBE.center, { x: 250, y: 40 });
    await now().placeGlobe({ center, radiusM: 800 });
    isAt(drawn(maps.at(-1)!, now().globe!)[0], { x: POS.x - 250, y: POS.y - 40 });
    expect(now().quietPlaces).toBe(1);

    await now().placeGlobe({ center: { lat: 40.4, lng: -3.7 }, radiusM: 800 });
    expect(now().quietPlaces).toBe(0);
    expect(secure.items.has(SECURE.quiet)).toBe(false);

    await now().keepQuiet(POS);
    await now().removeGlobe();
    expect(now().quietPlaces).toBe(0);
    expect(secure.items.has(SECURE.quiet)).toBe(false);
  });

  it('can be taken back, but only what this phone has said', async () => {
    taken[SQUARES[0]!] = [{ x: 5, y: 6, r: 80 }];
    later(DAY);
    await device.renewRegions();
    await now().keepQuiet(POS);
    await now().forgetQuiet();
    expect(now().quietPlaces).toBe(0);
    expect(quietOf(maps.at(-1)!)).toEqual([{ x: 5, y: 6, r: 80 }]);
  });

  it('never leaves the phone, and never lies where a backup finds it', async () => {
    const answer = phone.server.routes[ATLAS]!;
    const questions: unknown[] = [];
    phone.server.routes[ATLAS] = (options) => {
      questions.push(options);
      return answer(options);
    };
    await now().keepQuiet(POS);
    const [{ x, y }] = JSON.parse(secure.items.get(SECURE.quiet)!) as [QuietCircle];
    later(DAY);
    await device.renewRegions();
    phone.run({ type: 'outing.start', together: true });
    phone.walk(40);
    await phone.signIn();
    await phone.time.pass(5 * MINUTE);
    expect(asked()).toBe(SQUARES.length);
    const everything = JSON.stringify([questions, phone.server.requests, [...phone.local.items]]);
    expect(phone.server.requests.length).toBeGreaterThan(SQUARES.length);
    expect(questions).toEqual(
      SQUARES.map((id) => ({ params: { x: id.split('/')[1], y: id.split('/')[2] }, body: undefined })),
    );
    for (const secret of [`:${x},`, `:${y},`, 'quiet\\"', SECURE.quiet]) expect(everything).not.toContain(secret);
  });
});
