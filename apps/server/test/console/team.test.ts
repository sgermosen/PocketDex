/** The team behind the console: inviting, changing, helping somebody back in, and the log that remembers all of it. */
import type { AdminRole, AuditRow } from '@game/core';
import { DAY, MINUTE } from '@game/core';
import { describe, expect, it, vi } from 'vitest';
import type { Answer, Phone } from '../support/phone.ts';
import type { Colleague } from '../support/staff.ts';
import { codeNow, colleague, invited, use } from '../support/staff.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

/** Every test has a team of its own, because the last owner of a team is special. */
async function office<T>(run: (world: World) => Promise<T>, env: Record<string, string> = {}): Promise<T> {
  const world = await startWorld({ env });
  try {
    return await run(world);
  } finally {
    await world.settled();
    await world.close();
  }
}

type Change = Parameters<World['services']['staff']['change']>[2];
const change = (who: Colleague, id: string, body: Change) =>
  who.phone.call('PATCH /admin/api/staff/:id', { params: { id }, body });
const invite = (who: Colleague, email: string, role: AdminRole = 'viewer') =>
  who.phone.call('POST /admin/api/staff', { body: { email, role } });
const isIn = async (who: Colleague): Promise<boolean> => (await who.phone.call('GET /admin/api/me')).status === 200;
const statuses = (answers: ReadonlyArray<Answer<unknown>>): number[] => answers.map((a) => a.status).sort();
const signIn = (phone: Phone, email: string, password: string, otp?: string) =>
  phone.call('POST /admin/api/login', { body: { email, password, ...(otp === undefined ? {} : { otp }) } });

async function log(world: World, who: Colleague): Promise<AuditRow[]> {
  await world.settled();
  return (await who.phone.ok('GET /admin/api/audit')).rows;
}

describe('a new colleague', () => {
  it('goes the whole way from the invitation to the first page', () =>
    office(async (world) => {
      const boss = await colleague(world, 'owner');
      world.clock.advance(MINUTE);
      const email = 'Mia@Example.com';
      const { member, oneTimePassword } = (await invite(boss, email, 'support')).body;
      expect(member).toEqual({
        id: expect.any(String),
        email: 'mia@example.com',
        role: 'support',
        otp: false,
        disabled: false,
        createdAt: world.clock.now(),
      });
      expect(oneTimePassword).toHaveLength(16);

      const phone = world.phone();
      const session = await phone.ok('POST /admin/api/login', { body: { email, password: oneTimePassword } });
      expect(session).toMatchObject({
        email: 'mia@example.com',
        role: 'support',
        needsOtpSetup: true,
        needsPasswordChange: true,
      });
      use(phone, session);
      const next = 'a very long walk';
      expect(
        await phone.call('POST /admin/api/password', { body: { current: oneTimePassword, next: oneTimePassword } }),
      ).toMatchObject({
        status: 400,
        error: 'weakPassword',
        body: { message: 'Choose another password than the one that you were given' },
      });
      await phone.ok('POST /admin/api/password', { body: { current: oneTimePassword, next } });
      expect(await phone.ok('GET /admin/api/me')).toMatchObject({ needsOtpSetup: true, needsPasswordChange: false });
      const { secret } = await phone.ok('POST /admin/api/otp/setup');
      const { recoveryCodes } = await phone.ok('POST /admin/api/otp/confirm', {
        body: { otp: codeNow(world, secret) },
      });
      expect(recoveryCodes).toHaveLength(10);
      expect(await phone.ok('GET /admin/api/me')).toEqual({
        email: 'mia@example.com',
        role: 'support',
        needsOtpSetup: false,
        needsPasswordChange: false,
      });
      expect((await phone.call('GET /admin/api/staff')).status).toBe(403);
      await phone.ok('POST /admin/api/logout');
      world.clock.advance(MINUTE);
      expect((await signIn(phone, email, oneTimePassword, codeNow(world, secret))).status).toBe(401);
      expect((await signIn(phone, email, next, codeNow(world, secret))).status).toBe(200);

      expect(await boss.phone.ok('GET /admin/api/staff')).toEqual([
        expect.objectContaining({ id: boss.id, email: boss.email, role: 'owner', otp: true }),
        { ...member, otp: true },
      ]);
      const mine = (await log(world, boss)).filter((line) => line.actor === 'mia@example.com');
      expect(mine.map((line) => line.action).reverse()).toEqual([
        'login',
        'password.changed',
        'otp.linked',
        'logout',
        'login.failed',
        'login',
      ]);
    }));

  it('is invited once, also by two people at the same moment', () =>
    office(async (world) => {
      const [ada, ben] = [await colleague(world, 'owner'), await colleague(world, 'owner')];
      const answers = await Promise.all(
        [ada, ben, ada, ben].map((who, i) => invite(who, i % 2 ? 'NEW@example.com' : 'new@example.com')),
      );
      expect(statuses(answers)).toEqual([200, 409, 409, 409]);
      expect(answers.find((a) => a.status === 409)).toMatchObject({ error: 'emailTaken' });
      expect(await invite(ada, ben.email)).toMatchObject({ status: 409, error: 'emailTaken' });
      // the password that was shown is the one that counts
      const { oneTimePassword } = answers.find((a) => a.status === 200)!.body;
      expect((await signIn(world.phone(), 'new@example.com', oneTimePassword)).status).toBe(200);
      expect((await log(world, ada)).filter((line) => line.action === 'staff.create' && line.actor !== 'test')).toEqual(
        [expect.objectContaining({ detail: { role: 'viewer' }, target: expect.any(String) })],
      );
    }));
});

