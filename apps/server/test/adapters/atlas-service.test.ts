import { constants } from 'node:fs';
import { mkdir, mkdtemp, readdir, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AtlasPack } from '@game/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AtlasOptions, AtlasTools } from '../../src/atlas/index.ts';
import { AtlasUnavailable, createAtlasService, packFolder } from '../../src/atlas/index.ts';
import { OverpassClient } from '../../src/atlas/overpass.ts';
import { tileAt } from '../../src/atlas/tile.ts';
import { Village } from './osm-village.ts';

const DAY = 24 * 60 * 60_000;
const [X, Y] = [2040, 2050];
const URL_OF_SERVER = 'http://overpass.internal/api/interpreter';

/** An Overpass server and a clock that only moves when somebody waits. */
class FakeServer {
  now = 1_000_000;
  readonly asked: Array<{ at: number; body: string; headers: Headers; url: string }> = [];
  readonly waits: number[] = [];
  readonly reports: string[] = [];
  answers: Array<() => Response | Promise<Response>> = [];
  usual: () => Response | Promise<Response> = street(X);
  /** The most questions that were open at the same time. */
  together = 0;
  private open = 0;

  readonly tools: AtlasTools = {
    fetch: async (url, init) => {
      this.asked.push({ at: this.now, body: String(init.body), headers: new Headers(init.headers), url });
      this.together = Math.max(this.together, ++this.open);
      try {
        await Promise.resolve();
        return await (this.answers.shift() ?? this.usual)();
      } finally {
        this.open--;
      }
    },
    wait: async (ms) => {
      this.waits.push(ms);
      this.now += ms;
    },
    now: () => this.now,
    random: () => 0.5,
    report: (level, message) => void this.reports.push(`${level}: ${message}`),
  };
}
const reply = (elements: unknown[], more = {}): Response => Response.json({ version: 0.6, elements, ...more });
const street = (x: number) => (): Response =>
  reply(new Village(tileAt(x, Y)).way({ highway: 'residential' }, [10, 10], [90, 10]).elements);
const status =
  (code: number, headers = {}) =>
  (): Response =>
    new Response('busy', { status: code, headers });

let folder: string;
let server: FakeServer;
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'atlas-'));
  server = new FakeServer();
});
afterEach(() => rm(folder, { recursive: true, force: true }));

const options = (atlas: Partial<AtlasOptions['atlas']> = {}): AtlasOptions => ({
  atlas: {
    provider: 'overpass',
    overpassUrl: URL_OF_SERVER,
    userAgent: 'GameServer/1.0 (+https://game.example/contact)',
    cacheDir: folder,
    refreshDays: 180,
    ...atlas,
  },
});

