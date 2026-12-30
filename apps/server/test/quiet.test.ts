import type { AtlasPack, LatLng } from '@game/core';
import { atlasPacks, DAY, HOUR, unproject } from '@game/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AtlasService } from '../src/adapters.ts';
import { tileAt } from '../src/atlas/tile.ts';
import { UsageError } from '../src/cli/command.ts';
import { runCli } from '../src/cli/index.ts';
import { readPlace, runQuiet } from '../src/cli/quiet.ts';
import type { NewQuietPlace, QuietPlace } from '../src/services/quiet.ts';
import type { World } from './support/world.ts';
import { START, startWorld } from './support/world.ts';

const TODAY = '2027-03-10';
const TILE = tileAt(2200, 1343);
/** So many metres to the east and north of the corner of the square. */
const at = (x: number, y: number): LatLng => unproject(TILE.origin, { x, y });
const nest = (place: LatLng, more: Partial<NewQuietPlace> = {}): NewQuietPlace => ({
  ...place,
  radiusM: 80,
  why: 'animals',
  until: '2027-05-31',
  ...more,
});

const PACK: AtlasPack = {
  id: TILE.id,
  origin: TILE.origin,
  roads: [{ c: 'path', p: [0, 0, 100, 100] }],
  parks: [],
  water: [],
  buildings: [],
  spots: [],
  attribution: 'a test',
  fetchedAt: 1,
};

let world: World;
let asked: string[];
/** What the map itself knows: a cliff, a bridge, steps. */
let steep: AtlasPack['quiet'];
beforeEach(async () => {
  asked = [];
  steep = undefined;
  const atlas: AtlasService = {
    async pack(x, y) {
      asked.push(`${x}/${y}`);
      return { ...PACK, id: `12/${x}/${y}`, origin: tileAt(x, y).origin, ...(steep ? { quiet: steep } : {}) };
    },
  };
  world = await startWorld({ adapters: { atlas } });
});
afterEach(() => world.close());

const get = (id = TILE.id, headers: Record<string, string> = {}) =>
  world.app.inject({ url: `/v1/atlas/${id}`, headers });
const circles = async (id = TILE.id) => (await get(id)).json<AtlasPack>().quiet;
/** The servers remember a square for an hour. */
const later = () => world.clock.advance(HOUR + 1);

describe('quiet places on the map', () => {
  it('a square without one is letter by letter what it was, with the same mark', async () => {
    await world.services.quiet.add(nest({ lat: -33.9, lng: 18.4 }));
    const plain = await get();
    expect(plain.payload).toBe(JSON.stringify(PACK));
    later();
    await world.services.quiet.add(nest(at(3_000, 3_000)));
    const marked = await get(TILE.id, { 'if-none-match': String(plain.headers.etag) });
    expect(marked.statusCode).toBe(200);
    expect(marked.headers.etag).not.toBe(plain.headers.etag);
    expect(marked.json()).toEqual({ ...PACK, quiet: [{ x: 3_000, y: 3_000, r: 80 }] });
  });

  it('come on top of the steep edges that the map knows, and take none of them away', async () => {
    steep = [{ x: 10, y: 20, r: 14 }];
    expect(await circles()).toEqual(steep);
    later();
    await world.services.quiet.add(nest(at(500, 600)));
    expect(await circles()).toEqual([...steep, { x: 500, y: 600, r: 80 }]);
  });

  it('is new for a phone that had the map before, and gone again after it was taken back', async () => {
    const before = String((await get()).headers.etag);
    const { id } = await world.services.quiet.add(nest(at(500, 600)));
    later();
    const now = await get(TILE.id, { 'if-none-match': before });
    expect(now.json<AtlasPack>().quiet).toHaveLength(1);
    expect((await get(TILE.id, { 'if-none-match': String(now.headers.etag) })).statusCode).toBe(304);
    expect(await world.services.quiet.remove(id)).toBe(true);
    expect(await world.services.quiet.remove(id)).toBe(false);
    later();
    expect((await get()).headers.etag).toBe(before);
  });

  it('at a corner is in all four squares, each time in the metres of that square', async () => {
    const place = at(20, 30);
    await world.services.quiet.add(nest(place));
    const ids = atlasPacks(place, 60);
    expect(ids).toHaveLength(4);
    for (const id of ids) {
      const [, x, y] = id.split('/').map(Number);
      const [circle] = (await circles(id))!;
      const back = unproject(tileAt(x!, y!).origin, circle!);
      expect(Math.hypot((back.lat - place.lat) * 111_320, (back.lng - place.lng) * 74_000), id).toBeLessThan(1);
    }
    // too far away for its neighbours
    const middle = at(TILE.width / 2, TILE.height / 2);
    await world.services.quiet.add(nest(middle, { radiusM: 300 }));
    later();
    expect(await circles()).toHaveLength(2);
    expect(await circles('12/2199/1343')).toHaveLength(1);
    expect(await circles('12/2202/1343')).toBeUndefined();
  });

  it('works on both sides of the line where the day begins', async () => {
    await world.services.quiet.add(nest({ lat: -16.8, lng: 179.9999 }));
    const [east, west] = [
      atlasPacks({ lat: -16.8, lng: 179.999 }, 0)[0]!,
      atlasPacks({ lat: -16.8, lng: -179.999 }, 0)[0]!,
    ];
    expect(east).not.toBe(west);
    expect(await circles(east)).toHaveLength(1);
    expect((await circles(west))![0]!.x).toBeLessThan(0);
  });

  it('counts through its last day', async () => {
    await world.services.quiet.add(nest(at(500, 500), { until: TODAY }));
    await world.services.quiet.add(nest(at(900, 900), { until: '2027-03-09' }));
    expect(await circles()).toEqual([{ x: 500, y: 500, r: 80 }]);
    expect(await world.services.quiet.list()).toHaveLength(1);
    world.clock.advance(DAY);
    expect(await circles()).toBeUndefined();
    expect(await world.services.quiet.list()).toEqual([]);
  });

  it('is never forgotten: a server that cannot read the list has no map, and says no word about which', async () => {
    const { query } = world.db;
    world.db.query = async () => Promise.reject(new Error(`no ${TILE.id}`));
    const reply = await get();
    world.db.query = query;
    expect(reply.statusCode).toBe(503);
    expect(world.log.join()).not.toContain('2200/1343');
    expect((await get()).statusCode).toBe(200);
    expect(asked).toHaveLength(2);
  });
});

