/** Getting into the console, and trying to get in without a password, without a code, twice, or too often. */
import type { AdminSession } from '@game/core';
import { DAY, HOUR, MINUTE, SIGNATURE_WINDOW_MS } from '@game/core';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { otpAt, otpStep } from '../../src/lib/codes.ts';
import { parseKeyRing } from '../../src/lib/crypto.ts';
import type { Answer } from '../support/phone.ts';
import { Phone } from '../support/phone.ts';
import type { Colleague } from '../support/staff.ts';
import { codeNow, colleague, invited, use } from '../support/staff.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

type SignIn = { email: string; password: string; otp?: string };
const signIn = (who: SignIn, phone = world.phone()): Promise<Answer<AdminSession>> =>
  phone.call('POST /admin/api/login', {
    body: { email: who.email, password: who.password, ...(who.otp === undefined ? {} : { otp: who.otp }) },
  });
const wrong = { status: 401, error: 'credentials' };
const statuses = (answers: ReadonlyArray<Answer<unknown>>): number[] => answers.map((a) => a.status).sort();

/** What the log says about this colleague, oldest first. */
async function story(w: World, id: string): Promise<string[]> {
  await w.settled();
  const rows = await w.db.query<{ action: string; reason: string | null }>(
    "SELECT action, detail ->> 'reason' AS reason FROM audit WHERE staff_id = $1 ORDER BY id",
    [id],
  );
  return rows.map(({ action, reason }) => (reason ? `${action} ${reason}` : action));
}
const sessionsOf = async (id: string): Promise<number> =>
  (await world.db.query('SELECT 1 FROM staff_sessions WHERE staff_id = $1', [id])).length;

describe('signing in', () => {
  it('needs the password and a code of the app', async () => {
    const mia = await colleague(world, 'support');
    const { email, password } = mia;
    expect(await signIn({ email, password })).toMatchObject(wrong);
    expect(await signIn({ email, password, otp: '' })).toMatchObject(wrong);
    expect(await signIn({ email, password: 'something else', otp: mia.code() })).toMatchObject(wrong);
    expect(await signIn({ email, password, otp: '000000' })).toMatchObject(wrong);
    const good = await signIn({ email: ` ${email.toUpperCase()}`.trim(), password, otp: mia.code() });
    expect(good).toMatchObject({
      status: 200,
      body: {
        email,
        role: 'support',
        needsOtpSetup: false,
        needsPasswordChange: false,
        expiresAt: world.clock.now() + 8 * HOUR,
      },
    });
    expect((await use(world.phone(), good.body).call('GET /admin/api/players')).status).not.toBe(401);
    expect((await story(world, mia.id)).slice(-5)).toEqual([
      'login.failed code',
      'login.failed code',
      'login.failed password',
      'login.failed code',
      'login',
    ]);
  });

  it('says the same about an unknown address as about a wrong password, and works as hard for it', async () => {
    const { id, email, password } = await colleague(world, 'owner');
    const lines = async () => {
      await world.settled();
      return (await world.db.query('SELECT 1 FROM audit')).length;
    };
    const before = await lines();
    const verify = vi.spyOn(world.services.passwords, 'verify');
    const open = vi.spyOn(world.services.base.vault, 'open');
    const look = async (who: SignIn) => {
      verify.mockClear();
      open.mockClear();
      const { status, body } = await signIn(who);
      return { status, body, hashes: verify.mock.calls.length, opened: open.mock.calls.length };
    };
    const unknown = await look({ email: 'nobody@example.com', password, otp: '123456' });
    expect(unknown).toEqual({
      status: 401,
      body: { error: 'credentials', message: 'Email, password or code is not right' },
      hashes: 1,
      opened: 1,
    });
    // people type their password into the wrong field, so nothing about it is written down
    expect(await lines()).toBe(before);
    expect(await look({ email, password: 'something else', otp: '123456' })).toEqual(unknown);
    expect(await look({ email, password })).toEqual(unknown);
    vi.restoreAllMocks();
    expect((await story(world, id)).slice(-2)).toEqual(['login.failed password', 'login.failed code']);
  });

  it('is over for somebody who is switched off, and nothing is used up until they are back', async () => {
    const mia = await colleague(world, 'support');
    const otp = mia.code();
    const setDisabled = (value: boolean) =>
      world.db.query('UPDATE staff SET disabled = $2 WHERE id = $1', [mia.id, value]);
    await setDisabled(true);
    expect(await signIn({ ...mia, otp })).toMatchObject(wrong);
    expect(await signIn({ ...mia, otp: '000000' })).toMatchObject(wrong);
    expect((await story(world, mia.id)).slice(-2)).toEqual(['login.failed password', 'login.failed password']);
    await setDisabled(false);
    expect((await signIn({ ...mia, otp })).status).toBe(200);
  });

  it('takes no code of somebody else, of another time or of another app', async () => {
    const [mia, tom] = [await colleague(world, 'viewer'), await colleague(world, 'viewer')];
    const at = (step: number) => signIn({ ...mia, otp: otpAt(mia.secret, step) });
    expect(await signIn({ ...mia, otp: tom.code() })).toMatchObject(wrong);
    world.clock.advance(5 * MINUTE);
    const step = otpStep(world.clock.now());
    expect(await at(step - 2)).toMatchObject(wrong);
    expect(await at(step + 2)).toMatchObject(wrong);
    // a phone that is half a minute slow is still right, and spaces do not matter
    const code = otpAt(mia.secret, step - 1);
    expect((await signIn({ ...mia, otp: `${code.slice(0, 3)} ${code.slice(3)}` })).status).toBe(200);
    // the newer one counts afterwards, the older one never again
    expect((await at(step)).status).toBe(200);
    expect(await at(step - 1)).toMatchObject(wrong);
  });

  it('asks for a form that cannot hold anything else', async () => {
    const send = (body: unknown) => world.phone().send('POST', '/admin/api/login', body);
    const good = { email: 'a@example.com', password: 'x' };
    for (const body of [
      undefined,
      {},
      { ...good, email: 'nobody' },
      { ...good, email: ['a@example.com'] },
      { ...good, password: '' },
      { ...good, password: 'x'.repeat(5_000) },
      { ...good, otp: 123456 },
      { ...good, otp: '1'.repeat(41) },
      { ...good, role: 'owner' },
    ])
      expect(await send(body), JSON.stringify(body)?.slice(0, 80)).toMatchObject({ status: 400, error: 'invalid' });
    expect(await send(good)).toMatchObject(wrong);
  });
});

