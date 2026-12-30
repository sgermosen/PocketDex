import { MINUTE } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createIntegrityVerifier } from '../../src/integrity/index.ts';
import { FakeGoogle, serviceAccount } from '../adapters/fake-google.ts';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

const login = async (phone: Phone, email: string, password: string) =>
  phone.call('POST /v1/auth/login', { body: { email, password, work: await phone.work(), deviceId: phone.deviceId } });

describe('login', () => {
  it('works on a second phone, however the address is written', async () => {
    const first = await world.parent();
    const second = world.phone();
    const answer = await login(second, ` ${first.email.toUpperCase()}`.trim(), first.password);
    expect(answer).toMatchObject({ status: 200, body: { playerId: first.id, role: 'adult' } });
    second.session = answer.body;
    expect((await second.ok('GET /v1/me')).me.playerId).toBe(first.id);
    // both phones stay logged in
    expect((await first.ok('GET /v1/sessions')).map((s) => s.current).sort()).toEqual([false, true]);
  });

  it('gives the same answer to a wrong password and to an unknown address', async () => {
    const { email } = await world.parent();
    const wrong = await login(world.phone(), email, 'not the password');
    const unknown = await login(world.phone(), 'nobody@example.com', 'not the password');
    expect(wrong.status).toBe(401);
    expect(unknown).toMatchObject({ status: wrong.status, body: wrong.body });
  });

  it('takes about as long for an unknown address, because the same work is done', async () => {
    const hashes: Array<string | null> = [];
    const { passwords } = world.services;
    const verify = passwords.verify.bind(passwords);
    passwords.verify = (password, stored) => {
      hashes.push(stored);
      return verify(password, stored);
    };
    const { email } = await world.parent();
    await login(world.phone(), email, 'not the password');
    await login(world.phone(), 'nobody@example.com', 'not the password');
    passwords.verify = verify;
    expect(hashes).toEqual([expect.stringMatching(/^scrypt\$/), null]);
  });

  it('replaces the older session of the same phone', async () => {
    const phone = await world.parent();
    const old = phone.session!;
    const answer = await login(phone, phone.email, phone.password);
    phone.session = answer.body;
    expect(await phone.ok('GET /v1/sessions')).toHaveLength(1);
    expect(await phone.call('GET /v1/me', { token: old.token, secret: old.secret })).toMatchObject({
      status: 401,
      error: 'session',
    });
  });
});

describe('a second tap on the button', () => {
  it('gives one session, whichever request is faster', async () => {
    const phone = await world.parent();
    const both = await Promise.all([1, 2].map(() => login(phone, phone.email, phone.password)));
    expect(both.map((a) => a.status)).toEqual([200, 200]);
    const works = await Promise.all(
      both.map(({ body }) => phone.call('GET /v1/me', { token: body.token, secret: body.secret })),
    );
    expect(works.map((a) => a.status).sort()).toEqual([200, 401]);
    phone.session = both[works.findIndex((a) => a.status === 200)]!.body;
    expect(await phone.ok('GET /v1/sessions')).toHaveLength(1);
  });
});

