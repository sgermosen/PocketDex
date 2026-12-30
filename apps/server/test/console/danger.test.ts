/** A pause because somebody could be in danger: it has no back door, no letter, and only our support ends it. */
import { DAY, HOUR } from '@game/core';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { mayHear } from '../../src/services/letters.ts';
import { confirmAddress } from '../friends/support.ts';
import type { Phone } from '../support/phone.ts';
import { colleague } from '../support/staff.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld({ env: { EMAIL_VERIFICATION: 'required' } });
});
afterAll(() => world?.close());
beforeEach(async () => {
  await world.settled();
  world.mails.length = 0;
});

const params = ({ id }: Phone) => ({ params: { id } });
/** The session of a colleague lasts a working day, and here weeks go by. */
const pause = async (who: Phone, why: 'danger' | 'robot' = 'danger', suspended = true) => {
  const { phone } = await colleague(world, 'support');
  const reason = 'Decided this morning';
  await phone.ok('POST /admin/api/players/:id/suspend', {
    ...params(who),
    body: suspended ? { suspended, reason, why } : { suspended, reason },
  });
  await world.settled();
};
const pauseAll = async (who: Phone) =>
  (await colleague(world, 'support')).phone.ok('POST /admin/api/players/:id/suspend-family', {
    ...params(who),
    body: { suspended: true, reason: 'Decided this morning', why: 'danger' },
  });

const confirmed = async (more = {}): Promise<Phone> => {
  const parent = await world.parent(more);
  await confirmAddress(world, parent);
  await world.settled();
  return parent;
};
/** Two grown-ups, and a child for whom the first one has said yes. */
async function home(): Promise<{ dad: Phone; mum: Phone; kid: Phone }> {
  const dad = await confirmed();
  const mum = await confirmed({ familyCode: await dad.invite() });
  return { dad, mum, kid: await world.kid(dad) };
}
/** The link in the letter that comes a day after the yes. */
async function linkOf(who: Phone): Promise<string> {
  world.clock.advance(DAY + HOUR);
  await world.services.consents.remind();
  await world.settled();
  return world.token('consent', who.email);
}
const remove = (who: Phone, kid: Phone) =>
  who.call('DELETE /v1/family/players/:id', { ...params(kid), body: { password: who.password } });
const look = (token: string) => world.phone().call('POST /v1/auth/consent', { body: { token } });
const takeBack = (token: string) => world.phone().call('POST /v1/auth/consent/take-back', { body: { token } });
const playersOf = async (who: Phone) =>
  ((await who.ok('GET /v1/account/export')) as { players: Array<{ playerId: string }> }).players.map(
    ({ playerId }) => playerId,
  );
const subjects = (who: Phone) => world.mails.filter(({ to }) => to === who.email).map(({ subject }) => subject);
const PAUSED = { status: 403, error: 'suspended' };

describe('the link in the letter about a yes', () => {
  it.each(['danger', 'robot'] as const)('opens no more than the app does during a pause: %s', async (why) => {
    const { dad, kid } = await home();
    const token = await linkOf(dad);
    await pause(dad, why);
    for (const answer of [await remove(dad, kid), await look(token), await takeBack(token)])
      expect(answer).toMatchObject(PAUSED);
    expect((await kid.call('GET /v1/player')).status).toBe(200);

    await pause(dad, why, false);
    expect((await look(token)).status).toBe(200);
    expect((await takeBack(token)).status).toBe(200);
    expect(await kid.call('GET /v1/me')).toMatchObject({ error: 'session' });
  });

  it('stays closed when the whole family is paused for a danger', async () => {
    const { dad, kid } = await home();
    const token = await linkOf(dad);
    await pauseAll(dad);
    expect(await takeBack(token)).toMatchObject(PAUSED);
    expect((await kid.call('GET /v1/me')).status).toBe(200);
  });

  it('works for a grown-up who is paused for something else and the only one', async () => {
    const mum = await confirmed();
    const kid = await world.kid(mum);
    const token = await linkOf(mum);
    await pause(mum, 'robot');
    expect((await takeBack(token)).status).toBe(200);
    expect(await kid.call('GET /v1/me')).toMatchObject({ error: 'session' });
  });

  it('is closed as well when the pause comes between the look and the button', async () => {
    const { dad, kid } = await home();
    const token = await linkOf(dad);
    const { db } = world.services.base;
    const { tx } = db;
    db.tx = async (work) => {
      db.tx = tx;
      await pause(dad);
      return tx(work);
    };
    expect(await takeBack(token)).toMatchObject(PAUSED);
    expect((await kid.call('GET /v1/player')).status).toBe(200);
  });
});