describe('a code', () => {
  it('works once, also when it is sent many times at the same moment', async () => {
    const mia = await colleague(world, 'viewer');
    const otp = mia.code();
    const before = await sessionsOf(mia.id);
    const answers = await Promise.all(Array.from({ length: 6 }, () => signIn({ ...mia, otp })));
    expect(statuses(answers)).toEqual([200, 401, 401, 401, 401, 401]);
    expect(await sessionsOf(mia.id)).toBe(before + 1);
    expect(await signIn({ ...mia, otp })).toMatchObject(wrong);
    expect((await signIn({ ...mia, otp: mia.code() })).status).toBe(200);
  });

  it('that has linked the app does not sign in anybody', async () => {
    const mia = await colleague(world, 'viewer');
    expect(await signIn({ ...mia, otp: codeNow(world, mia.secret) })).toMatchObject(wrong);
  });

  it('for an emergency works once, in any spelling, also many times at the same moment', async () => {
    const mia = await colleague(world, 'viewer');
    const { secret } = await mia.phone.ok('POST /admin/api/otp/setup');
    const { recoveryCodes } = await mia.phone.ok('POST /admin/api/otp/confirm', {
      body: { otp: codeNow(world, secret) },
    });
    expect(new Set(recoveryCodes).size).toBe(10);
    for (const code of recoveryCodes) expect(code).toMatch(/^[B-Z2-9]{5}-[B-Z2-9]{5}$/);
    const [first, second, third] = recoveryCodes as [string, string, string];
    const answers = await Promise.all(Array.from({ length: 6 }, () => signIn({ ...mia, otp: first })));
    expect(statuses(answers)).toEqual([200, 401, 401, 401, 401, 401]);
    expect(await signIn({ ...mia, otp: first })).toMatchObject(wrong);
    expect((await signIn({ ...mia, otp: ` ${second.toLowerCase().replace('-', ' ')}` })).status).toBe(200);
    // two different ones at the same moment take nothing away from each other
    const [fourth, fifth] = recoveryCodes.slice(3) as [string, string];
    expect(statuses(await Promise.all([fourth, fifth].map((otp) => signIn({ ...mia, otp }))))).toEqual([200, 200]);
    expect(statuses(await Promise.all([fourth, fifth].map((otp) => signIn({ ...mia, otp }))))).toEqual([401, 401]);
    // somebody else cannot use it, and without the password it opens nothing
    expect(await signIn({ ...(await colleague(world, 'viewer')), otp: third })).toMatchObject(wrong);
    expect(await signIn({ ...mia, password: 'something else', otp: third })).toMatchObject(wrong);
    // new ones replace the old ones
    const phone = use(world.phone(), (await signIn({ ...mia, otp: third })).body);
    const again = await phone.ok('POST /admin/api/otp/setup');
    await phone.ok('POST /admin/api/otp/confirm', { body: { otp: codeNow(world, again.secret) } });
    expect(await signIn({ ...mia, otp: recoveryCodes[6] })).toMatchObject(wrong);
    // nothing of them can be read in the database
    const [row] = await world.db.query<{ recovery: string[] }>('SELECT recovery FROM staff WHERE id = $1', [mia.id]);
    expect(row!.recovery).toHaveLength(10);
    for (const code of recoveryCodes) expect(row!.recovery.join()).not.toContain(code.slice(0, 5));
  });
});