describe('the Overpass client', () => {
  const client = (): OverpassClient =>
    new OverpassClient(
      { url: URL_OF_SERVER, userAgent: 'GameServer/1.0 (+https://game.example/contact)' },
      server.tools,
    );

  it('says who is asking and sends the question as a form', async () => {
    await client().ask('[out:json];node(1);out;');
    const [first] = server.asked;
    expect(first!.url).toBe(URL_OF_SERVER);
    expect(first!.headers.get('user-agent')).toBe('GameServer/1.0 (+https://game.example/contact)');
    expect(new URLSearchParams(first!.body).get('data')).toBe('[out:json];node(1);out;');
  });

  it('asks one question at a time, five seconds apart', async () => {
    const c = client();
    await Promise.all([c.ask('a'), c.ask('b'), c.ask('c')]);
    expect(server.together).toBe(1);
    expect(server.asked.map((q) => q.at - 1_000_000)).toEqual([0, 5_000, 10_000]);
    expect(c.queued).toBe(0);
  });

  it('waits longer and longer when the server is busy, and lets nobody else ask meanwhile', async () => {
    server.answers = [status(429), status(504), status(502)];
    const c = client();
    const [elements] = await Promise.all([c.ask('a'), c.ask('b')]);
    expect(elements).toHaveLength(1);
    expect(server.waits).toEqual([30_000 * 1.125, 120_000 * 1.125, 600_000 * 1.125, 5_000]);
    expect(server.asked.map((q) => new URLSearchParams(q.body).get('data'))).toEqual(['a', 'a', 'a', 'a', 'b']);
  });

  it('respects a longer wish of the server', async () => {
    server.answers = [status(429, { 'retry-after': '900' })];
    await client().ask('a');
    expect(server.waits).toEqual([900_000]);
  });

  it('gives up after four attempts', async () => {
    server.usual = status(503);
    const failure = await client()
      .ask('a')
      .catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(AtlasUnavailable);
    expect((failure as AtlasUnavailable).retryAfterS).toBe(3600);
    expect(server.asked).toHaveLength(4);
    expect(server.reports).toHaveLength(1);
  });

  it.each([403, 406])('stops completely after %i', async (code) => {
    server.answers = [status(code)];
    const c = client();
    const results = await Promise.allSettled([c.ask('a'), c.ask('b')]);
    expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected']);
    await expect(c.ask('c')).rejects.toBeInstanceOf(AtlasUnavailable);
    expect(server.asked).toHaveLength(1);
    expect(server.reports).toEqual([
      expect.stringContaining(`error: The Overpass server refuses to answer us (${code})`),
    ]);
  });

  it('does not repeat questions that are wrong or lead nowhere', async () => {
    const broken = [
      status(400),
      () => new Response('<html>', { status: 200 }),
      () => Response.json({ remark: 'nothing here' }),
      () => Promise.reject(new TypeError('fetch failed')),
    ];
    for (const answer of broken) {
      server.answers = [answer];
      await expect(client().ask('a')).rejects.toBeInstanceOf(AtlasUnavailable);
    }
    expect(server.asked).toHaveLength(broken.length);
  });

  it('does not take half an answer for a whole one', async () => {
    server.answers = [
      () => reply([], { remark: 'runtime error: Query timed out in "query" at line 3 after 60 seconds.' }),
    ];
    expect(await client().ask('a')).toHaveLength(1);
    expect(server.asked).toHaveLength(2);
  });

  it('refuses work when too much of it is waiting', async () => {
    const c = client();
    const all = await Promise.allSettled(Array.from({ length: 45 }, (_, i) => c.ask(String(i))));
    expect(all.filter((r) => r.status === 'rejected')).toHaveLength(5);
  });

  it('needs an address and a name', () => {
    expect(() => new OverpassClient({ url: 'file:///etc/passwd', userAgent: 'GameServer/1.0' })).toThrow('web address');
    expect(() => new OverpassClient({ url: URL_OF_SERVER, userAgent: ' ' })).toThrow('who is asking');
  });
});

