/**
 * Who stands behind the yes for a child. Whoever said it may have left, or must not get a letter now: then the other
 * grown-ups of the family are asked. So this asks who hears what, what a new yes writes, and everything that it refuses.
 */
import { DAY, HOUR } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { proofsOf } from '../../src/services/consent-proofs.ts';
import { CONSENT_VERSIONS } from '../../src/services/consent-versions.ts';
import { confirmAddress } from '../friends/support.ts';
import type { Phone } from '../support/phone.ts';
import { colleague } from '../support/staff.ts';
import { whileChanging } from '../support/waiting.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld({ env: { EMAIL_VERIFICATION: 'required' } });
});
afterAll(() => world?.close());

const NEWEST = CONSENT_VERSIONS[0];
const DEAD = { status: 400, error: 'token' };
const PAUSED = { status: 403, error: 'suspended' };

/** A grown-up who has confirmed the address. */
async function reader(more: Parameters<World['parent']>[0] = {}): Promise<Phone> {
  const parent = await world.parent(more);
  await confirmAddress(world, parent);
  return parent;
}
const partnerOf = async (parent: Phone, more = {}) => reader({ familyCode: await parent.invite(), ...more });
/** Two grown-ups, and a child for whom the first one has said yes. */
async function home(): Promise<{ dad: Phone; mum: Phone; kid: Phone; at: number }> {
  const dad = await reader();
  const mum = await partnerOf(dad);
  const at = world.clock.now();
  return { dad, mum, at, kid: await world.kid(dad) };
}
/** The session of a colleague lasts a working day, and here weeks go by. */
async function pause(who: Phone, why: 'danger' | 'robot', suspended = true): Promise<void> {
  const { phone } = await colleague(world, 'support');
  const reason = 'Decided this morning';
  await phone.ok('POST /admin/api/players/:id/suspend', {
    params: { id: who.id },
    body: suspended ? { suspended, reason, why } : { suspended, reason },
  });
}
/** Asks for it, and the 14 days pass. */
async function leaves(who: Phone): Promise<void> {
  await who.ok('DELETE /v1/account', { body: { password: who.password } });
  world.clock.advance(14 * DAY);
  await world.services.farewell.deleteDue();
}
/** So many days pass, and then the letters that wait. */
async function lettersAfter(days: number): Promise<void> {
  await world.settled();
  world.mails.length = 0;
  world.clock.advance(days * DAY);
  await world.services.consents.remind();
  await world.settled();
}
const letters = (who: Phone) => world.mails.filter(({ to }) => to === who.email);
const subjects = (who: Phone) => letters(who).map(({ subject }) => subject);
const flat = (text: string) => text.replace(/\s+/g, ' ');

const look = (token: string) => world.phone().call('POST /v1/auth/consent', { body: { token } });
const renew = (token: string, version: string = NEWEST) =>
  world.phone().call('POST /v1/auth/consent/renew', { body: { token, version: version as typeof NEWEST } });
const remove = (who: Phone, kid: Phone) =>
  who.ok('DELETE /v1/family/players/:id', { params: { id: kid.id }, body: { password: who.password } });
const proofs = (who: Phone) => proofsOf(world.db, world.services.base.lookup, who.email);
const yesesFor = (kid: Phone) =>
  world.db.query<{ version: string; by: string | null; at: number; told: number | null }>(
    'SELECT version, given_by AS by, at, told_at AS told FROM consents WHERE player_id = $1 ORDER BY at',
    [kid.id],
  );
/** The one who had said yes has left, and the other one has the letter with the question. */
async function asked(): Promise<{ dad: Phone; mum: Phone; kid: Phone; at: number; token: string }> {
  const family = await home();
  await leaves(family.dad);
  await lettersAfter(1);
  return { ...family, token: world.token('consent', family.mum.email) };
}