describe('another app', () => {
  const link = (who: Colleague, otp: string) => who.phone.call('POST /admin/api/otp/confirm', { body: { otp } });

  it('counts from its first code on, and until then the old one does', async () => {
    const mia = await colleague(world, 'viewer');
    const first = await mia.phone.ok('POST /admin/api/otp/setup');
    const { secret, uri } = await mia.phone.ok('POST /admin/api/otp/setup');
    expect(uri).toBe(
      `otpauth://totp/Mirabrilla%20Console:${encodeURIComponent(mia.email)}?secret=${secret}&issuer=Mirabrilla%20Console&algorithm=SHA1&digits=6&period=30`,
    );
    expect(await link(mia, codeNow(world, first.secret))).toMatchObject({ status: 403, error: 'code' });
    expect((await signIn({ ...mia, otp: mia.code() })).status).toBe(200);
    expect(await signIn({ ...mia, otp: codeNow(world, secret) })).toMatchObject(wrong);
    expect((await link(mia, codeNow(world, secret))).status).toBe(200);
    expect(await signIn({ ...mia, otp: mia.code() })).toMatchObject(wrong);
    expect((await signIn({ ...mia, otp: codeNow(world, secret) })).status).toBe(200);
  });

  it('is linked once, also when the same code arrives many times at the same moment', async () => {
    const mia = await colleague(world, 'viewer');
    const { secret } = await mia.phone.ok('POST /admin/api/otp/setup');
    const answers = await Promise.all(Array.from({ length: 5 }, () => link(mia, codeNow(world, secret))));
    expect(statuses(answers)).toEqual([200, 403, 403, 403, 403]);
    // the codes that were shown are the ones that count
    const { recoveryCodes } = answers.find((a) => a.status === 200)!.body;
    expect((await signIn({ ...mia, otp: recoveryCodes[0] })).status).toBe(200);
    expect((await story(world, mia.id)).filter((line) => line === 'otp.linked')).toHaveLength(2);
    expect(await link(mia, codeNow(world, secret))).toMatchObject({ status: 403, error: 'code' });
  });
});

describe('a request of the console', () => {
  it('works once, for one session, and as it was signed', async () => {
    const [mia, tom] = [await colleague(world, 'viewer'), await colleague(world, 'owner')];
    const route = 'GET /admin/api/me';
    const once = { nonce: 'n'.repeat(32), timestamp: world.clock.now() };
    expect((await mia.phone.call(route, once)).status).toBe(200);
    expect(await mia.phone.call(route, once)).toMatchObject({ status: 401, error: 'replay' });
    const copies = await Promise.all(
      Array.from({ length: 6 }, () => mia.phone.call(route, { ...once, nonce: 'm'.repeat(32) })),
    );
    expect(statuses(copies)).toEqual([200, 401, 401, 401, 401, 401]);

    const forged = { status: 401, error: 'signature' };
    expect(await mia.phone.call(route, { secret: tom.phone.session!.secret })).toMatchObject(forged);
    expect(await mia.phone.call(route, { token: tom.phone.session!.token })).toMatchObject(forged);
    expect(await mia.phone.call(route, { signature: '' })).toMatchObject(forged);
    expect(
      await tom.phone.call('POST /admin/api/staff', {
        body: { email: 'evil@example.com', role: 'owner' },
        signedBody: { email: 'good@example.com', role: 'viewer' },
      }),
    ).toMatchObject(forged);
    for (const shift of [-SIGNATURE_WINDOW_MS - 1, SIGNATURE_WINDOW_MS + 1])
      expect(await mia.phone.call(route, { timestamp: world.clock.now() + shift })).toMatchObject({
        status: 401,
        error: 'clock',
      });
    expect(await mia.phone.call(route, { token: 'x'.repeat(43) })).toMatchObject({ status: 401, error: 'session' });
  });
});

