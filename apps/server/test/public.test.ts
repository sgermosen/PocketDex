import { createHash, generateKeyPairSync, sign, verify } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import type { AssetManifest, AtlasPack, SignedManifest } from '@game/core';
import { DEFAULT_LIVE, MINUTE } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import brand from '../../../brand.json' with { type: 'json' };
import { createAtlasService, packFolder } from '../src/atlas/index.ts';
import { LINK_TEXTS } from '../src/routes/link-texts.ts';
import { CONSENT_VERSIONS } from '../src/services/consent-versions.ts';
import type { OpenPage } from './support/page.ts';
import { openPage } from './support/page.ts';
import type { World } from './support/world.ts';
import { startWorld } from './support/world.ts';

let world: World;
let folder: string;
const keys = generateKeyPairSync('ed25519');
const model = Buffer.from('a creature model');
const sha = createHash('sha256').update(model).digest('hex');

function writeManifest(version: string, files = [{ path: 'creatures/a.glb', sha256: sha, bytes: model.length }]): void {
  const manifest: AssetManifest = { version, createdAt: 1, packs: [{ id: 'core', bytes: model.length, files }] };
  const payload = JSON.stringify(manifest);
  const signature = sign(null, Buffer.from(payload), keys.privateKey).toString('base64');
  const list: SignedManifest = { payload, signature, keyId: 'test' };
  writeFileSync(join(folder, 'assets/manifest.json'), JSON.stringify(list));
}

beforeAll(async () => {
  folder = mkdtempSync(join(tmpdir(), 'game-public-'));
  mkdirSync(join(folder, 'assets/creatures'), { recursive: true });
  mkdirSync(join(folder, 'console/assets'), { recursive: true });
  writeFileSync(join(folder, 'assets/creatures/a.glb'), model);
  writeFileSync(join(folder, 'secret.txt'), 'not for everybody');
  writeFileSync(join(folder, 'console/index.html'), '<!doctype html><title>Console</title>');
  writeFileSync(join(folder, 'console/assets/app-1234.js'), 'console.log(1)');
  world = await startWorld({ env: { ASSETS_DIR: join(folder, 'assets'), ADMIN_DIR: join(folder, 'console') } });
});
afterAll(async () => {
  await world?.close();
  rmSync(folder, { recursive: true, force: true });
});

describe('health', () => {
  it('says that everything works, and 503 when the database does not answer', async () => {
    const good = await world.app.inject('/healthz');
    expect(good.statusCode).toBe(200);
    expect(good.json()).toEqual({ ok: true, db: true, version: expect.any(String), uptimeS: expect.any(Number) });
    const { query } = world.db;
    world.db.query = async () => Promise.reject(new Error('gone'));
    const bad = await world.app.inject('/healthz');
    world.db.query = query;
    expect(bad.statusCode).toBe(503);
    expect(bad.json()).toMatchObject({ ok: false, db: false });
  });
});

describe('live settings', () => {
  it('can be kept by the phone until they change', async () => {
    const first = await world.app.inject('/v1/live');
    expect(first.json()).toEqual({ live: DEFAULT_LIVE });
    const again = () => world.app.inject({ url: '/v1/live', headers: { 'if-none-match': String(first.headers.etag) } });
    expect((await again()).statusCode).toBe(304);
    await world.services.live.save(
      { ...world.services.live.config, multipliers: { ...DEFAULT_LIVE.multipliers, xp: 2 } },
      'editor@example.com',
    );
    const changed = await again();
    expect(changed.statusCode).toBe(200);
    expect(changed.json()).toMatchObject({ live: { version: 1, multipliers: { xp: 2 } } });
  });
});