describe('real maps', () => {
  const stored = () => packFolder(join(folder, 'v1')).read(`12/${X}/${Y}`);

  it('are fetched once, however many families ask', async () => {
    const atlas = createAtlasService(options(), server.tools);
    const packs = await Promise.all([atlas.pack(X, Y), atlas.pack(X, Y), atlas.pack(X, Y)]);
    expect(server.asked).toHaveLength(1);
    expect(packs[0]!.roads).toEqual([{ c: 'street', p: [10, 10, 90, 10] }]);
    expect(packs[0]!.attribution).toContain('OpenStreetMap');

    // after a restart the pack comes from the disk
    const again = createAtlasService(options(), server.tools);
    expect(await again.pack(X, Y)).toEqual(packs[0]);
    expect(server.asked).toHaveLength(1);
    // and another server can use the folder as prepared packs
    const files = createAtlasService(options({ provider: 'files', filesDir: join(folder, 'v1') }), server.tools);
    expect(await files.pack(X, Y)).toEqual(packs[0]);
  });

  it('ask for whole tiles only', async () => {
    await createAtlasService(options(), server.tools).pack(X, Y);
    expect(new URLSearchParams(server.asked[0]!.body).get('data')).toContain(
      '[bbox:-0.26457,-0.70402,-0.17488,-0.61434]',
    );
  });

  it('are renewed after 180 days without anybody waiting', async () => {
    const first = await createAtlasService(options(), server.tools).pack(X, Y);
    server.now += 179 * DAY;
    expect((await createAtlasService(options(), server.tools).pack(X, Y)).fetchedAt).toBe(first.fetchedAt);
    expect(server.asked).toHaveLength(1);

    server.now += 2 * DAY;
    const atlas = createAtlasService(options(), server.tools);
    expect((await atlas.pack(X, Y)).fetchedAt).toBe(first.fetchedAt);
    await until(async () => ((await stored())?.fetchedAt ?? 0) > first.fetchedAt);
    expect(server.asked).toHaveLength(2);
    expect((await createAtlasService(options(), server.tools).pack(X, Y)).fetchedAt).toBeGreaterThan(first.fetchedAt);
  });

  it('stay as they are when a renewal fails, without asking again and again', async () => {
    const first = await createAtlasService(options(), server.tools).pack(X, Y);
    server.now += 200 * DAY;
    server.usual = status(400);
    const atlas = createAtlasService(options(), server.tools);
    expect(await atlas.pack(X, Y)).toEqual(first);
    await until(async () => server.reports.length === 1);
    server.now += 90 * 60_000;
    for (let i = 0; i < 3; i++) {
      expect(await atlas.pack(X, Y)).toEqual(first);
      server.now += 1_000;
    }
    await until(async () => server.reports.length === 2);
    expect(server.asked).toHaveLength(3);
  });

  it('are asked for again after a day when nothing was in them: the sea, or a region that the map service has not read', async () => {
    const service = () => createAtlasService(options(), server.tools);
    server.usual = () => reply([]);
    const sea = await service().pack(X, Y);
    expect(sea).toMatchObject({ roads: [], parks: [], water: [], buildings: [], spots: [] });
    server.now += DAY - 1_000;
    expect(await service().pack(X, Y)).toEqual(sea);
    expect(server.asked).toHaveLength(1);

    server.usual = street(X);
    server.now += 2_000;
    // nobody waits for it, the next one has the streets
    expect(await service().pack(X, Y)).toEqual(sea);
    await until(async () => (await stored())?.roads.length === 1);
    server.now += 179 * DAY;
    expect((await service().pack(X, Y)).roads).toHaveLength(1);
    expect(server.asked).toHaveLength(2);
  });

  it('are never replaced by nothing, for example when the map service has read another country', async () => {
    const first = await createAtlasService(options(), server.tools).pack(X, Y);
    server.usual = () => reply([]);
    server.now += 200 * DAY;
    const atlas = createAtlasService(options(), server.tools);
    expect(await atlas.pack(X, Y)).toEqual(first);
    await until(async () => server.reports.length === 1);
    expect(server.reports[0]).toContain('Has it read the right extract?');
    for (let hour = 1; hour < 24; hour++) {
      server.now += 60 * 60_000;
      expect(await atlas.pack(X, Y)).toEqual(first);
    }
    expect(server.asked).toHaveLength(2);
    server.now += 60 * 60_000;
    expect(await atlas.pack(X, Y)).toEqual(first);
    await until(async () => server.reports.length === 2);
    expect(await stored()).toEqual(first);
  });

  it('say honestly when there is no map, and never show an invented one', async () => {
    server.usual = status(400);
    const atlas = createAtlasService(options(), server.tools);
    const failure = await atlas.pack(X, Y).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(AtlasUnavailable);
    const second = (await atlas.pack(X, Y).catch((e: unknown) => e)) as AtlasUnavailable;
    expect(second.retryAfterS).toBe(3600);
    expect(server.asked).toHaveLength(1);
    server.now += 3_601_000;
    server.usual = () => reply([]);
    expect((await atlas.pack(X, Y)).roads).toEqual([]);
  });

  it('do not let anybody wait forever, and go on in the background', async () => {
    let finish = (): void => {};
    server.answers = [() => new Promise<Response>((resolve) => (finish = () => resolve(reply([]))))];
    const atlas = createAtlasService(options(), { ...server.tools, patienceMs: 20 });
    const failure = (await atlas.pack(X, Y).catch((e: unknown) => e)) as AtlasUnavailable;
    expect(failure.retryAfterS).toBe(30);
    finish();
    await until(async () => (await atlas.pack(X, Y).catch(() => null)) !== null);
    expect(server.asked).toHaveLength(1);
  });

  it('leave no trace of the tile in messages for the operator', async () => {
    server.usual = status(400);
    await createAtlasService(options(), server.tools)
      .pack(X, Y)
      .catch(() => {});
    server.usual = () => reply([{ type: 'way', id: 1, tags: { highway: 'residential' }, geometry: 7 }]);
    await createAtlasService(options(), server.tools)
      .pack(X + 1, Y)
      .catch(() => {});
    server.usual = street(X + 2);
    await createAtlasService(options(), server.tools).pack(X + 2, Y);
    server.usual = () => reply([]);
    server.now += 200 * DAY;
    await createAtlasService(options(), server.tools).pack(X + 2, Y);
    await until(async () => server.reports.length >= 3);
    for (const text of server.reports) expect(text).not.toMatch(/20\d\d|12\/|-0\./);
  });

  it('need an own server', () => {
    const { overpassUrl: _, ...withoutUrl } = options().atlas;
    expect(() => createAtlasService({ atlas: withoutUrl }, server.tools)).toThrow('ATLAS_OVERPASS_URL');
    const shared = options({ overpassUrl: 'https://overpass-api.de/api/interpreter' });
    expect(() => createAtlasService({ ...shared, env: 'production' }, server.tools)).toThrow('Run your own one');
    createAtlasService({ ...shared, env: 'development' }, server.tools);
    expect(server.reports[0]).toContain('Public Overpass servers do not allow this use');
  });
});

