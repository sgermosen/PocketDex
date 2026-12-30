/** Maps of whole countries: which squares belong to one, how the command `maps` makes them, and how a server hands them out. */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AtlasPack } from '@game/core';
import { DAY } from '@game/core';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PackStore } from '../src/atlas/index.ts';
import { packFolder } from '../src/atlas/index.ts';
import { MARGIN_M } from '../src/atlas/osm/query.ts';
import { readOutline, squaresOf } from '../src/atlas/outline.ts';
import type { Tile } from '../src/atlas/tile.ts';
import { boundsOf, tileAt } from '../src/atlas/tile.ts';
import { runCli } from '../src/cli/index.ts';
import { makeSquares } from '../src/cli/maps.ts';
import { loadConfig } from '../src/config.ts';
import { PlainError } from '../src/lib/plain-error.ts';
import { Village } from './adapters/osm-village.ts';
import { startWorld } from './support/world.ts';

type Square = readonly [x: number, y: number];

/** A rectangle around these squares, as Geofabrik writes it. */
function ring(name: string, [left, top]: Square, [right, bottom]: Square, marginM = MARGIN_M + 20): string {
  const [, west, north] = boundsOf(tileAt(left, top), marginM);
  const [south, , , east] = boundsOf(tileAt(right, bottom), marginM);
  const corners = [west, south, east, south, east, north, west, north, west, south].map((n) => n.toExponential(6));
  const lines = [0, 2, 4, 6, 8].map((i) => `   ${corners[i]}   ${corners[i + 1]}`);
  return [name, ...lines, 'END'].join('\n');
}
const outlineOf = (...rings: string[]): string => ['none', ...rings, 'END', ''].join('\n');
const ids = (tiles: readonly Tile[]): string[] => tiles.map(({ id }) => id.slice(3)).sort();

describe('the outline of a country', () => {
  const lake: Square = [2042, 2051];
  const islands = outlineOf(
    ring('large', [2040, 2050], [2044, 2053]),
    ring('!lake', lake, lake, -200),
    ring('small', [2050, 2051], [2050, 2051]),
  );

  it('has squares inside and squares at its edge, with two islands and a hole', () => {
    const { inside, edge } = squaresOf(readOutline(islands));
    const large = [2040, 2041, 2042, 2043, 2044].flatMap((x) => [2050, 2051, 2052, 2053].map((y) => `${x}/${y}`));
    expect(ids(inside)).toEqual([...large.filter((id) => id !== '2042/2051'), '2050/2051']);
    // the lake, and around each island those that the outline cuts and those behind them
    expect(edge).toHaveLength(1 + (9 * 8 - 5 * 4) + (5 * 5 - 1));
    expect(ids(edge)).toEqual(expect.arrayContaining(['2042/2051', '2039/2049', '2038/2048', '2052/2053']));
    expect(new Set([...ids(inside), ...ids(edge)]).size).toBe(inside.length + edge.length);
  });

  it('may come from Windows', () => {
    expect(readOutline(islands.replaceAll('\n', '\r\n'))).toEqual(readOutline(islands));
  });

  it('loses no corner of the country when a name is missing', () => {
    const corners = [' -10 51', ' -5 51', ' -5 56', ' -10 56', 'END'];
    const whole = readOutline(['ireland', '1', ...corners, 'END'].join('\n'));
    expect(whole[0]!.points).toHaveLength(4);
    for (const names of [['', '1'], ['', '', 'ireland', '1'], ['1'], ['ireland']])
      expect(readOutline([...names, ...corners, 'END'].join('\n'))).toEqual(whole);
    const second = ['ireland', '1', ...corners, ...corners, 'END'].join('\n');
    expect(() => readOutline(second)).toThrow(
      'Line 8 of the outline: "-10 51" is a point. Expected is the name of a ring',
    );
  });

  it('leaves out a square when it ends right behind it: the question for a square reaches a little further', () => {
    const { inside, edge } = squaresOf(readOutline(outlineOf(ring('1', [2040, 2050], [2042, 2052], 0))));
    expect(ids(inside)).toEqual(['2041/2051']);
    expect(ids(edge)).toEqual(expect.arrayContaining(['2040/2050', '2042/2052', '2039/2049', '2043/2053']));
  });

  it('does not count a square twice that lies in two rings: half of it could be outside', () => {
    const half = (name: string) => ring(name, [2040, 2050], [2040, 2050], -500);
    expect(squaresOf(readOutline(outlineOf(half('1'), half('2')))).inside).toEqual([]);
  });

  it('goes on behind the last square in the east', () => {
    const { inside, edge } = squaresOf(readOutline(outlineOf(ring('1', [4095, 2200], [4095, 2200]))));
    expect(ids(inside)).toEqual(['4095/2200']);
    expect(ids(edge)).toEqual(expect.arrayContaining(['0/2199', '0/2200', '0/2201', '4094/2200']));
  });

  const good = ['ireland', '1', ' -10 51', ' -5 51', ' -5 56', 'END', 'END'];
  it.each([
    ['a word instead of a number', good.with(3, ' -5 north'), 4, '"-5 north" is not a point'],
    ['one number', good.with(2, '-10'), 3, 'is not a point'],
    ['three numbers', good.with(2, '-10 51 7'), 3, 'is not a point'],
    ['the latitude first', good.with(4, ' 56 -95'), 5, 'the longitude first'],
    ['two points', good.toSpliced(4, 1), 5, 'at least three points'],
    ['half a file', good.slice(0, 5), 5, 'ends too early'],
    ['no last END, so that an island could be missing', good.slice(0, 6), 6, 'ends too early'],
    ['nothing', [], 1, 'ends too early'],
    ['a web page', ['<html>', '<body>', '<h1>404 Not Found</h1>'], 3, 'is not a point'],
  ])('is refused with the number of the line: %s', (_, lines, number, why) => {
    const read = () => readOutline(lines.join('\n'));
    expect(read).toThrow(`Line ${number} of the outline`);
    expect(read).toThrow(why);
  });
});

