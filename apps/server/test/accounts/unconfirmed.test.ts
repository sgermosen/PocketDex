/** "If you do nothing, we delete this email address after 14 days and do not write again": the first letter to a parent. */
import { DAY, HOUR } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Db } from '../../src/db/index.ts';
import { testDb } from '../support/db.ts';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

const OPERATOR = {
  OPERATOR_NAME: 'Ada Otter',
  OPERATOR_ADDRESS: 'Calle 5 #12, 68000 Oaxaca',
  OPERATOR_PHONE: '+1 555 0100',
  PRIVACY_EMAIL: 'privacy@mirabrilla.test',
};

let world: World;
let db: Db;
/** Happens once, right after the job has looked for accounts and before it erases the first one. */
let meanwhile: (() => Promise<unknown>) | null = null;

beforeAll(async () => {
  db = await testDb();
  world = await startWorld({
    env: { EMAIL_VERIFICATION: 'required', ...OPERATOR },
    db: {
      ...db,
      async query<T>(sql: string, params?: readonly unknown[]) {
        const rows = await db.query<T>(sql, params);
        const now = meanwhile;
        if (now && sql.includes('LIMIT 200')) {
          meanwhile = null;
          await now();
        }
        return rows;
      },
    },
  });
});
afterAll(() => world?.close());

const job = () => world.services.farewell.forgetUnconfirmed();
const account = async (who: Phone) =>
  (
    await db.query<{ verified_at: number | null; verify_sent_at: number | null }>(
      'SELECT verified_at, verify_sent_at FROM accounts WHERE player_id = $1',
      [who.id],
    )
  )[0];
const letters = (who: Phone) => world.mails.filter((mail) => mail.to === who.email);
/** Without the breaks of the lines. */
const newest = (who: Phone) => letters(who).at(-1)!.text.replace(/\s+/g, ' ');

async function confirm(who: Phone): Promise<void> {
  await world.settled();
  await who.ok('POST /v1/auth/verify-email', { body: { token: world.token('verify', who.email) } });
}
/** A link for a new password also proves that somebody reads the mails to this address. */
async function passwordLink(who: Phone): Promise<() => ReturnType<Phone['call']>> {
  await who.ok('POST /v1/auth/forgot', { body: { email: who.email } });
  await world.settled();
  const token = world.token('reset', who.email);
  return () => who.call('POST /v1/auth/reset', { body: { token, password: 'a new pair of boots' } });
}

describe('the first letter', () => {
  it.each([
    ['en', 'If you do nothing, we delete this email address after 14 days and do not write again.'],
    ['es', 'Si no haces nada, borramos esta dirección de correo a los 14 días y no volvemos a escribirte.'],
  ])('says who we are and what happens without an answer: %s', async (locale, promise) => {
    const parent = await world.parent({ locale });
    await world.settled();
    expect(newest(parent)).toContain(promise);
    expect(newest(parent)).toContain('Ada Otter, Calle 5 #12, 68000 Oaxaca, +1 555 0100, privacy@mirabrilla.test');
    expect(letters(parent)[0]!.html).toContain('Ada Otter, Calle 5 #12, 68000 Oaxaca');
  });
});