describe('packs on disk', () => {
  const pack = (id: string): AtlasPack => ({
    id,
    origin: { lat: 0, lng: 0 },
    roads: [],
    parks: [],
    water: [],
    buildings: [],
    spots: [],
    attribution: '© OpenStreetMap contributors',
    fetchedAt: 1,
  });

  it('are written completely or not at all', async () => {
    const store = packFolder(folder);
    await Promise.all([store.write(pack('12/1/2')), store.write(pack('12/1/2')), store.write(pack('12/1/3'))]);
    expect(await store.read('12/1/2')).toEqual(pack('12/1/2'));
    expect((await readdir(join(folder, '12', '1'))).sort()).toEqual(['2.json.gz', '3.json.gz']);
    expect(await store.read('12/1/4')).toBeNull();
  });

  // other systems do not offer it, and no server runs on them
  it.runIf(constants.O_NOATIME)(
    'do not say when somebody has read them: that would show where families play',
    async () => {
      const store = packFolder(folder);
      await store.write(pack('12/1/2'));
      await mkdir(join(folder, '12', '2'), { recursive: true });
      await writeFile(join(folder, '12', '2', '3.json'), JSON.stringify(pack('12/2/3')));
      const files = ['1/2.json.gz', '2/3.json'].map((name) => join(folder, '12', name));
      const copied = new Date('2026-01-01');
      for (const file of files) await utimes(file, copied, copied);
      for (const id of ['12/1/2', '12/2/3']) expect(await store.read(id)).toEqual(pack(id));
      for (const file of files) expect((await stat(file)).atime).toEqual(copied);
    },
  );

  it('may be plain text, and broken ones count as missing', async () => {
    await mkdir(join(folder, '12', '5'), { recursive: true });
    await writeFile(join(folder, '12', '5', '6.json'), JSON.stringify(pack('12/5/6')));
    await writeFile(join(folder, '12', '5', '7.json.gz'), 'half a file');
    await writeFile(join(folder, '12', '5', '8.json'), JSON.stringify(pack('12/9/9')));
    const store = packFolder(folder);
    expect(await store.read('12/5/6')).toEqual(pack('12/5/6'));
    expect(await store.read('12/5/7')).toBeNull();
    expect(await store.read('12/5/8')).toBeNull();
    await expect(store.read('12/../../etc/passwd')).rejects.toBeInstanceOf(RangeError);

    const atlas = createAtlasService(options({ provider: 'files', filesDir: folder }));
    expect((await atlas.pack(5, 6)).id).toBe('12/5/6');
    const missing = (await atlas.pack(5, 7).catch((e: unknown) => e)) as AtlasUnavailable;
    expect(missing).toBeInstanceOf(AtlasUnavailable);
    expect(missing.retryAfterS).toBeUndefined();
  });
});

describe('the invented town as a service', () => {
  it('needs no network, no disk and answers quickly the second time', async () => {
    const atlas = createAtlasService(options({ provider: 'synthetic' }), server.tools);
    const first = await atlas.pack(X, Y);
    expect(await atlas.pack(X, Y)).toBe(first);
    expect(server.asked).toHaveLength(0);
    expect(await readdir(folder)).toEqual([]);
    await expect(atlas.pack(4096, 0)).rejects.toBeInstanceOf(RangeError);
  });

  it('is never what real families get: the live map would lead them along streets that are not there', () => {
    const invented = options({ provider: 'synthetic' });
    expect(() => createAtlasService({ ...invented, env: 'production' })).toThrow('need real maps');
    for (const env of ['staging', 'development', 'test']) createAtlasService({ ...invented, env });
  });
});

async function until(isDone: () => Promise<boolean>): Promise<void> {
  for (let i = 0; i < 400; i++) {
    if (await isDone()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error('It never happened');
}