/** A street from one end of the square to the other. */
const street = (tile: Tile) => new Village(tile).way({ highway: 'residential' }, [10, 10], [900, 10]).elements;

describe('making squares', () => {
  const MINUTE = 60_000;
  const HOUR = 60 * MINUTE;
  const row = (length: number, y = 1300): Tile[] => Array.from({ length }, (_, i) => tileAt(1000 + i, y));
  let now: number;
  let shelf: Map<string, AtlasPack>;
  let asked: string[];
  let said: string[];
  let rests: number;
  /** What the map service does, by the number of the square in the row. */
  let answer: (index: number) => 'streets' | 'sea' | 'silence';

  const store: PackStore = {
    read: async (id) => shelf.get(id) ?? null,
    write: async (pack) => void shelf.set(pack.id, pack),
  };
  const pack = ({ id, origin }: Tile, streets: boolean): AtlasPack => ({
    id,
    origin,
    roads: streets ? [{ c: 'street', p: [10, 10, 900, 10] }] : [],
    parks: [],
    water: [],
    buildings: [],
    spots: [],
    attribution: 'OpenStreetMap',
    fetchedAt: now,
  });
  const make = async (tile: Tile): Promise<AtlasPack> => {
    asked.push(tile.id);
    const kind = answer(tile.x - 1000);
    // where nobody is, a question takes no time at all
    if (kind === 'silence') throw new Error('nobody is there');
    now += 10_000;
    return pack(tile, kind === 'streets');
  };
  const rest = async (): Promise<void> => {
    rests++;
    now += 30_000;
  };
  const run = async (tiles: readonly Tile[], days?: number) => {
    [asked, rests] = [[], 0];
    const keepMs = days === undefined ? {} : { keepMs: days * DAY };
    const workshop = { make, store, now: () => now, rest, ...keepMs };
    const { empty, lost, ...numbers } = await makeSquares(tiles, workshop, (text) => said.push(text));
    return { ...numbers, empty: empty.length, lost: lost.length };
  };

  beforeEach(() => {
    now = Date.UTC(2027, 1, 1);
    shelf = new Map();
    said = [];
    answer = () => 'streets';
  });

  it('makes everything once. The second run makes nothing, and another one goes on where the first was stopped', async () => {
    answer = (i) => (i === 3 ? 'sea' : 'streets');
    expect(await run(row(6))).toEqual({ made: 5, kept: 0, empty: 1, failed: 0, lost: 0 });
    // the empty one is counted again: nobody would ever look at it otherwise
    expect(await run(row(6))).toEqual({ made: 0, kept: 5, empty: 1, failed: 0, lost: 0 });
    expect(asked).toEqual([]);
    expect(await run(row(8))).toEqual({ made: 2, kept: 5, empty: 1, failed: 0, lost: 0 });
    // families at the coast need the square on the sea as well
    expect(shelf.get('12/1003/1300')).toMatchObject({ roads: [] });
  });

  it('makes old squares again when somebody wants that', async () => {
    await run(row(2));
    now += 100 * DAY;
    await run(row(4));
    now += 60 * DAY;
    expect(await run(row(4))).toMatchObject({ made: 0, kept: 4 });
    expect(await run(row(4), 150)).toMatchObject({ made: 2, kept: 2 });
    expect(asked).toEqual(['12/1000/1300', '12/1001/1300']);
    expect(await run(row(4), 0)).toMatchObject({ made: 4, kept: 0 });
    // they come from a machine with a wrong clock
    now -= 200 * DAY;
    expect(await run(row(4))).toMatchObject({ made: 0, kept: 4 });
    expect(await run(row(4), 150)).toMatchObject({ made: 4, kept: 0 });
  });

  it('never replaces streets by nothing', async () => {
    await run(row(3));
    now += 200 * DAY;
    answer = (i) => (i === 1 ? 'sea' : 'streets');
    expect(await run(row(3), 150)).toEqual({ made: 2, kept: 0, empty: 0, failed: 0, lost: 1 });
    expect(shelf.get('12/1001/1300')!.roads).toHaveLength(1);
    expect(said).toEqual(['12/1001/1300 had streets before and has none now. The old map stays']);
  });

  it('goes on after a failure and names the square, but stops after ten in a row', async () => {
    answer = (i) => (i < 9 ? 'silence' : 'streets');
    expect(await run(row(12))).toEqual({ made: 3, kept: 0, empty: 0, failed: 9, lost: 0 });
    expect(said[0]).toBe('12/1000/1300 could not be made: nobody is there');
    answer = () => 'silence';
    await expect(run(row(50, 1301))).rejects.toThrow('The map service does not answer');
    expect(asked).toHaveLength(10);
  });

  it('does not give up a whole night because the map service starts again', async () => {
    const back = now + 3 * MINUTE;
    answer = () => (now < back ? 'silence' : 'streets');
    expect(await run(row(60))).toMatchObject({ made: 53, failed: 7 });
    expect(rests).toBe(6);
    // one square that cannot be made is no reason to wait
    answer = (i) => (i % 2 ? 'silence' : 'streets');
    expect(await run(row(20, 1301))).toMatchObject({ made: 10, failed: 10 });
    expect(rests).toBe(0);
  });

  it.each([150, 30])('saves nothing when there is not one street in %i squares: that is another country', async (n) => {
    answer = () => 'sea';
    await expect(run(row(n))).rejects.toThrow('Has it read the right extract?');
    expect(asked).toHaveLength(Math.min(100, n));
    expect(shelf.size).toBe(0);
    // with the right one no town is empty for ever
    answer = () => 'streets';
    expect(await run(row(n))).toMatchObject({ made: n, kept: 0 });
  });

  it('stops as well when a whole country has lost its streets', async () => {
    await run(row(150));
    now += 200 * DAY;
    answer = () => 'sea';
    await expect(run(row(150), 150)).rejects.toThrow('Has it read the right extract?');
    expect(asked).toHaveLength(100);
    expect([...shelf.values()].every(({ roads }) => roads.length === 1)).toBe(true);
  });

  it('saves the sea as soon as there is a street', async () => {
    answer = (i) => (i === 80 ? 'streets' : 'sea');
    expect(await run(row(300))).toEqual({ made: 1, kept: 0, empty: 299, failed: 0, lost: 0 });
    expect(shelf.size).toBe(300);
  });

  it('asks for a square with streets once more when only the sea is left to make', async () => {
    await run(row(1));
    answer = (i) => (i === 0 ? 'streets' : 'sea');
    expect(await run(row(150))).toEqual({ made: 0, kept: 1, empty: 149, failed: 0, lost: 0 });
    expect(asked.filter((id) => id === '12/1000/1300')).toHaveLength(1);
    expect(shelf.size).toBe(150);
    // the map service has another country now
    shelf.delete('12/1005/1300');
    answer = () => 'sea';
    await expect(run(row(150))).rejects.toThrow('Has it read the right extract?');
    // or it goes away at this moment
    answer = (i) => (i === 0 ? 'silence' : 'sea');
    const failure = await run(row(150)).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(PlainError);
    expect(failure).toHaveProperty('message', expect.stringContaining('The map service does not answer'));
    expect(shelf.has('12/1005/1300')).toBe(false);
  });

  it('says once a minute how long it still takes', async () => {
    await run(row(1_200));
    expect(said[0]).toBe('6 done, 1,194 left, about 3 hours to go');
    expect(said[1]).toBe('12 done, 1,188 left, about 3 hours to go');
    expect(said).toHaveLength(200);
    expect(said.at(-7)).toBe('1,164 done, 36 left, about 6 minutes to go');
    expect(said.at(-2)).toBe('1,194 done, 6 left, about 1 minute to go');
    expect(now - Date.UTC(2027, 1, 1)).toBeLessThan(4 * HOUR);
  });
});