describe('a session', () => {
  it('ends after eight hours, however busy it was', async () => {
    const { phone } = await colleague(world, 'viewer');
    for (let hour = 1; hour < 8; hour++) {
      world.clock.advance(HOUR);
      expect((await phone.call('GET /admin/api/me')).status).toBe(200);
    }
    world.clock.advance(HOUR - 1);
    expect((await phone.call('GET /admin/api/me')).status).toBe(200);
    world.clock.advance(1);
    expect(await phone.call('GET /admin/api/me')).toMatchObject({ status: 401, error: 'session' });
  });

  it('is one of five at most: the oldest one makes room', async () => {
    const mia = await colleague(world, 'viewer');
    const phones: Phone[] = [mia.phone];
    for (let i = 0; i < 5; i++) phones.push(use(world.phone(), (await signIn({ ...mia, otp: mia.code() })).body));
    const open = async () => statuses(await Promise.all(phones.map((p) => p.call('GET /admin/api/me'))));
    expect(await open()).toEqual([200, 200, 200, 200, 200, 401]);
    expect(await mia.phone.call('GET /admin/api/me')).toMatchObject({ status: 401 });
    await phones[1]!.ok('POST /admin/api/logout');
    expect(await open()).toEqual([200, 200, 200, 200, 401, 401]);
    expect((await story(world, mia.id)).at(-1)).toBe('logout');
  });

  it('is the only one left after the password was changed', async () => {
    const mia = await colleague(world, 'viewer');
    const other = use(world.phone(), (await signIn({ ...mia, otp: mia.code() })).body);
    const change = (current: string, next: string) =>
      mia.phone.call('POST /admin/api/password', { body: { current, next } });
    expect(await change('something else', 'another good sentence')).toMatchObject({
      status: 401,
      error: 'credentials',
      body: { message: 'The current password is not right' },
    });
    for (const next of ['aaaaaaaaaaaaaaa', 'password123', mia.email])
      expect(await change(mia.password, next), next).toMatchObject({ status: 400, error: 'weakPassword' });
    expect((await other.call('GET /admin/api/me')).status).toBe(200);
    expect((await change(mia.password, 'another good sentence')).status).toBe(200);
    expect((await mia.phone.call('GET /admin/api/me')).status).toBe(200);
    expect(await other.call('GET /admin/api/me')).toMatchObject({ status: 401, error: 'session' });
    expect(await signIn({ ...mia, otp: mia.code() })).toMatchObject(wrong);
    expect((await signIn({ ...mia, password: 'another good sentence', otp: mia.code() })).status).toBe(200);
    expect((await story(world, mia.id)).filter((line) => line === 'password.changed')).toHaveLength(2);
  });

  it('that an owner is just ending cannot save a password of its own any more', async () => {
    const [boss, mia] = [await colleague(world, 'owner'), await colleague(world, 'viewer')];
    const { passwords, staff } = world.services;
    const hash = passwords.hash.bind(passwords);
    const by = { id: '', staffId: boss.id, email: boss.email, role: 'owner' } as const;
    let given = '';
    // the current password was right; now the owner is quicker than the slow hash of the next one
    vi.spyOn(passwords, 'hash').mockImplementationOnce(async (next) => {
      given = (await staff.change(by, mia.id, { newPassword: true })).oneTimePassword ?? '';
      return hash(next);
    });
    const next = 'another good sentence';
    const answer = await mia.phone.call('POST /admin/api/password', { body: { current: mia.password, next } });
    vi.restoreAllMocks();
    expect(answer).toMatchObject(wrong);
    expect(await signIn({ ...mia, password: next, otp: mia.code() })).toMatchObject(wrong);
    expect(await signIn({ ...mia, password: given, otp: mia.code() })).toMatchObject({
      status: 200,
      body: { needsPasswordChange: true },
    });
  });

  it('does not begin when something has changed while the password was checked', async () => {
    const boss = await colleague(world, 'owner');
    const { passwords, staff } = world.services;
    const verify = passwords.verify.bind(passwords);
    const by = { id: '', staffId: boss.id, email: boss.email, role: 'owner' } as const;
    for (const change of [{ newPassword: true }, { resetOtp: true }, { disabled: true }]) {
      const mia = await colleague(world, 'viewer');
      const otp = mia.code();
      vi.spyOn(passwords, 'verify').mockImplementationOnce(async (...typed) => {
        const right = await verify(...typed);
        await staff.change(by, mia.id, change);
        return right;
      });
      expect(await signIn({ ...mia, otp }), Object.keys(change)[0]).toMatchObject(wrong);
      expect(await sessionsOf(mia.id)).toBe(0);
    }
    vi.restoreAllMocks();
  });
});