describe('changing somebody', () => {
  it('refuses what makes no sense', () =>
    office(async (world) => {
      const [boss, mia] = [await colleague(world, 'owner'), await colleague(world, 'viewer')];
      const send = (id: string, body: unknown) => boss.phone.send('PATCH', `/admin/api/staff/${id}`, body);
      for (const body of [
        undefined,
        {},
        [],
        { resetOtp: false },
        { newPassword: false },
        { role: 'king' },
        { role: null },
        { disabled: 'yes' },
        { role: 'owner', email: 'evil@example.com' },
      ])
        expect(await send(mia.id, body), JSON.stringify(body)).toMatchObject({ status: 400, error: 'invalid' });
      expect(await send('me', { role: 'owner' })).toMatchObject({ status: 400, error: 'invalid' });
      expect(await change(boss, '00000000-0000-4000-8000-000000000000', { role: 'owner' })).toMatchObject({
        status: 404,
        error: 'notFound',
      });
      // the own account, in every spelling of its id
      await colleague(world, 'owner');
      for (const body of [{ role: 'viewer' }, { disabled: true }, { resetOtp: true }, { newPassword: true }] as const)
        for (const id of [boss.id, boss.id.toUpperCase()])
          expect(await change(boss, id, body)).toMatchObject({ status: 403, error: 'forbidden' });
      expect(await isIn(boss)).toBe(true);
      expect(await isIn(mia)).toBe(true);
      expect((await log(world, boss)).filter((line) => line.action === 'staff.change')).toEqual([]);
    }));

  it('ends all sessions with a new role, a new password, without an app, and without the account', () =>
    office(async (world) => {
      const boss = await colleague(world, 'owner');
      const cases: Array<[Change, boolean]> = [
        [{ role: 'support' }, false],
        [{ role: 'viewer' }, true],
        [{ disabled: false }, true],
        [{ disabled: true }, false],
        [{ resetOtp: true }, false],
        [{ newPassword: true }, false],
        [{ role: 'viewer', disabled: false, resetOtp: false, newPassword: false }, true],
      ];
      for (const [body, stays] of cases) {
        const mia = await colleague(world, 'viewer');
        const second = use(world.phone(), (await signIn(world.phone(), mia.email, mia.password, mia.code())).body);
        const { status, body: member } = await change(boss, mia.id, body);
        expect(status).toBe(200);
        expect(member, JSON.stringify(body)).toMatchObject({
          id: mia.id,
          email: mia.email,
          role: body.role ?? 'viewer',
          disabled: body.disabled ?? false,
          otp: !body.resetOtp,
        });
        expect(await isIn(mia), JSON.stringify(body)).toBe(stays);
        expect((await second.call('GET /admin/api/me')).status).toBe(stays ? 200 : 401);
        expect((await log(world, boss))[0]).toMatchObject({
          actor: boss.email,
          action: 'staff.change',
          target: mia.id,
          detail: body,
        });
      }
      expect(await isIn(boss)).toBe(true);
    }));

  it('gives somebody who is back the old password and the old app', () =>
    office(async (world) => {
      const [boss, mia] = [await colleague(world, 'owner'), await colleague(world, 'editor')];
      await change(boss, mia.id, { disabled: true });
      expect((await signIn(world.phone(), mia.email, mia.password, mia.code())).status).toBe(401);
      expect((await change(boss, mia.id, { disabled: false })).body).toMatchObject({ otp: true, role: 'editor' });
      expect((await signIn(world.phone(), mia.email, mia.password, mia.code())).status).toBe(200);
    }));

  it('helps who has forgotten the password: a new one for seven days, and the app stays', () =>
    office(async (world) => {
      const [boss, mia] = [await colleague(world, 'owner'), await colleague(world, 'viewer')];
      const { body } = await change(boss, mia.id, { newPassword: true });
      const password = body.oneTimePassword!;
      expect(password).toHaveLength(16);
      expect((await change(boss, mia.id, { role: 'viewer' })).body).not.toHaveProperty('oneTimePassword');
      const phone = world.phone();
      expect((await signIn(phone, mia.email, mia.password, mia.code())).status).toBe(401);
      expect((await signIn(phone, mia.email, password)).status).toBe(401);
      const { body: session } = await signIn(phone, mia.email, password, mia.code());
      expect(session).toMatchObject({ needsPasswordChange: true, needsOtpSetup: false });
      use(phone, session);
      expect((await phone.call('GET /admin/api/players')).status).not.toBe(200);
      await phone.ok('POST /admin/api/password', { body: { current: password, next: mia.password } });
      expect((await signIn(world.phone(), mia.email, mia.password, mia.code())).status).toBe(200);

      const late = (await change(boss, mia.id, { newPassword: true })).body.oneTimePassword!;
      world.clock.advance(7 * DAY);
      expect((await signIn(world.phone(), mia.email, late, mia.code())).status).toBe(401);
    }));

  it('helps who has lost the phone: the app, the recovery codes and a half linked app are gone', () =>
    office(async (world) => {
      const [boss, mia] = [await colleague(world, 'owner'), await colleague(world, 'viewer')];
      await mia.phone.ok('POST /admin/api/otp/setup');
      await change(boss, mia.id, { resetOtp: true });
      const [row] = await world.db.query(
        'SELECT otp_enc, otp_new_enc, otp_step, recovery, must_change FROM staff WHERE id = $1',
        [mia.id],
      );
      expect(row).toEqual({ otp_enc: null, otp_new_enc: null, otp_step: 0, recovery: [], must_change: false });
      const phone = world.phone();
      const { body: session } = await signIn(phone, mia.email, mia.password);
      expect(session).toMatchObject({ needsPasswordChange: false, needsOtpSetup: true });
      use(phone, session);
      const { secret } = await phone.ok('POST /admin/api/otp/setup');
      await phone.ok('POST /admin/api/otp/confirm', { body: { otp: codeNow(world, secret) } });
      expect((await signIn(world.phone(), mia.email, mia.password)).status).toBe(401);
      expect((await signIn(world.phone(), mia.email, mia.password, mia.code())).status).toBe(401);
      expect((await signIn(world.phone(), mia.email, mia.password, codeNow(world, secret))).status).toBe(200);
    }));
});