describe('sessions', () => {
  it('end at logout and after ninety quiet days', async () => {
    const phone = await world.parent();
    await phone.ok('POST /v1/auth/logout');
    expect(await phone.call('GET /v1/me')).toMatchObject({ status: 401, error: 'session' });
    const other = await world.parent();
    world.clock.advance(89 * 86_400_000);
    await other.ok('GET /v1/me');
    world.clock.advance(89 * 86_400_000);
    await other.ok('GET /v1/me');
    world.clock.advance(91 * 86_400_000);
    expect(await other.call('GET /v1/me')).toMatchObject({ status: 401, error: 'session' });
  });

  it('can be seen and ended by grown-ups for the whole family, by children only for themselves', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    const stranger = await world.parent();
    const all = await parent.ok('GET /v1/sessions');
    expect(all.map((s) => s.playerId).sort()).toEqual([parent.id, kid.id].sort());
    const own = await kid.ok('GET /v1/sessions');
    expect(own).toHaveLength(1);
    expect(own[0]).toMatchObject({ playerId: kid.id, current: true, trust: 'basic' });

    const parentSession = all.find((s) => s.playerId === parent.id)!.id;
    for (const who of [kid, stranger])
      expect(await who.call('DELETE /v1/sessions/:id', { params: { id: parentSession } })).toMatchObject({
        status: 404,
      });
    await parent.ok('DELETE /v1/sessions/:id', { params: { id: own[0]!.id } });
    expect(await kid.call('GET /v1/me')).toMatchObject({ status: 401, error: 'session' });
    expect(await parent.call('DELETE /v1/sessions/:id', { params: { id: 'something' } })).toMatchObject({
      status: 400,
      error: 'invalid',
    });
  });

  it('are at most ten per player', async () => {
    const first = await world.parent();
    for (let i = 0; i < 11; i++) {
      world.clock.advance(1000);
      expect((await login(world.phone(), first.email, first.password)).status).toBe(200);
    }
    expect(await first.call('GET /v1/me')).toMatchObject({ error: 'session' });
    const last = world.phone();
    last.session = (await login(last, first.email, first.password)).body;
    expect(await last.ok('GET /v1/sessions')).toHaveLength(10);
  });
});

describe('forgotten password', () => {
  it('gives the same answer for everybody and sends a mail only to those who have an account', async () => {
    const phone = await world.parent();
    await world.settled();
    const before = world.mails.length;
    const known = await world.phone().call('POST /v1/auth/forgot', { body: { email: phone.email } });
    const unknown = await world.phone().call('POST /v1/auth/forgot', { body: { email: 'nobody@example.com' } });
    expect(known).toMatchObject({ status: 200, body: { ok: true } });
    expect(unknown).toMatchObject({ status: known.status, body: known.body });
    await world.settled();
    expect(world.mails.slice(before).map((m) => m.to)).toEqual([phone.email]);
  });

  it('sets a new password once, logs everybody out and confirms the address', async () => {
    const phone = await world.parent();
    await world.phone().ok('POST /v1/auth/forgot', { body: { email: phone.email } });
    await world.settled();
    const token = world.token('reset', phone.email);
    const reset = (password: string, t = token) =>
      world.phone().call('POST /v1/auth/reset', { body: { token: t, password } });
    expect(await reset('password123')).toMatchObject({ status: 400, error: 'weakPassword' });
    expect(await reset('a new and better one')).toMatchObject({ status: 200 });
    expect(await reset('and yet another one')).toMatchObject({ status: 400, error: 'token' });

    expect(await phone.call('GET /v1/me')).toMatchObject({ status: 401, error: 'session' });
    expect(await login(phone, phone.email, phone.password)).toMatchObject({ error: 'credentials' });
    phone.session = (await login(phone, phone.email, 'a new and better one')).body;
    expect((await phone.ok('GET /v1/me')).emailVerified).toBe(true);
  });

  it('gives links that are valid for an hour, and only the newest one', async () => {
    const { email } = await world.parent();
    const ask = async () => {
      await world.phone().ok('POST /v1/auth/forgot', { body: { email } });
      await world.settled();
      return world.token('reset', email);
    };
    const first = await ask();
    const second = await ask();
    const reset = (token: string) =>
      world.phone().call('POST /v1/auth/reset', { body: { token, password: 'a new and better one' } });
    expect(await reset(first)).toMatchObject({ error: 'token' });
    // a link for the address is not a link for the password
    expect(await reset(world.token('verify', email))).toMatchObject({ error: 'token' });
    world.clock.advance(61 * 60_000);
    expect(await reset(second)).toMatchObject({ error: 'token' });
  });
});

