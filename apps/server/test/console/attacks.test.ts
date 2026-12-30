/** What the second pair of eyes tried: sessions that end while somebody uses them, stolen ones, and the same moment twice. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Passwords } from '../../src/lib/passwords.ts';
import type { Answer } from '../support/phone.ts';
import type { Colleague } from '../support/staff.ts';
import { codeNow, colleague, use } from '../support/staff.ts';
import { untilOthersWait, watchCircles, whileChanging } from '../support/waiting.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import type { Change } from './support.ts';
import { change, invite, signIn, statuses } from './support.ts';

let world: World;
let boss: Colleague;
beforeAll(async () => {
  world = await startWorld();
  boss = await colleague(world, 'owner');
});
afterAll(() => world?.close());

const over = { status: 401, error: 'session' };
const wrong = { status: 401, error: 'credentials' };
const NEXT = 'another good sentence';

/** Everything that opens the console for somebody, and what the log says that they have done themselves. */
const wayIn = async ({ id }: Colleague) => ({
  row: (await world.db.query('SELECT * FROM staff WHERE id = $1', [id]))[0],
  done: (
    await world.db.query<{ action: string }>('SELECT action FROM audit WHERE staff_id = $1 ORDER BY id', [id])
  ).map(({ action }) => action),
});
const waitingApp = async (who: Colleague): Promise<string> =>
  codeNow(world, (await who.phone.ok('POST /admin/api/otp/setup')).secret);
const link = (who: Colleague, otp: string, password?: string) =>
  who.phone.call('POST /admin/api/otp/confirm', { body: { otp, ...(password === undefined ? {} : { password }) } });

describe('a session that an owner is just ending', () => {
  /** Each of these signs the person out everywhere. */
  const endings: Change[] = [{ disabled: true }, { role: 'support' }, { resetOtp: true }, { newPassword: true }];

  it.each(endings)('leaves no other password behind: %o', async (ending) => {
    const mia = await colleague(world, 'viewer');
    const { passwords } = world.services.staff;
    const hash = passwords.hash.bind(passwords);
    let after: unknown;
    // the current password was right; now the owner is quicker than the slow hash of the next one
    vi.spyOn(passwords, 'hash').mockImplementationOnce(async (next) => {
      expect((await change(boss, mia.id, ending)).status).toBe(200);
      after = await wayIn(mia);
      return hash(next);
    });
    const answer = await mia.phone.call('POST /admin/api/password', { body: { current: mia.password, next: NEXT } });
    vi.restoreAllMocks();
    expect(answer).toMatchObject(ending.newPassword ? wrong : over);
    expect(await wayIn(mia)).toEqual(after);
  });

  it.each(endings)('leaves no other app behind: %o', async (ending) => {
    const mia = await colleague(world, 'viewer');
    const otp = await waitingApp(mia);
    const { attempts } = world.services;
    const take = attempts.take.bind(attempts);
    let after: unknown;
    vi.spyOn(attempts, 'take').mockImplementation(async (key, allowance) => {
      // the password was right as well
      if (key.startsWith('staff:app:')) {
        expect((await change(boss, mia.id, ending)).status).toBe(200);
        after = await wayIn(mia);
      }
      return take(key, allowance);
    });
    const answer = await link(mia, otp, mia.password);
    vi.restoreAllMocks();
    expect(answer).toMatchObject(over);
    expect(await wayIn(mia)).toEqual(after);
  });

  it('is also over for what already waits for the owner to finish', async () => {
    const mia = await colleague(world, 'viewer');
    const otp = await waitingApp(mia);
    const answers: Array<Answer<unknown>> = [];
    await whileChanging(
      world.db,
      [
        `WITH ended AS (DELETE FROM staff_sessions WHERE staff_id = $1)
         UPDATE staff SET disabled = TRUE WHERE id = $1`,
        [mia.id],
      ],
      async () => {
        const next = mia.phone.call('POST /admin/api/password', { body: { current: mia.password, next: NEXT } });
        answers.push(...(await Promise.all([next, link(mia, otp, mia.password)])));
      },
      2,
    );
    expect(answers).toEqual([expect.objectContaining(over), expect.objectContaining(over)]);
    expect((await wayIn(mia)).done).toEqual(['login', 'password.changed', 'otp.linked']);
  });

  it('invites nobody and changes nobody, although the person is still an owner', async () => {
    const [eve, mia] = [await colleague(world, 'owner'), await colleague(world, 'viewer')];
    const { passwords } = world.services.staff;
    const hash = passwords.hash.bind(passwords);
    for (const action of [
      () => invite(eve, 'evil@example.com', 'owner'),
      () => change(eve, mia.id, { newPassword: true }),
    ]) {
      // a thief sits in front of the session of this owner; the other owner is quicker than the slow hash
      vi.spyOn(passwords, 'hash').mockImplementationOnce(async (word) => {
        expect((await change(boss, eve.id, { resetOtp: true })).status).toBe(200);
        return hash(word);
      });
      expect(await action()).toMatchObject(over);
      vi.restoreAllMocks();
      use(eve.phone, (await signIn(eve.phone, eve.email, eve.password)).body);
      await link(eve, await waitingApp(eve));
    }
    const team = await boss.phone.ok('GET /admin/api/staff');
    expect(team.map((member) => member.email)).not.toContain('evil@example.com');
    expect((await mia.phone.call('GET /admin/api/me')).status).toBe(200);
  });
});

