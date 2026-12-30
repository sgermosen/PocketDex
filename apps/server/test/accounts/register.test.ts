import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fail } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { person, startWorld } from '../support/world.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

const everything = async (): Promise<string> => {
  const tables = await world.db.query<{ name: string }>(
    "SELECT table_name AS name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'",
  );
  const rows = await Promise.all(
    tables.map(({ name }) => world.db.query<{ row: string }>(`SELECT to_jsonb(x)::TEXT AS row FROM ${name} x`)),
  );
  return rows
    .flat()
    .map((r) => r.row)
    .join('\n');
};

describe('registration', () => {
  it('creates a family with one grown-up who can play at once', async () => {
    const phone = await world.parent({ nickname: 'Merry Badger', locale: 'es-MX' });
    expect(phone.session).toMatchObject({ role: 'adult' });
    const me = await phone.ok('GET /v1/me');
    expect(me.me).toMatchObject({
      playerId: phone.id,
      role: 'adult',
      nickname: 'Merry Badger',
      ageBand: 'adult',
      level: 1,
    });
    expect(me.family.members).toHaveLength(1);
    expect(me.family.name).toBe('Badger');
    expect(me).toMatchObject({ emailVerified: false, pendingApprovals: 0 });
    expect(me.friendCode).toMatch(/^[A-Z0-9]{8}$/);
    const { state, rev } = await phone.ok('GET /v1/player');
    expect(state).toMatchObject({ id: phone.id, guest: false });
    expect(state.profile).toMatchObject({ nickname: 'Merry Badger', locale: 'es-MX' });
    expect(rev).toBeGreaterThan(0);
  });

  it('stores neither the address, nor the birth year, nor the secrets in a readable form', async () => {
    const phone = await world.parent({
      email: 'Ada.Lovelace@Example.com',
      password: 'a difference engine',
      birthYear: 1987,
    });
    await world.settled();
    const data = await everything();
    for (const secret of ['lovelace', 'Lovelace', 'difference', phone.session!.token, phone.session!.secret])
      expect(data).not.toContain(secret);
    const log = world.log.join('\n');
    expect(log).not.toMatch(/lovelace|difference/i);
    // a year stands alone; the same four digits also turn up by chance inside of a time, a hash or an id
    const year = /(?<![\da-f]-)\b1987\b/;
    for (const text of [data, log]) expect(text).not.toMatch(year);
  });

  it('sends a mail whose link confirms the address', async () => {
    const phone = await world.parent();
    await world.settled();
    const token = world.token('verify', phone.email);
    await phone.ok('POST /v1/auth/verify-email', { body: { token } });
    expect((await phone.ok('GET /v1/me')).emailVerified).toBe(true);
    // mail programs open links before the reader does
    await phone.ok('POST /v1/auth/verify-email', { body: { token } });
    world.clock.advance(73 * 3_600_000);
    expect(await phone.call('POST /v1/auth/verify-email', { body: { token } })).toMatchObject({
      status: 400,
      error: 'token',
    });
  });

  it('sends the mail again, but not all day long', async () => {
    const phone = await world.parent();
    await world.settled();
    const before = world.mails.length;
    await phone.ok('POST /v1/account/verification');
    await world.settled();
    expect(world.mails.slice(before).map((m) => m.to)).toEqual([phone.email]);
    await phone.ok('POST /v1/auth/verify-email', { body: { token: world.token('verify', phone.email) } });
    await phone.ok('POST /v1/account/verification');
    await world.settled();
    expect(world.mails).toHaveLength(before + 1);
  });

  it('is only for grown-ups', async () => {
    const phone = world.phone();
    // the clock says 2027: somebody born in 2009 may still be seventeen
    for (const birthYear of [2015, 2009, 1901]) {
      const body = {
        ...person(),
        email: 'kid@example.com',
        password: 'let me in please',
        birthYear,
        work: await phone.work(),
        deviceId: phone.deviceId,
      };
      expect(await phone.call('POST /v1/auth/register', { body })).toMatchObject({ status: 403, error: 'notAdult' });
    }
  });

  it('answers a known address with one sentence and tells the owner by mail', async () => {
    const owner = await world.parent();
    await world.settled();
    const before = world.mails.length;
    const stranger = world.phone();
    const body = {
      ...person(),
      email: owner.email.toUpperCase(),
      password: 'another password',
      work: await stranger.work(),
      deviceId: stranger.deviceId,
    };
    expect(await stranger.call('POST /v1/auth/register', { body })).toMatchObject({ status: 409, error: 'emailTaken' });
    await world.settled();
    const mails = world.mails.slice(before);
    expect(mails).toHaveLength(1);
    expect(mails[0]).toMatchObject({ to: owner.email });
    expect(mails[0]!.subject).toContain('already have');
    // no half-made family stays behind
    const [count] = await world.db.query<{ n: number }>(
      'SELECT count(*) AS n FROM families f WHERE NOT EXISTS (SELECT 1 FROM players p WHERE p.family_id = f.id)',
    );
    expect(count!.n).toBe(0);
  });

  it.each([
    ['too short', { password: 'short' }, 'invalid'],
    ['too common', { password: 'password123' }, 'weakPassword'],
    ['the own address', { email: 'grandpa.joe@example.com', password: 'grandpa.joe1' }, 'weakPassword'],
    ['no nickname of ours', { nickname: 'Peter Miller' }, 'invalid'],
    ['no address', { email: 'nobody' }, 'invalid'],
    ['a field that nobody knows', { realName: 'Peter' }, 'invalid'],
    ['no consent', { acceptTerms: false }, 'invalid'],
  ])('refuses %s', async (_, change, error) => {
    const phone = world.phone();
    const body = {
      ...person(),
      email: 'someone@example.com',
      password: 'a good long password',
      work: await phone.work(),
      deviceId: phone.deviceId,
      ...change,
    };
    expect(await phone.send('POST', '/v1/auth/register', body)).toMatchObject({ status: 400, error });
  });
});