describe('somebody who has just lost the role', () => {
  it('cannot finish what was under way: no invitation and no change', () =>
    office(async (world) => {
      const [ada, ben] = [await colleague(world, 'owner'), await colleague(world, 'owner')];
      const mia = await colleague(world, 'viewer');
      const { passwords } = world.services;
      const hash = passwords.hash.bind(passwords);
      for (const action of [
        () => invite(ada, 'evil@example.com', 'owner'),
        () => change(ada, mia.id, { newPassword: true }),
      ]) {
        // the guard has let her in; the other owner is quicker than the slow hash of the one-time password
        vi.spyOn(passwords, 'hash').mockImplementationOnce(async (word) => {
          await world.db.query("UPDATE staff SET role = 'viewer' WHERE id = $1", [ada.id]);
          return hash(word);
        });
        expect(await action()).toMatchObject({ status: 403, error: 'forbidden' });
        await world.db.query("UPDATE staff SET role = 'owner' WHERE id = $1", [ada.id]);
      }
      vi.restoreAllMocks();
      expect((await ben.phone.ok('GET /admin/api/staff')).map((m) => m.role).sort()).toEqual([
        'owner',
        'owner',
        'viewer',
      ]);
      expect(await isIn(mia)).toBe(true);
      expect(
        (await log(world, ben)).filter((line) => line.actor === ada.email && line.action.startsWith('staff')),
      ).toEqual([]);
    }));
});