describe('the one-time password', () => {
  it('ends after seven days', async () => {
    const [early, late] = [await invited(world, 'viewer'), await invited(world, 'viewer')];
    world.clock.advance(7 * DAY - 1);
    expect((await signIn(early)).status).toBe(200);
    world.clock.advance(1);
    expect(await signIn(late)).toMatchObject(wrong);
    expect(await story(world, late.id)).toEqual(['login.failed password']);
  });

  it('always has an end in the database, and an own password never has one', async () => {
    const { id } = await invited(world, 'viewer');
    const save = (change: string) => world.db.query(`UPDATE staff SET ${change} WHERE id = $1`, [id]);
    await expect(save('password_until = NULL')).rejects.toThrow(/violates check constraint/);
    await expect(save('must_change = FALSE')).rejects.toThrow(/violates check constraint/);
    await save('must_change = FALSE, password_until = NULL');
  });
});

describe('a new pepper', () => {
  const fresh = `fresh:${Buffer.alloc(32, 'p').toString('base64')}`;
  const pepperOf = async (id: string) => {
    const [row] = await world.db.query<{ password_hash: string }>('SELECT password_hash FROM staff WHERE id = $1', [
      id,
    ]);
    return row!.password_hash.split('$')[4];
  };

  /** The same people behind a server that has a newer pepper, a minute later. */
  async function renewed(run: (second: World, phone: Phone) => Promise<void>): Promise<void> {
    const old = world.config.keys.peppers.newest;
    const env = { PASSWORD_PEPPERS: `${fresh},${old.id}:${old.key.toString('base64')}` };
    const second = await startWorld({ db: world.db, env });
    second.clock.set(world.clock.now() + MINUTE);
    try {
      await run(second, new Phone(second.app, second.clock.now));
    } finally {
      await second.settled();
      await second.app.close();
    }
  }

  it('is used from the next log-in on, and locks nobody out', async () => {
    const mia = await colleague(world, 'viewer');
    expect(await pepperOf(mia.id)).toBe(world.config.keys.peppers.newest.id);
    await renewed(async (second, phone) => {
      expect((await signIn({ ...mia, otp: codeNow(second, mia.secret) }, phone)).status).toBe(200);
      await second.settled();
      expect(await pepperOf(mia.id)).toBe(parseKeyRing(fresh).newest.id);
      second.clock.advance(MINUTE);
      expect((await signIn({ ...mia, otp: codeNow(second, mia.secret) }, phone)).status).toBe(200);
    });
  });

  it('does not bring an old password back when its new hash comes too late', async () => {
    const mia = await colleague(world, 'viewer');
    const next = 'another good sentence';
    await renewed(async (second, phone) => {
      const { passwords } = second.services;
      const hash = passwords.hash.bind(passwords);
      // the log-in has its answer; the password changes while the old one is still being hashed again
      vi.spyOn(passwords, 'hash').mockImplementationOnce(async (typed) => {
        await world.db.query('UPDATE staff SET password_hash = $2 WHERE id = $1', [mia.id, await hash(next)]);
        return hash(typed);
      });
      expect((await signIn({ ...mia, otp: codeNow(second, mia.secret) }, phone)).status).toBe(200);
      await second.settled();
      vi.restoreAllMocks();
      second.clock.advance(MINUTE);
      const otp = codeNow(second, mia.secret);
      expect(await signIn({ ...mia, otp }, phone)).toMatchObject(wrong);
      expect((await signIn({ ...mia, password: next, otp }, phone)).status).toBe(200);
    });
  });
});
