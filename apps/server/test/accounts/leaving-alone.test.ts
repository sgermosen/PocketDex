/**
 * What a grown-up who leaves would leave behind: the game of a child on their own phone, and children about whom nobody can
 * decide. And what somebody sees who has not even confirmed the address yet.
 */
import { DAY } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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

/** A grown-up who has confirmed the address. */
async function reader(more: Parameters<World['parent']>[0] = {}): Promise<Phone> {
  const parent = await world.parent(more);
  await confirmAddress(world, parent);
  return parent;
}
const partnerOf = async (parent: Phone) => reader({ familyCode: await parent.invite() });
/** The session of a colleague lasts a working day, and here weeks go by. */
const support = async () => (await colleague(world, 'support')).phone;
async function pause(who: Phone, why: 'danger' | 'robot', suspended = true): Promise<void> {
  const reason = 'Decided this morning';
  await (await support()).ok('POST /admin/api/players/:id/suspend', {
    params: { id: who.id },
    body: suspended ? { suspended, reason, why } : { suspended, reason },
  });
}
const askToLeave = (who: Phone) => who.ok('DELETE /v1/account', { body: { password: who.password } });
const status = async (phone: Phone) => (await phone.call('GET /v1/me')).status;

describe('the phone of a grown-up who leaves', () => {
  it('does not keep the game of a child, and the own phone of the child goes on', async () => {
    const parent = await reader();
    const partner = await partnerOf(parent);
    const kid = await world.kid(parent);
    const { code } = await partner.ok('POST /v1/family/players/:id/pair-code', { params: { id: kid.id } });
    const same = Object.assign(world.phone(), { deviceId: partner.deviceId });
    same.session = await same.ok('POST /v1/auth/pair', { body: { code, deviceId: partner.deviceId } });
    await askToLeave(partner);
    // until the day has come nothing changes, and there are 14 days to think again
    expect(await status(same)).toBe(200);
    world.clock.advance(14 * DAY);
    await world.services.farewell.deleteDue();
    expect(await same.call('GET /v1/me')).toMatchObject({ status: 401, error: 'session' });
    expect(await Promise.all([kid, parent].map(status))).toEqual([200, 200]);
  });
});

describe('children about whom nobody could decide', () => {
  const signalsOf = (who: Phone) =>
    world.db.query<{ rule: string; detail: string }>(
      "SELECT rule, detail FROM signals WHERE player_id = $1 AND rule = 'leaving'",
      [who.id],
    );
  const inTheQueue = async (who: Phone) =>
    (await (await support()).ok('GET /admin/api/risk'))
      .find(({ playerId }) => playerId === who.id)
      ?.signals.map((s) => s.rule);

  it.each(['danger', 'robot'] as const)(
    'are looked at by our support before the last one who can has left, when the other is paused: %s',
    async (why) => {
      const parent = await reader();
      const partner = await partnerOf(parent);
      await world.kid(parent);
      await pause(parent, why);
      await askToLeave(partner);
      expect(await inTheQueue(partner)).toEqual(['leaving']);
      // whoever reads the own export learns nothing about the pause of the other one
      const file = JSON.stringify(await partner.ok('GET /v1/account/export'));
      expect(file).toContain('no other grown-up can decide about the children at the moment');
      expect((await signalsOf(partner)).map(({ detail }) => detail).join()).not.toMatch(/paus|danger|robot/i);

      await partner.ok('POST /v1/account/keep');
      expect(await signalsOf(partner)).toEqual([]);
      expect(await inTheQueue(partner)).toBeUndefined();
    },
  );

  it('and when somebody who is paused takes the whole family along, also with the link of a letter', async () => {
    for (const isInTheApp of [true, false]) {
      const parent = await reader();
      await world.kid(parent);
      await pause(parent, 'robot');
      if (isInTheApp) await askToLeave(parent);
      else {
        await world.phone().ok('POST /v1/auth/leave-link', { body: { email: parent.email } });
        await world.settled();
        await world.phone().ok('POST /v1/auth/leave', { body: { token: world.token('leave', parent.email) } });
      }
      expect(await inTheQueue(parent)).toEqual(['leaving']);
      expect((await signalsOf(parent))[0]!.detail).toContain('the whole family would go');
    }
  });

  it('but nobody is told where everything goes its way', async () => {
    // the other one stays and can do everything
    const parent = await reader();
    const partner = await partnerOf(parent);
    await world.kid(parent);
    await askToLeave(partner);
    // nobody but grown-ups
    const [one, other] = [await reader(), await reader()];
    const paused = await partnerOf(one);
    await pause(paused, 'robot');
    await askToLeave(one);
    // a family that simply goes
    await world.kid(other);
    await askToLeave(other);
    for (const who of [partner, one, other]) expect(await signalsOf(who)).toEqual([]);
  });

  it('nor twice for the same wish', async () => {
    const parent = await reader();
    await pause(parent, 'robot');
    await askToLeave(parent);
    world.clock.advance(3 * DAY);
    await askToLeave(parent);
    expect(await signalsOf(parent)).toHaveLength(1);
  });
});

describe('the export', () => {
  type File = { onlyYou?: string; family: { members: unknown[] }; players: Array<{ playerId: string }> };
  const fileOf = async (who: Phone) => (await who.ok('GET /v1/account/export')) as unknown as File;

  it('has nothing about the others for somebody who was invited and has not confirmed the address', async () => {
    const parent = await reader();
    const kid = await world.kid(parent, { nickname: 'Merry Kite' });
    const guest = await world.parent({ familyCode: await parent.invite() });
    // the names of the family stand in the app, too. Nothing else about anybody
    const { family, ...file } = await fileOf(guest);
    expect(family.members).toHaveLength(3);
    expect(file.players.map(({ playerId }) => playerId)).toEqual([guest.id]);
    expect(file.onlyYou).toContain('Confirm your email address');
    for (const secret of [kid.id, 'Merry Kite', parent.id]) expect(JSON.stringify(file)).not.toContain(secret);
    expect(JSON.stringify(family)).not.toContain('@');

    await confirmAddress(world, guest);
    const whole = await fileOf(guest);
    expect(whole.players.map(({ playerId }) => playerId).sort()).toEqual([guest.id, kid.id].sort());
    expect(whole.onlyYou).toBeUndefined();
  });
});

describe('a year without playing', () => {
  it('sends no letter to somebody who is paused for a danger, but one to the other grown-up', async () => {
    const parent = await reader();
    const partner = await partnerOf(parent);
    await pause(parent, 'danger');
    await world.settled();
    world.mails.length = 0;
    world.clock.advance(340 * DAY);
    await world.services.farewell.deleteInactive();
    await world.settled();
    const to = world.mails.map((mail) => mail.to);
    expect(to).toContain(partner.email);
    expect(to).not.toContain(parent.email);
  });
});