describe('when the other grown-up leaves', () => {
  it('nothing about the children is handed over, until our support ends the pause', async () => {
    const { dad, mum, kid } = await home();
    await pause(dad);
    expect(await playersOf(dad)).toEqual([dad.id]);
    await mum.ok('DELETE /v1/account', { body: { password: mum.password } });
    await world.settled();
    // she reads that the children stay behind, and what she can do about it, but nothing about a pause
    const { text } = world.mails.findLast(({ to }) => to === mum.email)!;
    expect(text).toContain('the profiles of children as well');
    expect(text).not.toMatch(/pause/i);
    world.clock.advance(14 * DAY);
    expect(await world.services.farewell.deleteDue()).toContain('1 single accounts');

    expect(await playersOf(dad)).toEqual([dad.id]);
    expect((await dad.ok('GET /v1/sessions')).map(({ playerId }) => playerId)).toEqual([dad.id]);
    expect(await remove(dad, kid)).toMatchObject(PAUSED);
    expect((await kid.call('GET /v1/player')).status).toBe(200);

    await pause(dad, 'danger', false);
    expect(new Set(await playersOf(dad))).toEqual(new Set([dad.id, kid.id]));
    expect((await remove(dad, kid)).status).toBe(200);
  });
});

describe('letters', () => {
  it('about somebody who joins or is paused do not reach whoever is paused for a danger', async () => {
    const { dad, mum, kid } = await home();
    await pause(dad);
    world.mails.length = 0;
    await confirmed({ familyCode: await mum.invite(), nickname: 'Quiet Teapot' });
    expect(subjects(mum)).toEqual(['One more grown-up in your Mirabrilla family']);
    await pause(kid, 'robot');
    await pause(kid, 'robot', false);
    expect(subjects(mum)).toHaveLength(3);
    expect(subjects(dad)).toEqual([]);
    // and afterwards everything is as before
    await pause(dad, 'danger', false);
    await pause(kid, 'robot');
    expect(subjects(dad)).toEqual(['We have paused the account of Brave Marmot']);
  });

  it('are chosen with a condition that is true for everybody else, also without any pause', async () => {
    const rows = await world.db.query<{ why: string | null; hears: boolean }>(
      `SELECT p.paused_why AS why, ${mayHear('p')} AS hears
       FROM (VALUES (NULL), ('robot'), ('takenOver'), ('danger')) p (paused_why)`,
    );
    expect(rows.map(({ hears }) => hears)).toEqual([true, true, true, false]);
  });
});

describe('a phone on which a child plays, too', () => {
  /** The same phone, now as this child. */
  async function alsoAs(phone: Phone, kid: Phone, by: Phone): Promise<Phone> {
    const { code } = await by.ok('POST /v1/family/players/:id/pair-code', params(kid));
    const same = Object.assign(world.phone(), { deviceId: phone.deviceId });
    same.session = await same.ok('POST /v1/auth/pair', { body: { code, deviceId: phone.deviceId } });
    return same;
  }

  it('is no way around the pause of the grown-up, and the phones of the others stay as they are', async () => {
    const { dad, mum, kid } = await home();
    const his = await alsoAs(dad, kid, dad);
    const hers = await alsoAs(mum, kid, mum);
    // nothing else changes for the children: a pause for another reason leaves them their game
    await pause(dad, 'robot');
    expect((await his.call('GET /v1/player')).status).toBe(200);
    await pause(dad);
    expect(await his.call('GET /v1/me')).toMatchObject({ status: 401, error: 'session' });
    for (const phone of [dad, mum, hers, kid]) expect((await phone.call('GET /v1/me')).status).toBe(200);
  });

  it('never says when the others of the family were here last', async () => {
    const { dad, mum, kid } = await home();
    expect((await mum.ok('GET /v1/me')).family.members.every(({ lastDay }) => lastDay)).toBe(true);
    const { members } = (await kid.ok('GET /v1/me')).family;
    expect(members.map(({ playerId }) => playerId).sort()).toEqual([dad.id, mum.id, kid.id].sort());
    expect(members.filter(({ lastDay }) => lastDay)).toEqual([]);
  });
});
