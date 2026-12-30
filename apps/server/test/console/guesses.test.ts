/** The real limits of the console: how often somebody may be wrong. */
import { MINUTE } from '@game/core';
import { describe, expect, it } from 'vitest';
import { codeNow, colleague } from '../support/staff.ts';
import { office, signIn, statuses } from './support.ts';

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

  it('stop at ten for the code of a new app, and at six for the current password, whatever it is asked for', () =>
    office(async (world) => {
      const mia = await colleague(world, 'viewer');
      const next = 'another good sentence';
      const { secret } = await mia.phone.ok('POST /admin/api/otp/setup');
      const link = (otp: string, password: string) =>
        mia.phone.call('POST /admin/api/otp/confirm', { body: { otp, password } });
      const save = (current: string) => mia.phone.call('POST /admin/api/password', { body: { current, next } });
      for (let i = 0; i < 10; i++)
        expect(await link('123456', mia.password)).toMatchObject({ status: 403, error: 'code' });
      expect(await link(codeNow(world, secret), mia.password)).toMatchObject(slow);
      for (let i = 0; i < 3; i++)
        for (const guess of [save('wrong word'), link('123456', 'wrong word')])
          expect(await guess).toMatchObject({ status: 401, error: 'credentials' });
      expect(await save(mia.password)).toMatchObject(slow);
      expect(await link(codeNow(world, secret), mia.password)).toMatchObject(slow);
      world.clock.advance(15 * MINUTE);
      expect((await link(codeNow(world, secret), mia.password)).status).toBe(200);
      expect((await save(mia.password)).status).toBe(200);
    }, env));

  it('stop at sixty for a network, whatever address they are for', () =>
    office(async (world) => {
      const phone = world.phone();
      for (let i = 0; i < 60; i++) expect((await signIn(phone, `a${i}@example.com`, 'x')).status).toBe(401);
      expect(await signIn(phone, 'b@example.com', 'x')).toMatchObject(slow);
      expect((await signIn(world.phone(), 'b@example.com', 'x')).status).toBe(401);
    }, env));
});
