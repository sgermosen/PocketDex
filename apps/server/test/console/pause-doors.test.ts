/** Two pauses that meet, and somebody who has opened doors for later: neither may give anybody more of a family. */
import type { PauseReason } from '@game/core';
import { PAUSE_REASONS } from '@game/core';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { confirmAddress } from '../friends/support.ts';
import type { Phone } from '../support/phone.ts';
import type { Colleague } from '../support/staff.ts';
import { colleague } from '../support/staff.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

let world: World;
let mia: Colleague;
beforeAll(async () => {
  world = await startWorld();
  mia = await colleague(world, 'support');
});
afterAll(() => world?.close());
beforeEach(async () => {
  await world.settled();
  world.mails.length = 0;
});

const decide = async (
  who: Phone,
  body: { suspended: true; why: PauseReason } | { suspended: false },
  whole = false,
) => {
  const route = whole ? 'POST /admin/api/players/:id/suspend-family' : 'POST /admin/api/players/:id/suspend';
  const reply = await mia.phone.ok(route, { params: { id: who.id }, body: { ...body, reason: 'Zebra crossing' } });
  await world.settled();
  return reply;
};
const pause = (who: Phone, why: PauseReason, whole = false) => decide(who, { suspended: true, why }, whole);
const goOn = (who: Phone, whole = false) => decide(who, { suspended: false }, whole);
const isPaused = async ({ id }: Phone): Promise<boolean> =>
  (await mia.phone.ok('GET /admin/api/players/:id', { params: { id } })).suspended;

const grownUp = async (familyCode?: string): Promise<Phone> => {
  const parent = await world.parent(familyCode ? { familyCode } : {});
  await confirmAddress(world, parent);
  return parent;
};
async function household(): Promise<{ parent: Phone; partner: Phone; kid: Phone }> {
  const parent = await grownUp();
  return { parent, partner: await grownUp(await parent.invite()), kid: await world.kid(parent) };
}
/** The way back in after `takenOver`: whoever reads the mailbox chooses a new password. */
async function comeBack(who: Phone): Promise<Phone> {
  await world.phone().ok('POST /v1/auth/forgot', { body: { email: who.email } });
  await world.settled();
  const phone = Object.assign(world.phone(), { email: who.email, password: 'a new pair of boots' });
  const { email, password, deviceId } = phone;
  await phone.ok('POST /v1/auth/reset', { body: { token: world.token('reset', email), password } });
  phone.session = await phone.ok('POST /v1/auth/login', {
    body: { email, password, deviceId, work: await phone.work() },
  });
  return phone;
}
/** Of whom the export says something. */
async function inExportOf(who: Phone): Promise<string[]> {
  const file = (await who.ok('GET /v1/account/export')) as unknown as Record<
    'players' | 'devices',
    Array<{ playerId: string }>
  >;
  return [...new Set([...file.players, ...file.devices].map(({ playerId }) => playerId))];
}
const remove = (who: Phone, { id }: Phone) =>
  who.call('DELETE /v1/family/players/:id', { params: { id }, body: { password: who.password } });

describe('two pauses that meet', () => {
  it.each(PAUSE_REASONS.filter((why) => why !== 'danger'))(
    'give a grown-up who was paused for "%s" nothing more when the whole family is in danger',
    async (why) => {
      const { parent, partner, kid } = await household();
      await pause(parent, why);
      const alone = why === 'takenOver' ? await comeBack(parent) : parent;
      expect(await inExportOf(alone)).toEqual([parent.id]);
      expect(await pause(kid, 'danger', true)).toEqual({ ok: true, letters: 0 });
      for (const phone of [alone, partner]) {
        expect(await inExportOf(phone)).toEqual([phone.id]);
        expect(await remove(phone, kid)).toMatchObject({ status: 403, error: 'suspended' });
      }
    },
  );

  it('leave the pause of one alone when it became worse for this one only, and the others go on', async () => {
    const { parent, partner, kid } = await household();
    await pause(kid, 'contact', true);
    expect(await pause(parent, 'danger')).toEqual({ ok: true, letters: 0 });
    await goOn(kid, true);
    expect(await Promise.all([parent, partner, kid].map(isPaused))).toEqual([true, false, false]);
    await goOn(parent);
    expect(await isPaused(parent)).toBe(false);
  });
});

describe('a stranger who was in an account', () => {
  /** Knows the password of `parent`, and prepares two ways to come back. */
  async function breakIn({ parent, kid }: { parent: Phone; kid: Phone }) {
    const inside = world.phone();
    const { email, password } = parent;
    const body = { email, password, deviceId: inside.deviceId, work: await inside.work() };
    inside.session = await inside.ok('POST /v1/auth/login', { body });
    inside.password = password;
    const { code } = await inside.ok('POST /v1/family/players/:id/pair-code', { params: { id: kid.id } });
    const asKid = world.phone();
    asKid.session = await asKid.ok('POST /v1/auth/pair', { body: { code, deviceId: asKid.deviceId } });
    return { inside, asKid, asGrownUp: await grownUp(await inside.invite()) };
  }
  const isOut = async (phone: Phone) => expect(await phone.call('GET /v1/me')).toMatchObject({ error: 'session' });

  it('does not stay as the child, on a phone that was connected with a code of this account', async () => {
    const family = await household();
    const { inside, asKid } = await breakIn(family);
    world.mails.length = 0;
    await pause(family.parent, 'takenOver');
    for (const phone of [inside, asKid, family.kid]) await isOut(phone);
    // the other grown-up plays on and connects the phone of the child again
    const { params } = { params: { id: family.kid.id } };
    const { code } = await family.partner.ok('POST /v1/family/players/:id/pair-code', { params });
    const phone = world.phone();
    phone.session = await phone.ok('POST /v1/auth/pair', { body: { code, deviceId: phone.deviceId } });
    expect((await phone.call('GET /v1/player')).status).toBe(200);
    // and both read what to look for
    for (const { email } of [family.parent, family.partner]) {
      const { text } = world.mails.find((mail) => mail.to === email)!;
      expect(text).toContain('new code');
      expect(text).toContain('do not know');
    }
  });

  it('gets nothing of the children as a second grown-up while the whole family is paused for it', async () => {
    const parent = await grownUp();
    const kid = await world.kid(parent);
    const { asGrownUp } = await breakIn({ parent, kid });
    await pause(parent, 'takenOver', true);
    // each of the two has an own mailbox, and nobody but a person can say who belongs here
    for (const who of [asGrownUp, parent]) {
      const back = await comeBack(who);
      expect(await inExportOf(back)).toEqual([who.id]);
      expect(await remove(back, kid)).toMatchObject({ status: 403, error: 'suspended' });
    }
  });

  it('stays out when he was paused alone first, and then the whole family', async () => {
    const parent = await grownUp();
    const kid = await world.kid(parent);
    const { asGrownUp } = await breakIn({ parent, kid });
    await pause(asGrownUp, 'takenOver');
    await pause(parent, 'takenOver', true);
    await goOn(parent, true);
    expect(await Promise.all([asGrownUp, parent, kid].map(isPaused))).toEqual([true, false, false]);
  });

  it('takes nothing away from a parent who is the only one', async () => {
    const parent = await grownUp();
    const kid = await world.kid(parent);
    await pause(parent, 'takenOver', true);
    const back = await comeBack(parent);
    expect(new Set(await inExportOf(back))).toEqual(new Set([parent.id, kid.id]));
    expect((await remove(back, kid)).status).toBe(200);
  });
});