describe('the last owner', () => {
  it('stays, whoever wants it otherwise', () =>
    office(async (world) => {
      const boss = await colleague(world, 'owner');
      const stay = { status: 409, error: 'conflict', body: { message: 'The last owner has to stay' } };
      for (const body of [{ role: 'viewer' }, { disabled: true }, { role: 'editor', newPassword: true }] as const)
        expect(await change(boss, boss.id, body)).toMatchObject(stay);
      // somebody who is switched off cannot help anybody
      const other = await colleague(world, 'owner');
      await change(boss, other.id, { disabled: true });
      expect(await change(boss, boss.id, { role: 'viewer' })).toMatchObject(stay);
      await expect(world.services.staff.add({ email: boss.email, role: 'viewer' }, 'server command')).rejects.toThrow(
        'The last owner has to stay',
      );
      expect(await isIn(boss)).toBe(true);
    }));

  it('is one of two who take the role away from each other at the same moment', async () => {
    for (const body of [{ role: 'viewer' }, { disabled: true }] as const)
      await office(async (world) => {
        const [ada, ben] = [await colleague(world, 'owner'), await colleague(world, 'owner')];
        const answers = await Promise.all([change(ada, ben.id, body), change(ben, ada.id, body)]);
        // the second one is asked again after the wait: nobody who has lost the role may still use it
        expect(answers.map((a) => a.status).filter((s) => s === 200)).toHaveLength(1);
        for (const { status } of answers) expect([200, 401, 403]).toContain(status);
        const owners = await world.db.query("SELECT id FROM staff WHERE role = 'owner' AND NOT disabled");
        expect(owners).toHaveLength(1);
        expect((await isIn(ada)) !== (await isIn(ben))).toBe(true);
      });
  });

  it('is there after everybody has changed everybody at the same moment', () =>
    office(async (world) => {
      const owners: Colleague[] = [];
      for (let i = 0; i < 4; i++) owners.push(await colleague(world, 'owner'));
      const answers = await Promise.all(
        owners.flatMap((who, i) =>
          owners.filter((_, j) => i !== j).map((other) => change(who, other.id, { disabled: true })),
        ),
      );
      expect(answers.every((a) => a.status !== 500)).toBe(true);
      const left = await world.db.query("SELECT id FROM staff WHERE role = 'owner' AND NOT disabled");
      expect(left.length).toBeGreaterThanOrEqual(1);
      // exactly as many are gone as were told so
      expect(answers.filter((a) => a.status === 200).length).toBeGreaterThanOrEqual(4 - left.length);
    }));
});