describe('assets', () => {
  it('arrive with a signature over exactly the text that is sent', async () => {
    writeManifest('one');
    const reply = await world.app.inject('/v1/assets/manifest');
    const { payload, signature, keyId } = reply.json<SignedManifest>();
    expect(keyId).toBe('test');
    expect(verify(null, Buffer.from(payload), keys.publicKey, Buffer.from(signature, 'base64'))).toBe(true);
    expect(JSON.parse(payload)).toMatchObject({ version: 'one' });
    expect(
      (await world.app.inject({ url: '/v1/assets/manifest', headers: { 'if-none-match': String(reply.headers.etag) } }))
        .statusCode,
    ).toBe(304);
    writeManifest('two');
    expect(JSON.parse((await world.app.inject('/v1/assets/manifest')).json<SignedManifest>().payload)).toMatchObject({
      version: 'two',
    });
  });

  it('are files that never change, for everybody, also without an account', async () => {
    writeManifest('three');
    const get = (id: string, headers: Record<string, string> = {}) =>
      world.app.inject({ url: `/v1/assets/files/${id}`, headers });
    const reply = await get(sha);
    expect(reply.statusCode).toBe(200);
    expect(reply.rawPayload).toEqual(model);
    expect(reply.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    // a download that broke off can go on
    const part = await get(sha, { range: 'bytes=2-9' });
    expect(part.statusCode).toBe(206);
    expect(part.payload).toBe('creature');
    for (const id of ['0'.repeat(64), '..%2F..%2Fsecret.txt', 'manifest.json'])
      expect((await get(id)).statusCode).toBe(404);
  });

  it('are counted by network, and the network is all that we know of whoever loads them', async () => {
    writeManifest('three');
    const strict = await startWorld({ env: { ASSETS_DIR: join(folder, 'assets'), RATE_LIMIT_SCALE: '1' } });
    try {
      const get = (remoteAddress: string) => strict.app.inject({ url: `/v1/assets/files/${sha}`, remoteAddress });
      expect((await get('203.0.113.7')).statusCode).toBe(200);
      const village = 'files:203.0.113.0/24';
      expect(strict.services.limiter.count(village)).toBe(1);
      for (let i = 1; i < 20_000; i++) strict.services.limiter.take(village, { max: 20_000, windowS: 3_600 });
      const late = await get('203.0.113.200');
      expect(late.statusCode).toBe(429);
      expect(late.json()).toMatchObject({ error: 'slowDown' });
      expect(Number(late.headers['retry-after'])).toBeGreaterThan(0);
      expect((await get('198.51.100.7')).statusCode).toBe(200);
      strict.clock.advance(60 * MINUTE);
      expect((await get('203.0.113.7')).statusCode).toBe(200);
      const lines = strict.log.filter((line) => line.includes('/v1/assets/files/'));
      expect(lines).toHaveLength(4);
      for (const line of lines) {
        expect(line).not.toContain(sha);
        expect(line).not.toMatch(/203\.0\.113\.[1-9]|198\.51\.100\.[1-9]/);
      }
    } finally {
      await strict.close();
    }
  });

  it('are only those from the list that are there and complete, and never outside of the folder', async () => {
    const other = createHash('sha256').update('not for everybody').digest('hex');
    writeManifest('four', [
      { path: '../secret.txt', sha256: other, bytes: 17 },
      { path: 'creatures/a.glb', sha256: sha, bytes: model.length + 1 },
    ]);
    expect(await world.services.assets.open()).toMatchObject({ files: new Map(), missing: 2 });
  });

  it('may be copied to the server after the list', async () => {
    const late = Buffer.from('a file that is still on its way');
    const id = createHash('sha256').update(late).digest('hex');
    const get = () => world.app.inject(`/v1/assets/files/${id}`);
    writeManifest('five', [{ path: 'creatures/late.glb', sha256: id, bytes: late.length }]);
    expect((await get()).statusCode).toBe(404);
    writeFileSync(join(folder, 'assets/creatures/late.glb'), late);
    world.clock.advance(MINUTE);
    expect((await get()).rawPayload).toEqual(late);
  });

  it('are an empty list while the list itself cannot be read', async () => {
    writeFileSync(join(folder, 'assets/manifest.json'), '{"payload":"{\\"version');
    const { payload } = (await world.app.inject('/v1/assets/manifest')).json<SignedManifest>();
    expect(JSON.parse(payload)).toMatchObject({ packs: [] });
    writeManifest('six');
    expect((await world.services.assets.open()).files.size).toBe(1);
  });

  it('are an empty list before the first build', async () => {
    const empty = await startWorld();
    try {
      const { payload } = (await empty.app.inject('/v1/assets/manifest')).json<SignedManifest>();
      expect(JSON.parse(payload)).toMatchObject({ packs: [] });
    } finally {
      await empty.close();
    }
  });
});

describe('region packs', () => {
  const get = (tile: string, headers: Record<string, string> = {}) =>
    world.app.inject({ url: `/v1/atlas/12/${tile}`, headers });

  it('come compressed and only once', async () => {
    const br = await get('2200/1343', { 'accept-encoding': 'gzip, br' });
    expect(br.headers['content-encoding']).toBe('br');
    // an iPhone would keep the map around the home
    expect(br.headers['cache-control']).toBe('no-store');
    const pack = JSON.parse(brotliDecompressSync(br.rawPayload).toString()) as AtlasPack;
    expect(pack).toMatchObject({ id: '12/2200/1343', attribution: expect.any(String) });
    expect(pack.roads.length).toBeGreaterThan(0);
    const gz = await get('2200/1343', { 'accept-encoding': 'gzip' });
    expect(JSON.parse(gunzipSync(gz.rawPayload).toString())).toEqual(pack);
    const plain = await get('2200/1343');
    expect(plain.headers['content-encoding']).toBeUndefined();
    expect(plain.json()).toEqual(pack);
    const again = await get('2200/1343', { 'if-none-match': String(br.headers.etag) });
    expect(again.statusCode).toBe(304);
    expect(again.rawPayload).toHaveLength(0);
  });

  it('that nobody has made are not there, and the log does not say where somebody looked', async () => {
    const made = join(folder, 'maps');
    const files = await startWorld({ db: world.db, env: { ATLAS_PROVIDER: 'files', ATLAS_FILES_DIR: made } });
    try {
      const { pack } = createAtlasService({ ...files.config, atlas: { ...files.config.atlas, provider: 'synthetic' } });
      await packFolder(made).write(await pack(2200, 1343));
      expect((await files.app.inject('/v1/atlas/12/2200/1343')).json()).toEqual(await pack(2200, 1343));
      const missing = await files.app.inject('/v1/atlas/12/2201/1343');
      expect(missing.statusCode).toBe(404);
      // no "retryAfter": the phone shows its meadow at once and asks again another day
      expect(missing.json()).toEqual({ error: 'notFound', message: 'There is no map for this region yet' });
      expect(missing.headers['cache-control']).toBe('no-store');
      const lines = files.log.map((line) => JSON.parse(line) as { level: number; msg?: string });
      expect(lines.filter(({ msg }) => msg?.includes('map'))).toEqual([
        { level: 30, time: expect.any(Number), msg: 'somebody asked for a region without a map' },
      ]);
      // without the clock: once a day its number has a 2200 in it as well
      expect(JSON.stringify(lines.map((line) => ({ ...line, time: 0 })))).not.toMatch(/220[01]|1343/);
    } finally {
      await files.app.close();
    }
  });

  it('exist only for real tiles of this size', async () => {
    for (const tile of ['4096/0', '-1/0', '1.5/2', '01/2', 'x/y', '1e3/5'])
      expect((await get(tile)).statusCode, tile).toBe(400);
    expect((await world.app.inject('/v1/atlas/14/8800/5373')).statusCode).toBe(404);
  });
});

/** What the server answers when the page of the second letter asks what it is about. */
const YES = { nickname: 'Brave Marmot', at: Date.UTC(2027, 2, 10, 12), version: CONSENT_VERSIONS[0] };

describe('web pages', () => {
  const kinds = ['verify', 'reset', 'consent', 'leave'] as const;
  const script = async (): Promise<string> => (await world.app.inject('/link/page.js')).payload;

  it('behind the links in mails are strict, and never older than the server', async () => {
    for (const kind of kinds) {
      const page = await world.app.inject(`/link/${kind}`);
      expect(page.statusCode).toBe(200);
      expect(page.headers['content-type']).toContain('text/html');
      expect(page.headers['content-security-policy']).toContain("script-src 'self'");
      expect(page.headers['content-security-policy']).not.toContain('unsafe');
      expect(page.headers['referrer-policy']).toBe('no-referrer');
      expect(page.headers['cache-control']).toBe('no-store');
      const [style, code] = [...page.payload.matchAll(/(?:href|src)="(\/link\/page\.(?:css|js)\?[0-9a-f]{12})"/g)];
      expect((await world.app.inject(style![1]!)).headers['content-type']).toContain('css');
      expect((await world.app.inject(code![1]!)).headers['content-type']).toContain('javascript');
      // whoever has switched off JavaScript learns whom to ask
      expect(page.payload).toMatch(/<noscript>.*write to us.*escríbenos.*<\/noscript>/);
    }
  });

  it('do nothing by being opened: a mail program and the filter of a company open every link before the reader', async () => {
    const code = await script();
    for (const kind of kinds) {
      const answer = () => ({ status: 200, body: { ...YES, from: 'nobody' } });
      const page = await openPage(code, { kind, hash: `#${'s'.repeat(43)}` }, answer);
      // only the second letter asks what it is about, and that changes nothing: accounts/letters.test.ts
      expect(page.sent.map(({ path }) => path)).toEqual(kind === 'consent' ? ['/v1/auth/consent'] : []);
      expect(page.address()).toBe(`/link/${kind}`);
    }
    for (const kind of kinds) expect((await openPage(code, { kind })).sent).toEqual([]);
  });

  it('do what somebody presses, and nothing else', async () => {
    const [code, token] = [await script(), 's'.repeat(43)];
    const { verify, consent, leave } = LINK_TEXTS.en;
    const open = (kind: string, answer?: Parameters<typeof openPage>[2]) =>
      openPage(code, { kind, hash: `#${token}` }, answer);
    const yours = () => ({ status: 200, body: { ...YES, from: 'you' } });
    const requests = (page: OpenPage) => page.sent.map(({ path }) => path.replace('/v1/auth/', ''));

    const address = await open('verify');
    await address.press(verify.button);
    expect(address.sent).toEqual([{ path: '/v1/auth/verify-email', body: { token } }]);
    expect(address.title()).toBe(verify.done.title);

    const fine = await open('consent', yours);
    expect(fine.title()).toBe('You said yes for Brave Marmot');
    expect(fine.link()).toBeUndefined();
    await fine.press(consent.from.you.fine);
    expect([requests(fine), fine.buttons()]).toEqual([['consent'], []]);

    const back = await open('consent', yours);
    await back.press(consent.from.you.takeBack);
    expect(requests(back)).toEqual(['consent']);
    await back.press(consent.sure.erase);
    expect(back.sent.at(-1)).toEqual({ path: '/v1/auth/consent/take-back', body: { token } });
    expect(back.title()).toBe(consent.done);

    const deleteAfter = Date.UTC(2027, 2, 24, 12);
    const goodbye = await open('leave', () => ({ status: 200, body: { deleteAfter } }));
    expect(goodbye.hasForm()).toBe(false);
    await goodbye.press(leave.sure.erase);
    expect(goodbye.sent).toEqual([{ path: '/v1/auth/leave', body: { token } }]);
    expect(goodbye.title()).toBe('We delete it on March 24, 2027.');
  });

  it.each(['en', 'es'] as const)(
    'tell whoever was invited what confirming means, before anything is sent: %s',
    async (language) => {
      const [code, token] = [await script(), 's'.repeat(43)];
      const { verify, reset } = LINK_TEXTS[language];
      const open = (kind: string, end: string) => openPage(code, { kind, hash: `#${token}${end}`, language });

      const address = await open('verify', '.invited');
      expect([address.title(), address.text(), address.sent]).toEqual([verify.invited.title, verify.invited.text, []]);
      await address.press(verify.invited.button);
      expect(address.sent).toEqual([{ path: '/v1/auth/verify-email', body: { token } }]);
      expect(address.address()).toBe('/link/verify');

      const password = await open('reset', '.invited');
      expect(password.text()).toBe(reset.introInvited);
      await password.type('seven sleepy umbrellas');
      expect(password.sent).toEqual([{ path: '/v1/auth/reset', body: { token, password: 'seven sleepy umbrellas' } }]);

      const [plain, own] = [await open('verify', ''), await open('reset', '')];
      expect([plain.text(), own.text()]).toEqual([verify.text, reset.intro]);
    },
  );

  it.each([
    ['en-US', 'Now you decide for Brave Marmot', 'Yes, Brave Marmot plays on', '/consent/'],
    ['es-MX', 'Ahora decides tú por Brave Marmot', 'Sí, Brave Marmot sigue jugando', '/es/consent/'],
  ])(
    'ask for a new yes when nobody stands behind the old one, beside the text that it is for: %s',
    async (language, title, yes, path) => {
      const code = await script();
      const { consent } = LINK_TEXTS[language.startsWith('es') ? 'es' : 'en'];
      const answers = (from: string) => (asked: string) => ({
        status: 200,
        body: asked === '/v1/auth/consent' ? { ...YES, from } : { ok: true },
      });
      const open = (from: string) =>
        openPage(code, { kind: 'consent', hash: `#${'s'.repeat(43)}`, language }, answers(from));

      const page = await open('nobody');
      expect([page.title(), page.link()]).toEqual([title, [consent.read, `${brand.website}${path}${YES.version}`]]);
      // no answer is a good answer, too
      expect(page.text()).toMatch(/nothing changes|no cambia nada/);
      await page.press(yes);
      expect(page.sent.slice(1)).toEqual([
        { path: '/v1/auth/consent/renew', body: { token: 's'.repeat(43), version: YES.version } },
      ]);
      expect([page.title(), page.buttons(), page.link()]).toEqual([
        consent.renewed.title.replace('{nickname}', 'Brave Marmot'),
        [],
        undefined,
      ]);

      const no = await open('nobody');
      await no.press(consent.from.nobody.takeBack);
      expect([no.sent.length, no.link()]).toEqual([1, undefined]);
      await no.press(consent.sure.erase);
      expect(no.sent.at(-1)!.path).toBe('/v1/auth/consent/take-back');

      // somebody else in the family stands behind it: this one can take it back, but nobody asks them for one
      const other = await open('somebody');
      await other.press(consent.from.somebody.fine);
      expect([other.sent.length, other.title()]).toEqual([1, consent.thanks]);
    },
  );

  it('send whoever cannot decide right now to us, without a word about the reason', async () => {
    const [code, hash] = [await script(), `#${'s'.repeat(43)}`];
    const { consent } = LINK_TEXTS.en;
    const no = { status: 403, body: { error: 'suspended' } };
    const page = await openPage(code, { kind: 'consent', hash }, () => no);
    expect([page.text(), page.buttons()]).toEqual([consent.closed, []]);
    expect(consent.closed).toContain(brand.supportEmail);
    // also when it begins between looking and pressing
    for (const [from, ways] of [
      ['nobody', ['Yes, Brave Marmot plays on']],
      ['you', [consent.from.you.takeBack, consent.sure.erase]],
    ] as const) {
      const late = await openPage(code, { kind: 'consent', hash }, (path) =>
        path === '/v1/auth/consent' ? { status: 200, body: { ...YES, from } } : no,
      );
      for (const button of ways) await late.press(button);
      expect(late.problem()).toBe(consent.closed);
    }
    for (const { consent } of Object.values(LINK_TEXTS)) expect(consent.closed).not.toMatch(/paus|danger|peligro/i);
  });

  it('help on when a link is used up or too old, or was cut off on its way', async () => {
    const [code, hash] = [await script(), '#abc'];
    for (const error of ['token', 'invalid'])
      for (const [kind, button] of [
        ['verify', LINK_TEXTS.es.verify.button],
        ['consent', null],
        ['leave', LINK_TEXTS.es.leave.sure.erase],
      ] as const) {
        const page = await openPage(code, { kind, hash, language: 'es-MX' }, () => ({ status: 400, body: { error } }));
        if (button) await page.press(button);
        expect(page.title(), `${kind} ${error}`).toBe('Este enlace ya no funciona');
        expect(page.buttons()).toEqual([]);
        // here somebody without a phone can ask for another letter
        expect(page.hasForm()).toBe(kind === 'leave');
      }
    const leave = await openPage(code, { kind: 'leave' });
    await leave.type('parent@example.com');
    expect(leave.sent).toEqual([{ path: '/v1/auth/leave-link', body: { email: 'parent@example.com' } }]);
    expect([leave.title(), leave.hasForm()]).toEqual([LINK_TEXTS.en.leave.sent.title, false]);
  });

  it('count the letters of a new password: a browser does that only for those that somebody types', async () => {
    const token = 's'.repeat(43);
    const { wrong, title, done } = LINK_TEXTS.en.reset;
    const page = await openPage(await script(), { kind: 'reset', hash: `#${token}` });
    await page.type('short');
    expect([page.title(), page.problem(), page.sent]).toEqual([title, wrong, []]);
    await page.type('seven sleepy umbrellas');
    expect(page.sent).toEqual([{ path: '/v1/auth/reset', body: { token, password: 'seven sleepy umbrellas' } }]);
    expect([page.title(), page.problem()]).toEqual([done.title, '']);
  });

  it('of the console are served under /admin/', async () => {
    const page = await world.app.inject('/admin/');
    expect(page.payload).toContain('Console');
    expect(page.headers['content-security-policy']).toContain("script-src 'self'");
    expect(page.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(page.headers['cache-control']).toBe('no-cache');
    expect((await world.app.inject('/admin')).headers.location).toBe('/admin/');
    expect((await world.app.inject('/admin/assets/app-1234.js')).headers['cache-control']).toContain('immutable');
    expect((await world.app.inject('/admin/..%2F..%2Fsecret.txt')).statusCode).toBeGreaterThanOrEqual(400);
    expect((await world.app.inject('/admin/api/me')).json()).toHaveProperty('error');
  });
});