describe('while whoever said yes is paused for a danger', () => {
  it('nobody writes to that one, also not when somebody asks us to, and afterwards one letter comes', async () => {
    const parent = await reader();
    await world.kid(parent);
    await pause(parent, 'danger');
    await lettersAfter(1);
    expect(world.mails).toEqual([]);
    expect(await world.services.consents.writeAgain(parent.email)).toBe(0);
    await lettersAfter(20);
    expect(world.mails).toEqual([]);

    await pause(parent, 'danger', false);
    await lettersAfter(0);
    expect(subjects(parent)).toEqual(['You said yes for Brave Marmot']);
    await lettersAfter(1);
    expect(world.mails).toEqual([]);
  });

  it('the other grown-up is asked instead, and does not read why', async () => {
    const { dad, mum, kid, at } = await home();
    await pause(dad, 'danger');
    await lettersAfter(1);
    expect(subjects(dad)).toEqual([]);
    expect(subjects(mum)).toEqual(['The yes for Brave Marmot']);
    const said = flat(letters(mum)[0]!.text);
    expect(said).toContain('cannot decide about it at the moment. Now you do.');
    expect(said).not.toMatch(/has left|paus|danger/i);

    const token = world.token('consent', mum.email);
    expect((await look(token)).body).toMatchObject({ at, from: 'nobody' });
    world.clock.advance(HOUR);
    expect(await renew(token)).toMatchObject({ status: 200 });
    // the first yes was good until now, and here it ends: later nobody could show it any more
    const now = world.clock.now();
    expect(await proofs(dad)).toEqual([{ version: NEWEST, at, endedAt: now, own: true }]);
    expect(await yesesFor(kid)).toEqual([{ version: NEWEST, by: mum.id, at: now, told: now }]);
    expect((await look(token)).body).toMatchObject({ at: now, from: 'you' });

    // back again, he has nothing to answer, and when he leaves nobody is asked twice
    await pause(dad, 'danger', false);
    await lettersAfter(1);
    expect(world.mails).toEqual([]);
    await leaves(dad);
    await lettersAfter(1);
    expect(subjects(mum)).toEqual([]);
    expect(await proofs(dad)).toHaveLength(1);
  });

  it('whoever may read it hears that the child was deleted, but the proof belongs to whoever had said yes', async () => {
    const { dad, mum, kid, at } = await home();
    await lettersAfter(1);
    await pause(dad, 'danger');
    world.mails.length = 0;
    await remove(mum, kid);
    await world.settled();
    expect(subjects(dad)).toEqual([]);
    expect(subjects(mum)).toEqual(['The profile of Brave Marmot is deleted']);
    expect(await proofs(dad)).toEqual([{ version: NEWEST, at, endedAt: world.clock.now(), own: true }]);
    expect(await proofs(mum)).toEqual([]);
  });

  it('and for another reason: everything goes to the same one as always', async () => {
    const { dad, mum } = await home();
    await pause(dad, 'robot');
    await lettersAfter(1);
    expect(subjects(dad)).toEqual(['You said yes for Brave Marmot']);
    expect(subjects(mum)).toEqual([]);
  });
});

