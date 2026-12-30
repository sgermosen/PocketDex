/** The team behind the console: inviting, changing, helping somebody back in, and an owner who always stays. */
import { DAY, MINUTE } from '@game/core';
import { describe, expect, it, vi } from 'vitest';
import type { Colleague } from '../support/staff.ts';
import { codeNow, colleague, use } from '../support/staff.ts';
import type { Change } from './support.ts';
import { change, invite, isIn, log, office, signIn, statuses } from './support.ts';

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
      expect(oneTimePassword).toHaveLength(23);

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
      // the line about a wrong one is written behind the answer
      await world.settled();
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
      expect(password).toHaveLength(23);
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
      const { passwords } = world.services.staff;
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