describe('the command line', () => {
  it('brings somebody back in who has lost everything, as an owner', () =>
    office(async (world) => {
      const { staff } = world.services;
      const mia = await colleague(world, 'viewer');
      await world.db.query('UPDATE staff SET disabled = TRUE WHERE id = $1', [mia.id]);
      const { oneTimePassword } = await staff.add(
        { email: mia.email.toUpperCase(), role: 'owner' },
        'command create-admin',
      );
      expect(await isIn(mia)).toBe(false);
      const phone = world.phone();
      expect((await signIn(phone, mia.email, mia.password)).status).toBe(401);
      const { body } = await signIn(phone, mia.email, oneTimePassword);
      expect(body).toMatchObject({ role: 'owner', needsOtpSetup: true, needsPasswordChange: true });
      const boss = await colleague(world, 'owner');
      expect((await boss.phone.ok('GET /admin/api/staff')).filter((m) => m.email === mia.email)).toHaveLength(1);
      expect((await log(world, boss)).find((line) => line.action === 'staff.change')).toMatchObject({
        actor: 'command create-admin',
        target: mia.id,
        detail: { role: 'owner', disabled: false, resetOtp: true, newPassword: true },
      });
    }));

  it('can also change somebody who is no owner before there is one', () =>
    office(async (world) => {
      const { email } = await colleague(world, 'editor');
      await world.services.staff.add({ email, role: 'viewer' }, 'server command');
      expect(await world.db.query('SELECT role FROM staff')).toEqual([{ role: 'viewer' }]);
    }));

  it('makes one account, also when it is started twice at the same moment', () =>
    office(async (world) => {
      const { staff } = world.services;
      const person = { email: 'first@example.com', role: 'owner' } as const;
      const results = await Promise.allSettled([staff.add(person, 'a'), staff.add(person, 'b')]);
      const passwords = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value.oneTimePassword] : []));
      expect(passwords.length).toBeGreaterThanOrEqual(1);
      expect(await world.db.query('SELECT role FROM staff')).toEqual([{ role: 'owner' }]);
      const answers = [];
      for (const password of passwords) answers.push(await signIn(world.phone(), person.email, password));
      expect(answers.filter((a) => a.status === 200)).toHaveLength(1);
    }));
});

describe('too many guesses', () => {
  const env = { RATE_LIMIT_SCALE: '1' };
  const slow = { status: 429, error: 'slowDown' };

  it('stop at five for an address from one network, and at twenty from anywhere, known or not', () =>
    office(async (world) => {
      const mia = await colleague(world, 'viewer');
      const answers: Record<string, number[]> = {};
      for (const email of [mia.email, 'nobody@example.com']) {
        const list: number[] = [];
        const phone = world.phone();
        for (let i = 0; i < 6; i++) list.push((await signIn(phone, email, 'wrong word', '123456')).status);
        for (let n = 0; n < 4; n++) {
          const next = world.phone();
          for (let i = 0; i < 5; i++) list.push((await signIn(next, email, 'wrong word', '123456')).status);
        }
        answers[email] = list;
      }
      const five = [401, 401, 401, 401, 401];
      expect(answers[mia.email]).toEqual([...five, 429, ...five, ...five, ...five, 429, 429, 429, 429, 429]);
      expect(answers['nobody@example.com']).toEqual(answers[mia.email]);

      // now even the right words do not help, from nowhere
      expect(await signIn(world.phone(), mia.email, mia.password, mia.code())).toMatchObject(slow);
      world.clock.advance(60 * MINUTE);
      expect((await signIn(world.phone(), mia.email, mia.password, mia.code())).status).toBe(200);

      // one line for each lock: five guesses, the lock of the first network, and so on
      await world.settled();
      const lines = await world.db.query<{ staff_id: string; reason: string; n: number }>(
        `SELECT staff_id, detail ->> 'reason' AS reason, count(*) AS n FROM audit
         WHERE action = 'login.failed' GROUP BY 1, 2 ORDER BY 2`,
      );
      expect(lines).toEqual([
        { staff_id: mia.id, reason: 'locked', n: expect.any(Number) },
        { staff_id: mia.id, reason: 'password', n: 20 },
      ]);
      expect(lines[0]!.n).toBeLessThanOrEqual(2);
    }, env));

  it('count for wrong codes as for wrong passwords, and a right one takes them back', () =>
    office(async (world) => {
      const mia = await colleague(world, 'viewer');
      const phone = world.phone();
      const guess = (otp: string) => signIn(phone, mia.email, mia.password, otp);
      for (let i = 0; i < 4; i++) expect((await guess('123456')).status).toBe(401);
      expect((await guess(mia.code())).status).toBe(200);
      for (let i = 0; i < 5; i++) expect((await guess('123456')).status).toBe(401);
      expect(await guess(mia.code())).toMatchObject(slow);
    }, env));

  it('cannot be hidden by sending them at the same moment', () =>
    office(async (world) => {
      const mia = await colleague(world, 'viewer');
      const phone = world.phone();
      const answers = await Promise.all(
        Array.from({ length: 12 }, () => signIn(phone, mia.email, 'wrong word', '123456')),
      );
      expect(statuses(answers)).toEqual([401, 401, 401, 401, 401, 429, 429, 429, 429, 429, 429, 429]);
    }, env));

  it('stop at six for the current password and at ten for the code of a new app', () =>
    office(async (world) => {
      const mia = await colleague(world, 'viewer');
      const password = (current: string) =>
        mia.phone.call('POST /admin/api/password', { body: { current, next: 'another good sentence' } });
      for (let i = 0; i < 6; i++) expect((await password('wrong word')).status).toBe(401);
      expect(await password(mia.password)).toMatchObject(slow);
      const { secret } = await mia.phone.ok('POST /admin/api/otp/setup');
      const link = (otp: string) => mia.phone.call('POST /admin/api/otp/confirm', { body: { otp } });
      for (let i = 0; i < 10; i++) expect(await link('123456')).toMatchObject({ status: 403, error: 'code' });
      expect(await link(codeNow(world, secret))).toMatchObject(slow);
      world.clock.advance(15 * MINUTE);
      expect((await password(mia.password)).status).toBe(200);
      expect((await link(codeNow(world, secret))).status).toBe(200);
    }, env));

  it('stop at sixty for a network, whatever address they are for', () =>
    office(async (world) => {
      const phone = world.phone();
      for (let i = 0; i < 60; i++) expect((await signIn(phone, `a${i}@example.com`, 'x')).status).toBe(401);
      expect(await signIn(phone, 'b@example.com', 'x')).toMatchObject(slow);
      expect((await signIn(world.phone(), 'b@example.com', 'x')).status).toBe(401);
    }, env));
});