describe('a new yes', () => {
  it('stands for the one who stays from this moment on, and no letter asks whether it was really this one', async () => {
    const { dad, mum, kid, at, token } = await asked();
    expect((await look(token)).body).toEqual({ nickname: 'Brave Marmot', at, from: 'nobody', version: NEWEST });
    // looking changes nothing: a mail program opens every link
    expect(await yesesFor(kid)).toMatchObject([{ by: null, at }]);

    world.clock.advance(HOUR);
    const now = world.clock.now();
    expect(await renew(token)).toMatchObject({ status: 200, body: { ok: true } });
    expect(await yesesFor(kid)).toEqual([{ version: NEWEST, by: mum.id, at: now, told: now }]);
    // the first one has left with its proof, and nothing is written twice
    expect(await proofs(dad)).toMatchObject([{ at, own: true }]);
    expect(await proofs(mum)).toEqual([]);

    world.clock.advance(HOUR);
    expect(await renew(token)).toMatchObject({ status: 200 });
    expect(await yesesFor(kid)).toMatchObject([{ at: now }]);
    await lettersAfter(1);
    expect(world.mails).toEqual([]);
    expect((await kid.call('GET /v1/player')).status).toBe(200);
    await remove(mum, kid);
    expect(await proofs(mum)).toEqual([{ version: NEWEST, at: now, endedAt: world.clock.now(), own: true }]);
  });

  it('is for the text that was shown, and leaves the older one as it was', async () => {
    const { dad, mum, kid, at } = await home();
    const older = '2026-01-31';
    await world.db.query('UPDATE consents SET version = $2 WHERE player_id = $1', [kid.id, older]);
    await leaves(dad);
    await lettersAfter(1);
    // the letter leads to the text that was agreed to, the page to the one of today
    expect(flat(letters(mum)[0]!.text)).toContain(`/consent/${older} `);
    const token = world.token('consent', mum.email);
    expect((await look(token)).body).toMatchObject({ at, version: NEWEST });
    expect(await renew(token)).toMatchObject({ status: 200 });
    expect(await yesesFor(kid)).toMatchObject([
      { version: older, by: null },
      { version: NEWEST, by: mum.id },
    ]);
    await lettersAfter(1);
    expect(world.mails).toEqual([]);
    await remove(mum, kid);
    expect(await proofs(dad)).toMatchObject([{ version: older, own: true }]);
    expect(await proofs(mum)).toMatchObject([{ version: NEWEST, own: true }]);
  });

  it('is not needed where somebody stands behind the first one, and then changes nothing', async () => {
    const { dad, kid, at } = await home();
    await lettersAfter(1);
    const token = world.token('consent', dad.email);
    expect((await look(token)).body).toMatchObject({ from: 'you' });
    world.clock.advance(HOUR);
    expect(await renew(token)).toMatchObject({ status: 200 });
    expect(await yesesFor(kid)).toMatchObject([{ by: dad.id, at }]);
    expect(await proofs(dad)).toEqual([]);
  });

  it('of the one who is quicker counts, also when both say it in the same moment', async () => {
    const { dad, mum, kid } = await home();
    const gran = await partnerOf(dad);
    await leaves(dad);
    await lettersAfter(1);
    const tokens = [mum, gran].map((who) => world.token('consent', who.email));
    const { family } = await mum.ok('GET /v1/me');
    const held = ['SELECT 1 FROM families WHERE id = $1 FOR UPDATE', [family.id]] as [string, string[]];
    await whileChanging(
      world.db,
      held,
      async () => {
        for (const answer of await Promise.all(tokens.map((token) => renew(token)))) expect(answer.status).toBe(200);
      },
      tokens.length,
    );
    const yeses = await yesesFor(kid);
    expect(yeses).toHaveLength(1);
    expect([mum.id, gran.id]).toContain(yeses[0]!.by);
    const seen = await Promise.all(tokens.map(async (token) => (await look(token)).body));
    expect(seen.map((body) => (body as { from: string }).from).sort()).toEqual(['somebody', 'you']);
    // each of them can still take it back
    expect(seen.every((body) => (body as { version: string }).version === NEWEST)).toBe(true);
  });

  it('is refused for a text that we do not know, with another link, and when the link is old or the child is gone', async () => {
    const { mum, kid, at, token } = await asked();
    for (const version of ['2026-01-31', '', 'x'.repeat(99)])
      expect(await renew(token, version)).toMatchObject({ status: 400, error: 'invalid' });
    const without = await world.phone().send('POST', '/v1/auth/consent/renew', { token });
    expect(without).toMatchObject({ status: 400, error: 'invalid' });
    await mum.ok('POST /v1/auth/forgot', { body: { email: mum.email } });
    await world.settled();
    for (const wrong of [world.token('reset', mum.email), 'A'.repeat(43)])
      expect(await renew(wrong)).toMatchObject(DEAD);
    expect(await yesesFor(kid)).toMatchObject([{ by: null, at }]);

    world.clock.advance(30 * DAY);
    expect(await renew(token)).toMatchObject(DEAD);
    expect(await world.services.consents.writeAgain(mum.email)).toBe(1);
    await lettersAfter(0);
    const fresh = world.token('consent', mum.email);
    await remove(mum, kid);
    expect(await renew(fresh)).toMatchObject(DEAD);
    expect(await yesesFor(kid)).toEqual([]);
  });

  it.each(['robot', 'danger'] as const)('is refused while this one is paused: %s', async (why) => {
    const { dad, mum, kid } = await home();
    const gran = await partnerOf(dad);
    await leaves(dad);
    await lettersAfter(1);
    const token = world.token('consent', mum.email);
    await pause(mum, why);
    for (const answer of [await look(token), await renew(token)]) expect(answer).toMatchObject(PAUSED);
    expect(await yesesFor(kid)).toMatchObject([{ by: null }]);
    expect(await renew(world.token('consent', gran.email))).toMatchObject({ status: 200 });
    await pause(mum, why, false);
    expect((await look(token)).body).toMatchObject({ from: 'somebody' });
  });
});

describe('the log', () => {
  it('knows no link, no address and no name of all this', () => {
    const lines = world.log.join('\n');
    for (const word of ['Marmot', '@', '/link/consent#']) expect(lines.includes(word), word).toBe(false);
    expect(world.log.filter((line) => line.includes('"level":50'))).toEqual([]);
  });
});