describe('an address that nobody confirms', () => {
  it('is gone after 14 days and not an hour before, without another letter, and is free again', async () => {
    const parent = await world.parent();
    await world.settled();
    const before = world.mails.length;
    world.clock.advance(14 * DAY - HOUR);
    await job();
    expect(await account(parent)).toBeDefined();
    world.clock.advance(HOUR);
    const result = await job();
    expect(await account(parent)).toBeUndefined();
    for (const table of ['email_tokens', 'sessions', 'ledger'])
      expect(await db.query(`SELECT 1 FROM ${table} WHERE player_id = $1`, [parent.id]), table).toEqual([]);
    await world.settled();
    expect(world.mails).toHaveLength(before);
    expect(`${result}\n${world.log.join('\n')}`).not.toContain(parent.email);
    expect(await parent.call('GET /v1/player')).toMatchObject({ status: 401, error: 'session' });
    expect((await world.parent({ email: parent.email })).role).toBe('adult');
  });

  it('gets 14 new days with a new letter', async () => {
    const parent = await world.parent();
    world.clock.advance(13 * DAY);
    await parent.ok('POST /v1/account/verification');
    await world.settled();
    expect(letters(parent)).toHaveLength(2);
    expect(newest(parent)).toContain('after 14 days');
    world.clock.advance(14 * DAY - HOUR);
    await job();
    expect(await account(parent)).toBeDefined();
    world.clock.advance(HOUR);
    await job();
    expect(await account(parent)).toBeUndefined();
  });

  it('counts from the day of the account when the version before has written the letter', async () => {
    const parent = await world.parent();
    await db.query('UPDATE accounts SET verify_sent_at = NULL WHERE player_id = $1', [parent.id]);
    world.clock.advance(14 * DAY - HOUR);
    await job();
    expect(await account(parent)).toBeDefined();
    world.clock.advance(HOUR);
    await job();
    expect(await account(parent)).toBeUndefined();
  });

  it('goes alone when another grown-up is there', async () => {
    const parent = await world.parent();
    await confirm(parent);
    const kid = await world.kid(parent);
    const partner = await world.parent({ familyCode: (await parent.ok('POST /v1/family/invite')).code });
    world.clock.advance(14 * DAY);
    await job();
    expect(await account(partner)).toBeUndefined();
    expect((await parent.ok('GET /v1/me')).family.members.map((m) => m.playerId)).toEqual([parent.id, kid.id]);
  });

  it('is erased once, also when two servers look for it at the same moment', async () => {
    const parents = await Promise.all(Array.from({ length: 6 }, () => world.parent()));
    world.clock.advance(14 * DAY);
    const results = await Promise.all([job(), job(), job()]);
    const families = results.map((text) => Number(/^(\d+) families and 0 single/.exec(text)![1]));
    expect(families.reduce((a, b) => a + b)).toBe(parents.length);
    for (const parent of parents) expect(await account(parent)).toBeUndefined();
  });
});

describe('a confirmed address', () => {
  it('stays, even when it is confirmed on the last day, and also after a year', async () => {
    const parent = await world.parent();
    world.clock.advance(13 * DAY);
    await parent.ok('POST /v1/account/verification');
    await confirm(parent);
    expect(await account(parent)).toEqual({ verified_at: world.clock.now(), verify_sent_at: null });
    for (const days of [1, 13, 365]) {
      world.clock.advance(days * DAY);
      await job();
      expect(await account(parent)).toBeDefined();
    }
  });

  it('is also one whose owner has chosen a new password with a link from the mail', async () => {
    const parent = await world.parent();
    const choose = await passwordLink(parent);
    expect(await choose()).toMatchObject({ status: 200 });
    expect(await account(parent)).toEqual({ verified_at: world.clock.now(), verify_sent_at: null });
    world.clock.advance(15 * DAY);
    await job();
    expect(await account(parent)).toBeDefined();
  });

  it('gets no letter and no days when somebody asks for the link again', async () => {
    const parent = await world.parent();
    await confirm(parent);
    const before = world.mails.length;
    await parent.ok('POST /v1/account/verification');
    await world.settled();
    expect(world.mails).toHaveLength(before);
    expect(await account(parent)).toMatchObject({ verify_sent_at: null });
  });
});

describe('in the very second in which the 14 days are over', () => {
  it('a link that is opened after the job has looked still saves the family', async () => {
    const [saved, forgotten] = [await world.parent(), await world.parent()];
    world.clock.advance(14 * DAY - HOUR / 2);
    const choose = await passwordLink(saved);
    world.clock.advance(HOUR / 2);
    meanwhile = async () => expect(await choose()).toMatchObject({ status: 200 });
    expect(await job()).toMatch(/^1 families and 0 single accounts forgotten/);
    expect(meanwhile).toBeNull();
    expect(await account(saved)).toMatchObject({ verified_at: world.clock.now() });
    expect(await account(forgotten)).toBeUndefined();
  });

  it('the job waits for a confirmation that is just being written', async () => {
    const parent = await world.parent();
    world.clock.advance(14 * DAY);
    let written = (): void => {};
    let finish = (): void => {};
    const isWritten = new Promise<void>((resolve) => {
      written = resolve;
    });
    const mayFinish = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const confirming = db.tx(async (t) => {
      await t.query('UPDATE accounts SET verified_at = $2, verify_sent_at = NULL WHERE player_id = $1', [
        parent.id,
        world.clock.now(),
      ]);
      written();
      await mayFinish;
    });
    await isWritten;
    const running = job();
    // on a real server the job stands in front of the row by now; the embedded database has not let it begin
    await new Promise((resolve) => setTimeout(resolve, 300));
    finish();
    await confirming;
    await running;
    expect(await account(parent)).toMatchObject({ verified_at: world.clock.now() });
  });

  it('nobody is told "confirmed" and is gone, whoever comes first', async () => {
    const parents = await Promise.all(Array.from({ length: 8 }, () => world.parent()));
    world.clock.advance(14 * DAY - HOUR / 2);
    const links = [];
    for (const parent of parents) links.push(await passwordLink(parent));
    world.clock.advance(HOUR / 2);
    const [, , ...answers] = await Promise.all([job(), job(), ...links.map((choose) => choose())]);
    for (const [i, parent] of parents.entries()) {
      const answer = answers[i] as Awaited<ReturnType<Phone['call']>>;
      if (answer.status === 200) expect(await account(parent)).toMatchObject({ verified_at: world.clock.now() });
      else {
        expect(answer).toMatchObject({ status: 400, error: 'token' });
        expect(await account(parent)).toBeUndefined();
      }
    }
  });

  it('a new letter either gives 14 new days or is not sent', async () => {
    const parents = await Promise.all(Array.from({ length: 8 }, () => world.parent()));
    await world.settled();
    world.clock.advance(14 * DAY);
    const [, ...answers] = await Promise.all([job(), ...parents.map((p) => p.call('POST /v1/account/verification'))]);
    await world.settled();
    for (const [i, parent] of parents.entries()) {
      expect([200, 401, 404]).toContain((answers[i] as Awaited<ReturnType<Phone['call']>>).status);
      const left = await account(parent);
      expect(letters(parent)).toHaveLength(left ? 2 : 1);
      if (left) expect(left.verify_sent_at).toBe(world.clock.now());
    }
  });
});