describe('work challenge of phones that cannot prove anything', () => {
  const login = (phone: ReturnType<World['phone']>, work?: { challenge: string; answer: string }) =>
    phone.call('POST /v1/auth/login', {
      body: { email: 'a@example.com', password: 'whatever it is', deviceId: phone.deviceId, ...(work ? { work } : {}) },
    });

  it('is needed, works once and only for the phone that asked', async () => {
    const phone = world.phone();
    expect(await login(phone)).toMatchObject({ status: 403, error: 'work' });
    const work = await phone.work();
    expect(await login(world.phone(), work)).toMatchObject({ status: 403, error: 'challenge' });
    expect(await login(phone, work)).toMatchObject({ status: 401, error: 'credentials' });
    expect(await login(phone, work)).toMatchObject({ status: 403, error: 'challenge' });
  });

  it('cannot be answered wrongly or too late', async () => {
    const phone = world.phone();
    const challenge = await phone.ok('POST /v1/device/challenge', { body: { deviceId: phone.deviceId } });
    expect(challenge.difficulty).toBeGreaterThan(0);
    expect(await login(phone, fail(challenge))).toMatchObject({ status: 403, error: 'work' });
    const work = await phone.work();
    world.clock.advance(11 * 60_000);
    expect(await login(phone, work)).toMatchObject({ status: 403, error: 'challenge' });
  });

  it('is not needed for a phone that Apple or Google vouch for', async () => {
    const phone = world.phone();
    const { challenge } = await phone.ok('POST /v1/device/challenge', { body: { deviceId: phone.deviceId } });
    const { createDevProof } = await import('../../src/integrity/index.ts');
    const token = createDevProof(world.config.integrity).makeForChallenge(challenge);
    expect(
      await phone.ok('POST /v1/device/attest', {
        body: { deviceId: phone.deviceId, platform: 'android', challenge, token },
      }),
    ).toEqual({ trust: 'verified' });
    expect((await phone.ok('POST /v1/device/challenge', { body: { deviceId: phone.deviceId } })).difficulty).toBe(0);
    expect(await login(phone)).toMatchObject({ status: 401, error: 'credentials' });
    // the same challenge again proves nothing
    expect(
      await phone.call('POST /v1/device/attest', {
        body: { deviceId: phone.deviceId, platform: 'android', challenge, token },
      }),
    ).toMatchObject({ error: 'challenge' });
  });
});