describe('the audit log', () => {
  it('comes in pages of 25, newest first, and never twice', () =>
    office(async (world) => {
      const { audit, base } = world.services;
      const boss = await colleague(world, 'owner');
      for (let i = 0; i < 60; i++) await audit.write(base.db, { name: 'a test' }, 'config', undefined, { version: i });
      const seen: AuditRow[] = [];
      let cursor: string | undefined;
      const sizes: number[] = [];
      do {
        const page = await boss.phone.ok('GET /admin/api/audit', { query: cursor ? { cursor } : {} });
        sizes.push(page.rows.length);
        seen.push(...page.rows);
        // somebody goes on working while the page is read
        await audit.write(base.db, { staff: boss.id }, 'config');
        cursor = page.next;
      } while (cursor);
      // creating the account, the first log-in, the password, the app, and the sixty
      expect(sizes).toEqual([25, 25, 14]);
      expect(new Set(seen.map((line) => line.id)).size).toBe(64);
      expect(seen.map((line) => Number(line.id))).toEqual(seen.map((line) => Number(line.id)).sort((a, b) => b - a));
      expect(seen[0]).toEqual({
        id: expect.any(String),
        at: world.clock.now(),
        actor: 'a test',
        action: 'config',
        detail: { version: 59 },
      });
      expect(await boss.phone.ok('GET /admin/api/audit', { query: { cursor: '0' } })).toEqual({ rows: [] });
      for (const bad of ['x', '-1', '1e3', '9'.repeat(16), ''])
        expect(await boss.phone.send('GET', `/admin/api/audit?cursor=${bad}`), bad).toMatchObject({ status: 400 });
    }));

  it('puts addresses in while it is read, also for who has asked, and keeps ids of its own', () =>
    office(async (world) => {
      const { audit, base } = world.services;
      const [boss, mia] = [await colleague(world, 'owner'), await colleague(world, 'viewer')];
      await audit.write(base.db, { staff: boss.id }, 'grant.approve', 'somebody', { requestedBy: mia.id, stars: 5 });
      await audit.write(base.db, { staff: boss.id }, 'grant.approve', 'somebody', { requestedBy: 'nobody at all' });
      const [strange, line] = await log(world, boss);
      expect(line).toMatchObject({ actor: boss.email, detail: { requestedBy: mia.email, stars: 5 } });
      expect(strange).toMatchObject({ detail: { requestedBy: 'nobody at all' } });
      const text = JSON.stringify(await world.db.query('SELECT * FROM audit'));
      expect(text).toContain(mia.id);
      expect(text).not.toContain('@');
    }));

  it('cannot be changed, not even by the server', () =>
    office(async (world) => {
      await colleague(world, 'owner');
      for (const sql of ["UPDATE audit SET action = 'x'", 'DELETE FROM audit', 'TRUNCATE audit'])
        await expect(world.db.query(sql)).rejects.toThrow('append-only');
      await expect(
        world.db.query("INSERT INTO audit (at, action, target) VALUES (1, 'config', 'x')"),
        'a line without somebody',
      ).rejects.toThrow();
    }));

  it('never holds an address, a password, a code or a secret, and the log of the server does not either', () =>
    office(async (world) => {
      const [boss, mia] = [await colleague(world, 'owner'), await colleague(world, 'viewer')];
      const typed = 'my secret pet name';
      await signIn(world.phone(), typed.replaceAll(' ', '.') + '@example.com', typed, '918273');
      await signIn(world.phone(), mia.email, typed, '918273');
      await signIn(world.phone(), mia.email, mia.password, '918273');
      const { secret, uri } = await mia.phone.ok('POST /admin/api/otp/setup');
      const otp = codeNow(world, secret);
      const { recoveryCodes } = await mia.phone.ok('POST /admin/api/otp/confirm', { body: { otp } });
      const { oneTimePassword } = (await change(boss, mia.id, { newPassword: true })).body;
      await invite(boss, 'somebody@example.com');
      await boss.phone.ok('GET /admin/api/staff');
      await log(world, boss);
      const audit = JSON.stringify(await world.db.query('SELECT * FROM audit'));
      const server = world.log.join('\n');
      expect(audit.length).toBeGreaterThan(500);
      expect(server.length).toBeGreaterThan(500);
      const never = [
        ...[boss, mia].flatMap((p) => [p.email, p.password, p.secret, p.phone.session!.token, p.phone.session!.secret]),
        ...recoveryCodes,
        ...recoveryCodes.map((code) => code.replace('-', '')),
        ...[typed, typed.replaceAll(' ', '.'), 'somebody@example.com', secret, uri, oneTimePassword!, '918273'],
      ];
      for (const word of never) {
        expect(audit, word).not.toContain(word);
        expect(server, word).not.toContain(word);
      }
      expect(audit).not.toContain('@');
      // six digits can stand in a time by chance, so only whole words count
      expect(audit).not.toMatch(new RegExp(`\\b${otp}\\b`));
      // and nothing that opens a door can be read in the tables
      const tables = JSON.stringify([
        await world.db.query('SELECT * FROM staff'),
        await world.db.query('SELECT * FROM staff_sessions'),
      ]);
      for (const word of never) expect(tables, word).not.toContain(word);
    }));

  it('keeps its line when the change is refused at the last moment: there is none', () =>
    office(async (world) => {
      const boss = await colleague(world, 'owner');
      const before = (await log(world, boss)).length;
      await change(boss, boss.id, { role: 'viewer' });
      await invite(boss, boss.email);
      expect(await log(world, boss)).toHaveLength(before);
    }));

  it('goes on when somebody has left the team', () =>
    office(async (world) => {
      const [boss, mia] = [await colleague(world, 'owner'), await colleague(world, 'viewer')];
      const person = await invited(world, 'viewer');
      const lines = await log(world, boss);
      expect(lines.filter((line) => line.actor === mia.email)).toHaveLength(3);
      expect(lines[0]).toMatchObject({ actor: 'test', action: 'staff.create' });
      expect(JSON.stringify(lines)).not.toContain(person.email);
    }));
});