describe('a stolen session', () => {
  it('cannot put another app in the place of the one that is linked', async () => {
    const mia = await colleague(world, 'support');
    const otp = await waitingApp(mia);
    for (const guess of [undefined, 'a guess of mine', mia.password.toUpperCase()]) {
      expect(await link(mia, otp, guess)).toMatchObject(wrong);
      // the same answer, so that nobody hears which code would have been right
      expect(await link(mia, '000000', guess)).toMatchObject(wrong);
    }
    expect((await wayIn(mia)).done.filter((action) => action === 'otp.linked')).toHaveLength(1);
    expect((await signIn(world.phone(), mia.email, mia.password, mia.code())).status).toBe(200);
    // whoever knows the password is the person
    expect((await link(mia, await waitingApp(mia), mia.password)).status).toBe(200);
    expect(await signIn(world.phone(), mia.email, mia.password, mia.code())).toMatchObject(wrong);
  });

  it('nor with a password that was right until a moment ago', async () => {
    const mia = await colleague(world, 'viewer');
    const otp = await waitingApp(mia);
    const { attempts } = world.services;
    const take = attempts.take.bind(attempts);
    vi.spyOn(attempts, 'take').mockImplementation(async (key, allowance) => {
      // the old one was right, and now there is another one
      if (key.startsWith('staff:app:'))
        await mia.phone.ok('POST /admin/api/password', { body: { current: mia.password, next: NEXT } });
      return take(key, allowance);
    });
    const answer = await link(mia, otp, mia.password);
    vi.restoreAllMocks();
    expect(answer).toMatchObject(wrong);
    expect((await signIn(world.phone(), mia.email, NEXT, mia.code())).status).toBe(200);
  });

  it('nor when the password is only a one-time one', async () => {
    const mia = await colleague(world, 'support');
    const given = (await change(boss, mia.id, { newPassword: true })).body.oneTimePassword!;
    use(mia.phone, (await signIn(mia.phone, mia.email, given, mia.code())).body);
    const otp = await waitingApp(mia);
    for (const guess of [undefined, mia.password]) expect(await link(mia, otp, guess)).toMatchObject(wrong);
    expect((await link(mia, otp, given)).status).toBe(200);
  });
});

describe('a session that has never shown a code', () => {
  /** The old phone is gone: until the new one is linked, the password alone is good for the first steps. */
  const withoutApp = async (): Promise<Colleague> => {
    const mia = await colleague(world, 'support');
    expect((await change(boss, mia.id, { resetOtp: true })).status).toBe(200);
    use(mia.phone, (await signIn(mia.phone, mia.email, mia.password)).body);
    return mia;
  };

  it('does not become a whole one in the moment when the person links the new phone', async () => {
    const mia = await withoutApp();
    const thief = world.phone();
    use(thief, (await signIn(thief, mia.email, mia.password)).body);
    expect((await thief.call('GET /admin/api/me')).status).toBe(200);
    expect((await link(mia, await waitingApp(mia))).status).toBe(200);
    expect(await thief.call('GET /admin/api/me')).toMatchObject(over);
    expect((await mia.phone.call('GET /admin/api/me')).status).toBe(200);
  });

  it('does not begin either when the phone is linked while the password is checked', async () => {
    const mia = await withoutApp();
    const otp = await waitingApp(mia);
    const { passwords } = world.services.staff;
    const verify = passwords.verify.bind(passwords);
    vi.spyOn(passwords, 'verify').mockImplementationOnce(async (...typed) => {
      const right = await verify(...typed);
      expect((await link(mia, otp)).status).toBe(200);
      return right;
    });
    const answer = await signIn(world.phone(), mia.email, mia.password);
    vi.restoreAllMocks();
    expect(answer).toMatchObject(wrong);
    const sessions = await world.db.query('SELECT 1 FROM staff_sessions WHERE staff_id = $1', [mia.id]);
    expect(sessions).toHaveLength(1);
  });
});