describe('the command', () => {
  const [X, Y] = [2040, 1300];
  let folder: string;
  /** Squares that somebody has asked our pretended map service for. */
  let asked: string[];
  let sea: Tile;
  let status: number;
  /** For the first questions, before `status` counts. */
  let busy: number[];
  let waited: number[];
  let address: string;
  const service = createServer(async (request, response) => {
    let form = '';
    for await (const part of request) form += part;
    const box = /\[bbox:([^\]]+)\]/.exec(new URLSearchParams(form).get('data')!)![1];
    const around = [-1, 0, 1, 2, 3].flatMap((dx) => [-1, 0, 1, 2].map((dy) => tileAt(X + dx, Y + dy)));
    const tile = around.find(
      (one) =>
        boundsOf(one, MARGIN_M)
          .map((n) => n.toFixed(5))
          .join() === box,
    )!;
    asked.push(tile.id);
    response.writeHead(busy.shift() ?? status, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ elements: tile.id === sea.id ? [] : street(tile) }));
  });

  beforeAll(async () => {
    await new Promise<void>((ready) => service.listen(0, '127.0.0.1', ready));
    address = `http://127.0.0.1:${(service.address() as AddressInfo).port}/api/interpreter`;
  });
  afterAll(() => void service.close());
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'game-maps-'));
    [asked, busy, waited] = [[], [], []];
    sea = tileAt(X + 1, Y);
    status = 200;
    writeFileSync(join(folder, 'island.poly'), outlineOf(ring('1', [X, Y], [X + 2, Y + 1])));
    return () => rmSync(folder, { recursive: true, force: true });
  });

  const game = async (args: string[], url = address) => {
    let [out, err] = ['', ''];
    const code = await runCli(['maps', ...args], {
      config: () => loadConfig({ APP_ENV: 'development', ATLAS_OVERPASS_URL: url }),
      say: (text) => void (out += `${text}\n`),
      complain: (text) => void (err += `${text}\n`),
      wait: async (ms) => void waited.push(ms),
    });
    return { code, out, err };
  };
  const island = () => [join(folder, 'island.poly'), join(folder, 'island')];
  const LOOK = [
    'Is this the sea?',
    '  https://www.openstreetmap.org/#map=13/54.750/-0.571',
    'Where there are streets in the middle, the map service has not read all of this country. How to go on: docs/DEPLOYMENT.md, section 2.5',
    '',
  ];

  it('makes the squares of a small country, and a server hands them out', { timeout: 60_000 }, async () => {
    expect(await game(island())).toEqual({
      code: 0,
      out: [
        'island.poly: 6 squares',
        '36 more at the edge are left out: a map service that ends there would give a family half a town.',
        'If it knows what lies behind the edge, because this is an island or its extract is larger, add --edge.',
        '5 made, 0 kept, 1 without anything in them: right on the open sea only',
        ...LOOK,
      ].join('\n'),
      err: '',
    });
    expect(asked.sort()).toEqual(
      squaresOf(readOutline(outlineOf(ring('1', [X, Y], [X + 2, Y + 1]))))
        .inside.map(({ id }) => id)
        .sort(),
    );
    asked = [];
    // whoever has not looked the first time gets the same to look at
    expect(await game(island())).toMatchObject({
      code: 0,
      out: expect.stringContaining(
        `0 made, 5 kept, 1 without anything in them: right on the open sea only\n${LOOK.join('\n')}`,
      ),
    });
    expect(asked).toEqual([]);

    const world = await startWorld({ env: { ATLAS_PROVIDER: 'files', ATLAS_FILES_DIR: join(folder, 'island') } });
    try {
      const get = async (x: number, y: number) => {
        const { statusCode, payload } = await world.app.inject(`/v1/atlas/12/${x}/${y}`);
        return { statusCode, answer: JSON.parse(payload) as Partial<AtlasPack> & { error?: string } };
      };
      const town = await get(X, Y);
      expect(town.statusCode).toBe(200);
      expect(town.answer).toMatchObject({ id: `12/${X}/${Y}`, roads: [{ c: 'street' }] });
      expect(town.answer.attribution).toContain('OpenStreetMap');
      expect((await get(X + 1, Y)).answer).toMatchObject({ roads: [], buildings: [] });
      expect(await get(X + 3, Y)).toMatchObject({ statusCode: 404, answer: { error: 'notFound' } });
    } finally {
      await world.close();
    }
  });

  it('makes the squares at the edge only when somebody asks for them', async () => {
    writeFileSync(join(folder, 'island.poly'), outlineOf(ring('1', [X + 1, Y], [X + 1, Y], -200)));
    expect(await game(island())).toMatchObject({ code: 1, err: 'There is nothing to make.\n' });
    expect(asked).toEqual([]);
    expect(await game([...island(), '--edge'])).toMatchObject({
      code: 0,
      out: `island.poly: 9 squares\n8 made, 0 kept, 1 without anything in them: right on the open sea only\n${LOOK.join('\n')}`,
    });
  });

  it('ends with 1 as long as something is missing', async () => {
    status = 400;
    const { code, out, err } = await game(island());
    expect(code).toBe(1);
    expect(out).toContain(`12/${X}/${Y} could not be made`);
    expect(err).toBe('6 could not be made. Start again: it makes only these.\n');
    expect(waited).toEqual(Array(4).fill(30_000));
    status = 200;
    expect(await game(island())).toMatchObject({ code: 0, err: '' });
  });

  it('tells whoever watches why nothing happens', async () => {
    busy = [504, 503];
    const { code, out } = await game(island());
    expect(code).toBe(0);
    expect(out).toMatch(
      /\nThe map service is busy. The next question in 1 minute\nThe map service is busy. The next question in [23] minutes\n5 made/,
    );
    expect(waited).toHaveLength(2);
  });

  it('shows where streets have gone, and does not ask for the same line again and again', async () => {
    sea = tileAt(0, 0);
    await game(island());
    sea = tileAt(X + 1, Y);
    const { code, out, err } = await game([...island(), '--older', '0']);
    expect({ code, err }).toEqual({
      code: 1,
      err: [
        '1 had streets before and have none now. The old maps stay. Is there really nothing any more?',
        LOOK[1],
        'How to go on: docs/DEPLOYMENT.md, section 2.5',
        '',
      ].join('\n'),
    });
    expect(out).toContain('5 made, 0 kept, 0 without');
    expect((await packFolder(join(folder, 'island')).read(`12/${X + 1}/${Y}`))!.roads).toHaveLength(1);
  });

  it('never asks a public server', async () => {
    const { code, err } = await game(island(), 'https://overpass-api.de/api/interpreter');
    expect({ code, err }).toEqual({ code: 1, err: expect.stringContaining('Run your own one') });
  });

  it('says what it does not understand', async () => {
    const usage = 'Usage: maps <outline> <folder> [--edge] [--older <days>]\n';
    const say = async (...args: string[]) => (await game(args)).err;
    expect(await say()).toBe(`One outline and one folder are needed\n${usage}`);
    expect(await say('a', 'b', 'c')).toBe(`One outline and one folder are needed\n${usage}`);
    expect(await say('a', 'b', '--egde')).toBe(`Unknown option '--egde'\n${usage}`);
    expect(await say('a', 'b', '--older', 'half a year')).toBe(`--older needs a number of days\n${usage}`);
    expect(await say(join(folder, 'nowhere.poly'), folder)).toMatch(/^The outline cannot be read: ENOENT/);
    writeFileSync(join(folder, 'a file'), '');
    expect(await say(join(folder, 'island.poly'), join(folder, 'a file'))).toMatch(/^A map could not be saved: /);
  });

  it('keeps what is there, and makes it again when it is too old', async () => {
    await game(island());
    const store = packFolder(join(folder, 'island'));
    const old = (await store.read(`12/${X}/${Y}`))!;
    await store.write({ ...old, fetchedAt: old.fetchedAt - 151 * DAY });
    asked = [];
    expect(await game([...island(), '--older', '150'])).toMatchObject({
      code: 0,
      out: expect.stringContaining('1 made, 4 kept, 1 without'),
    });
    expect(asked).toEqual([`12/${X}/${Y}`]);
  });
});
