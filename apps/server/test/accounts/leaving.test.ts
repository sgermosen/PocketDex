import { DAY } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CONSENT_VERSIONS } from '../../src/services/consent-versions.ts';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

const exists = async (table: string, column: string, id: string): Promise<boolean> =>
  (await world.db.query(`SELECT 1 FROM ${table} WHERE ${column} = $1 LIMIT 1`, [id])).length > 0;

describe('export', () => {
  it('contains everything about the grown-up and the children, and no secret', async () => {
    const parent = await world.parent();
    await world.settled();
    await parent.ok('POST /v1/auth/verify-email', { body: { token: world.token('verify', parent.email) } });
    const kid = await world.kid(parent);
    const partner = await world.parent({ familyCode: (await parent.ok('POST /v1/family/invite')).code });
    world.clock.advance(5 * 60_000);
    await kid.play({ type: 'outing.start', together: true }, { type: 'tick', activeMs: 60_000 });
    world.services.exporter.exporters.set('pen friends', async (_, id) => [`friend of ${id}`]);
    const answer = await parent.call('GET /v1/account/export');
    world.services.exporter.exporters.clear();
    expect(answer.headers['content-disposition']).toContain('attachment');
    const data = answer.body as {
      account: Record<string, unknown>;
      players: Array<Record<string, unknown>>;
      devices: unknown[];
    };
    const time = expect.stringMatching(/^\d{4}-\d\d-\d\dT/);
    expect(data.account).toMatchObject({
      email: parent.email,
      emailVerifiedAt: time,
      termsAcceptedAt: time,
      createdAt: time,
      deleteAfter: null,
    });
    expect(data.players.map((p) => p.playerId).sort()).toEqual([parent.id, kid.id].sort());
    expect(data.devices).toHaveLength(3);
    const child = data.players.find((p) => p.playerId === kid.id)!;
    expect(child).toMatchObject({
      role: 'kid',
      clock: { minutesFromUtc: 0, lastMoveAt: time },
      consents: [{ version: CONSENT_VERSIONS[0], givenBy: parent.id, at: time }],
      phones: [{ number: kid.deviceId, platform: 'web', failedProofs: 0 }],
      days: [{ active_ms: 60_000 }],
      'pen friends': [`friend of ${kid.id}`],
    });
    expect((child.ledger as unknown[]).length).toBeGreaterThan(0);
    const text = JSON.stringify(data);
    for (const secret of [parent.session!.token, parent.session!.secret, kid.session!.token, partner.email])
      expect(text).not.toContain(secret);
  });
});