describe('a one-time password', () => {
  it('can be read to somebody on the phone, and is never kept as the own one', async () => {
    const email = 'far.away@example.com';
    const { oneTimePassword } = (await invite(boss, email)).body;
    expect(oneTimePassword).toMatch(/^([BCDFGHJKMNPQRSTVWXYZ2-9]{5}-){3}[BCDFGHJKMNPQRSTVWXYZ2-9]{5}$/);
    const heard = oneTimePassword.toLowerCase().replaceAll('-', ' ');
    const phone = world.phone();
    use(phone, (await signIn(phone, email, heard)).body);
    const save = (current: string, next: string) => phone.call('POST /admin/api/password', { body: { current, next } });
    for (const again of [oneTimePassword, heard, heard.replaceAll(' ', '')])
      expect(await save(oneTimePassword, again)).toMatchObject({ status: 400, error: 'weakPassword' });
    expect((await save(oneTimePassword.replaceAll('-', ''), 'My Own Long Words')).status).toBe(200);
    // an own password counts as it was typed
    expect(await save('my own long words', NEXT)).toMatchObject(wrong);
    expect(await signIn(world.phone(), email, 'MYOWNLONGWORDS')).toMatchObject(wrong);
    expect((await signIn(world.phone(), email, 'My Own Long Words')).status).toBe(200);
  });
});

describe('a crowd of strangers in front of the console', () => {
  it('keeps no family from logging in', async () => {
    const parent = await world.parent();
    const { keys } = world.config;
    const slow = await new Passwords(keys.peppers, { logN: 12, r: 8, p: 1 }).hash('x');
    const phone = world.phone();
    const work = await phone.work();
    const done: string[] = [];
    const crowd = Array.from({ length: 50 }, () => world.services.staff.passwords.verify('y', slow));
    await Promise.all([
      Promise.all(crowd).then(() => done.push('crowd')),
      phone
        .ok('POST /v1/auth/login', {
          body: { email: parent.email, password: parent.password, work, deviceId: phone.deviceId },
        })
        .then(() => done.push('family')),
    ]);
    // whoever stands in the same queue comes last
    expect(done).toEqual(['family', 'crowd']);
  });

  it('hears an answer before anything is written about it, so that its time does not tell who is known', async () => {
    const mia = await colleague(world, 'viewer');
    const { audit } = world.services;
    const write = audit.write.bind(audit);
    let answered = false;
    let first: string | undefined;
    vi.spyOn(audit, 'write').mockImplementationOnce(async (...line) => {
      first = answered ? 'the answer' : 'the line';
      await write(...line);
    });
    const answer = await signIn(world.phone(), mia.email, 'something else').finally(() => {
      answered = true;
    });
    await world.settled();
    vi.restoreAllMocks();
    expect(answer).toMatchObject(wrong);
    expect(first).toBe('the answer');
  });
});

describe('leaving in the moment of a change', () => {
  it.each(['viewer', 'owner'] as const)('makes nobody wait in a circle: %s', async (role) => {
    const mia = await colleague(world, role);
    const { audit } = world.services;
    const write = audit.write.bind(audit);
    let reached = (): void => {};
    const halfWay = new Promise<void>((resolve) => {
      reached = resolve;
    });
    vi.spyOn(audit, 'write').mockImplementationOnce(async (t, ...line) => {
      // the session is gone, and nothing says so yet. Now the owner comes, holds the person, and wants the session
      reached();
      await untilOthersWait(world.db, t);
      await write(t, ...line);
    });
    const circles = watchCircles(world.db);
    const leaving = mia.phone.call('POST /admin/api/logout');
    await halfWay;
    const answers = await Promise.all([leaving, change(boss, mia.id, { disabled: true })]);
    vi.restoreAllMocks();
    expect(circles()).toBe(0);
    expect(statuses(answers)).toEqual([200, 200]);
  });
});