describe('somebody who has not confirmed and asks for the deletion', () => {
  const leave = (who: Phone) => who.ok('DELETE /v1/account', { body: { password: who.password } });

  it('is deleted on the day that the letter names, and hears about it', async () => {
    const parent = await world.parent();
    world.clock.advance(10 * DAY);
    await leave(parent);
    world.clock.advance(14 * DAY - HOUR);
    await job();
    await world.services.farewell.deleteDue();
    expect(await account(parent)).toBeDefined();
    world.clock.advance(HOUR);
    await job();
    expect(await account(parent)).toBeDefined();
    await world.services.farewell.deleteDue();
    expect(await account(parent)).toBeUndefined();
    await world.settled();
    expect(letters(parent).map((mail) => mail.subject)).toEqual([
      expect.stringContaining('yes or no'),
      expect.stringContaining('will be deleted on'),
      'Everything is deleted',
    ]);
  });

  it('and then keeps the account gets a link that works and 14 new days', async () => {
    const parent = await world.parent();
    await world.settled();
    world.clock.advance(10 * DAY);
    await leave(parent);
    world.clock.advance(10 * DAY);
    await parent.ok('POST /v1/account/keep');
    await job();
    expect(await account(parent)).toMatchObject({ verify_sent_at: world.clock.now() });
    // pressed twice: only the first one has changed something
    await parent.ok('POST /v1/account/keep');
    await world.settled();
    expect(letters(parent)).toHaveLength(3);
    expect(newest(parent)).toContain('after 14 days');
    await confirm(parent);
    world.clock.advance(20 * DAY);
    await job();
    expect(await account(parent)).toBeDefined();
  });
});

describe('a parent who leaves', () => {
  it('is told that the others keep everything only when one of them will still be there', async () => {
    const parent = await world.parent();
    await confirm(parent);
    const partner = await world.parent({ familyCode: (await parent.ok('POST /v1/family/invite')).code });
    const ask = async (): Promise<string> => {
      await parent.ok('DELETE /v1/account', { body: { password: parent.password } });
      await world.settled();
      await parent.ok('POST /v1/account/keep');
      return letters(parent).at(-1)!.subject;
    };
    expect(await ask()).toMatch(/^Your family account will be deleted/);
    await confirm(partner);
    expect(await ask()).toMatch(/^Your access will be deleted/);
  });
});

describe('where nobody has to confirm', () => {
  it('nothing is promised and nothing is deleted', async () => {
    const free = await startWorld();
    try {
      const parent = await free.parent();
      await free.settled();
      expect(free.mails[0]!.text).not.toMatch(/14\s+days/);
      free.clock.advance(400 * DAY);
      expect(await free.services.farewell.forgetUnconfirmed()).toBe('nobody has to confirm an address here');
      expect(await free.db.query('SELECT 1 FROM accounts WHERE player_id = $1', [parent.id])).toHaveLength(1);
    } finally {
      await free.close();
    }
  });
});