describe('deleting an account', () => {
  it('needs the password, waits two weeks and can be taken back', async () => {
    const parent = await world.parent();
    await world.settled();
    expect(await parent.call('DELETE /v1/account', { body: { password: 'wrong password' } })).toMatchObject({
      status: 401,
      error: 'credentials',
    });
    const { deleteAfter } = await parent.ok('DELETE /v1/account', { body: { password: parent.password } });
    expect(deleteAfter).toBe(world.clock.now() + 14 * DAY);
    expect((await parent.ok('GET /v1/me')).deleteAfter).toBe(deleteAfter);
    await world.settled();
    expect(world.mails.at(-1)).toMatchObject({ to: parent.email });

    world.clock.advance(DAY);
    // asking twice does not start the two weeks again
    expect(await parent.ok('DELETE /v1/account', { body: { password: parent.password } })).toEqual({ deleteAfter });
    await parent.ok('POST /v1/account/keep');
    expect((await parent.ok('GET /v1/me')).deleteAfter).toBeUndefined();
    world.clock.advance(20 * DAY);
    await world.services.farewell.deleteDue();
    expect((await parent.call('GET /v1/me')).status).toBe(200);
  });

  it('of the last grown-up erases the family without a trace, except for the numbers of its bills', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    world.clock.advance(5 * 60_000);
    await kid.play({ type: 'tick', activeMs: 60_000 });
    await parent.ok('PUT /v1/family/players/:id/safety', { params: { id: parent.id }, body: { purchases: 'on' } });
    const offer = world.services.live.content.offers.find(
      (o) => o.price.currency === 'real' && !o.minLevel && !o.eventId && !o.shortcut,
    )!;
    const order = await parent.ok('POST /v1/shop/orders', {
      body: { offerId: offer.id, forPlayerId: kid.id, provider: 'google' },
    });
    await parent.ok('POST /v1/shop/orders/:id/confirm', {
      params: { id: order.orderId },
      body: { receipt: world.store.pay(order) },
    });
    const familyId = (await parent.ok('GET /v1/me')).family.id;

    await parent.ok('DELETE /v1/account', { body: { password: parent.password } });
    world.clock.advance(14 * DAY - 1);
    await world.services.farewell.deleteDue();
    expect(await exists('families', 'id', familyId)).toBe(true);
    world.clock.advance(1);
    await world.services.farewell.deleteDue();
    expect(await exists('families', 'id', familyId)).toBe(false);
    for (const table of ['accounts', 'ledger', 'player_days', 'sessions', 'command_ids', 'signals', 'consents']) {
      for (const id of [parent.id, kid.id]) expect(await exists(table, 'player_id', id)).toBe(false);
    }
    expect(await kid.call('GET /v1/me')).toMatchObject({ status: 401, error: 'session' });
    const [bill] = await world.db.query(
      'SELECT family_id, player_id, ordered_by, receipt_enc, status FROM orders WHERE id = $1',
      [order.orderId],
    );
    expect(bill).toEqual({ family_id: null, player_id: null, ordered_by: null, receipt_enc: null, status: 'granted' });
    // the address is free again
    expect((await world.parent({ email: parent.email })).role).toBe('adult');
  });

  it('of one of two grown-ups leaves the others alone', async () => {
    const parent = await world.parent();
    const partner = await world.parent({ familyCode: (await parent.ok('POST /v1/family/invite')).code });
    await partner.ok('DELETE /v1/account', { body: { password: partner.password } });
    world.clock.advance(14 * DAY);
    await world.services.farewell.deleteDue();
    expect(await partner.call('GET /v1/me')).toMatchObject({ status: 401 });
    expect((await parent.ok('GET /v1/me')).family.members.map((m) => m.playerId)).toEqual([parent.id]);
  });
});

describe("removing a child's place", () => {
  it('needs the password and takes effect at once', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    const remove = (password: string, id = kid.id) =>
      parent.call('DELETE /v1/family/players/:id', { params: { id }, body: { password } });
    expect(await remove('wrong password')).toMatchObject({ status: 401, error: 'credentials' });
    expect(await remove(parent.password, parent.id)).toMatchObject({ status: 400 });
    expect(await remove(parent.password)).toMatchObject({ status: 200 });
    expect(await kid.call('GET /v1/me')).toMatchObject({ status: 401, error: 'session' });
    expect((await parent.ok('GET /v1/me')).family.members).toHaveLength(1);
  });
});

describe('families who do not play any more', () => {
  it('are asked after eleven months and deleted after twelve', async () => {
    const quiet = await world.parent();
    const back = await world.parent();
    await world.settled();
    const jobs = world.services.farewell;
    const asked = (who: Phone) =>
      world.mails.filter((m) => m.to === who.email && m.subject.includes('Shall we keep')).length;
    world.clock.advance(334 * DAY);
    await jobs.deleteInactive();
    await world.settled();
    expect([asked(quiet), asked(back)]).toEqual([0, 0]);
    world.clock.advance(DAY);
    await jobs.deleteInactive();
    await jobs.deleteInactive();
    await world.settled();
    expect([asked(quiet), asked(back)]).toEqual([1, 1]);

    // this one opens the game once: log in again, the old session is over
    back.session = await back.ok('POST /v1/auth/login', {
      body: { email: back.email, password: back.password, work: await back.work(), deviceId: back.deviceId },
    });
    await back.ok('GET /v1/me');
    world.clock.advance(31 * DAY);
    await jobs.deleteInactive();
    const left = (await world.db.query<{ player_id: string }>('SELECT player_id FROM accounts')).map(
      (r) => r.player_id,
    );
    expect(left).toContain(back.id);
    expect(left).not.toContain(quiet.id);
  });
});