describe('game quiet', () => {
  let out: string;
  let err: string;
  const run = (...args: string[]) => {
    out = '';
    err = '';
    return runQuiet(args, {
      quiet: world.services.quiet,
      clock: world.clock,
      say: (text) => void (out += `${text}\n`),
      complain: (text) => void (err += `${text}\n`),
    });
  };

  it('takes a place out, shows it on a map to look again, and takes it back', async () => {
    expect(await run('add', '48.13743', '11.57549', '80', 'water', '2027-04-01')).toBe(0);
    expect(out).toContain('Square 12/2179/1421');
    expect(out).toContain('https://www.openstreetmap.org/?mlat=48.13743&mlon=11.57549#map=18/48.13743/11.57549');
    expect(out).toContain('On all phones within a day');
    const [place] = await world.services.quiet.list();
    expect(place).toMatchObject({ lat: 48.13743, lng: 11.57549, radiusM: 80, why: 'water', until: '2027-04-01' });

    expect(await run('add', '-33.9', '-18.4', '10', 'other')).toBe(0);
    expect(await run('list')).toBe(0);
    const lines = out.trim().split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/80 m {3}water {3}until 2027-04-01 {3}ends soon/);
    // one year
    expect(lines[1]).toMatch(/10 m {3}other {3}until 2028-03-09$/);

    expect(await run('remove', place!.id)).toBe(0);
    expect(await run('remove', place!.id)).toBe(1);
    expect(err).toContain('no such place');
    expect((await world.services.quiet.list()).map(({ why }: QuietPlace) => why)).toEqual(['other']);
  });

  it('says when there is nothing', async () => {
    expect(await run('list')).toBe(0);
    expect(out).toBe('There are no quiet places\n');
  });

  it('keeps nothing of what is not clear, because the place would stay dangerous', async () => {
    const good = ['48.1', '11.5', '80', 'water', '2027-04-01'];
    expect(readPlace(good, START)).toEqual(nest({ lat: 48.1, lng: 11.5 }, { why: 'water', until: '2027-04-01' }));
    const wrong: Array<[index: number, word: string]> = [
      [0, '48,1'],
      [0, '91'],
      [0, ''],
      [1, '181'],
      [1, 'E11'],
      [2, '9'],
      [2, '301'],
      [2, '80.5'],
      [2, '80m'],
      [3, 'wasps'],
      [3, 'constructor'],
      [4, 'tomorrow'],
      [4, '2027-02-30'],
      [4, '2027-03-09'],
    ];
    for (const [i, word] of wrong) {
      const args = good.with(i, word);
      expect(() => readPlace(args, START), args.join(' ')).toThrow(UsageError);
      await expect(run('add', ...args)).rejects.toThrow(/quiet add LATITUDE LONGITUDE METRES WHY/);
    }
    for (const args of [[], ['48.1'], [...good, 'told by Anna']])
      expect(() => readPlace(args, START)).toThrow(UsageError);
    for (const args of [[], ['show'], ['list', 'all'], ['remove'], ['remove', '7']])
      await expect(run(...args)).rejects.toThrow(UsageError);
    expect(await world.services.quiet.list()).toEqual([]);
  });

  it('is one of the commands of the server', async () => {
    let help = '';
    const setting = {
      config: () => expect.unreachable('no settings are needed to list the commands'),
      say: (text: string) => void (help += text),
      complain: () => undefined,
    };
    expect(await runCli(['help'], setting)).toBe(0);
    expect(help).toContain('quiet add|list|remove');
  });
});