describe('a phone that wants to show that it is genuine while Google does not answer', () => {
  const app = { packageName: 'org.example.walk', certificates: ['ab'.repeat(32)], serviceAccount };
  const STATEMENT = 'what-google-play-said-about-this-phone';
  let server: World;
  let google: FakeGoogle;
  beforeAll(async () => {
    google = new FakeGoogle();
    const integrity = createIntegrityVerifier(
      { integrity: { mode: 'enforce', devKey: '' }, google: app },
      { fetch: google.fetch, now: () => server.clock.now() },
    );
    server = await startWorld({ adapters: { integrity } });
  });
  afterAll(() => server?.close());

  const silent = () => Promise.reject(new TypeError('fetch failed'));
  const genuine = (challenge: string) => () =>
    Response.json({
      tokenPayloadExternal: {
        requestDetails: {
          requestPackageName: app.packageName,
          requestHash: challenge,
          timestampMillis: String(server.clock.now()),
        },
        appIntegrity: {
          appRecognitionVerdict: 'PLAY_RECOGNIZED',
          packageName: app.packageName,
          certificateSha256Digest: app.certificates,
        },
        deviceIntegrity: { deviceRecognitionVerdict: ['MEETS_DEVICE_INTEGRITY'] },
        accountDetails: { appLicensingVerdict: 'LICENSED' },
      },
    });
  const newChallenge = async (phone: Phone) =>
    (await phone.ok('POST /v1/device/challenge', { body: { deviceId: phone.deviceId } })).challenge;
  const attest = (phone: Phone, challenge: string) =>
    phone.call('POST /v1/device/attest', {
      body: { deviceId: phone.deviceId, platform: 'android', challenge, token: STATEMENT },
    });

  it('hears "in a moment", and the same challenge works then: once, and only for this phone', async () => {
    const phone = server.phone('android');
    const challenge = await newChallenge(phone);
    google.answer = silent;
    const first = await attest(phone, challenge);
    expect(first).toMatchObject({ status: 503, error: 'busy', body: { retryAfter: 5 } });
    expect(first.headers['retry-after']).toBe('5');

    google.answer = genuine(challenge);
    expect(await attest(server.phone('android'), challenge)).toMatchObject({ status: 403, error: 'challenge' });
    expect(await attest(phone, challenge)).toMatchObject({ status: 200, body: { trust: 'verified' } });
    expect(await attest(phone, challenge)).toMatchObject({ status: 403, error: 'challenge' });

    const log = server.log.join('');
    expect(log).toContain('integrity service is not reachable');
    for (const secret of [STATEMENT, challenge]) expect(log).not.toContain(secret);
  });

  it('gets no more time for its challenge than before', async () => {
    const phone = server.phone('android');
    const challenge = await newChallenge(phone);
    google.answer = silent;
    server.clock.advance(9 * MINUTE);
    expect(await attest(phone, challenge)).toMatchObject({ error: 'busy' });
    google.answer = genuine(challenge);
    server.clock.advance(MINUTE);
    expect(await attest(phone, challenge)).toMatchObject({ status: 403, error: 'challenge' });
  });

  it('cannot use it a second time while Google still thinks about the first', async () => {
    const phone = server.phone('android');
    const challenge = await newChallenge(phone);
    const asked = google.calls.length;
    let giveUp = (): void => {};
    google.answer = () =>
      new Promise((_, reject) => {
        giveUp = () => reject(new TypeError('fetch failed'));
      });
    const first = attest(phone, challenge);
    await expect.poll(() => google.calls.length).toBe(asked + 1);
    expect(await attest(phone, challenge)).toMatchObject({ status: 403, error: 'challenge' });
    giveUp();
    expect(await first).toMatchObject({ status: 503, error: 'busy' });
    expect(google.calls).toHaveLength(asked + 1);
    google.answer = genuine(challenge);
    expect(await attest(phone, challenge)).toMatchObject({ status: 200, body: { trust: 'verified' } });
  });
});
