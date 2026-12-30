/**
 * What stays of a yes. So this asks who gets a line and who does not, that it says nothing about the child, that it goes
 * after three years, and who is asked when the grown-up who said yes has left.
 */
import { DAY, HOUR } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { removeOld } from '../../src/jobs/cleaning.ts';
import { PROOF_YEARS, proofsOf } from '../../src/services/consent-proofs.ts';
import { CONSENT_VERSIONS } from '../../src/services/consent-versions.ts';
import { confirmAddress } from '../friends/support.ts';
import { forget, restoredCopy } from '../support/backup.ts';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld({ env: { EMAIL_VERIFICATION: 'required' } });
});
afterAll(() => world?.close());

const NEWEST = CONSENT_VERSIONS[0];

/** A grown-up who has confirmed the address. */
async function reader(more: Parameters<World['parent']>[0] = {}): Promise<Phone> {
  const parent = await world.parent(more);
  await confirmAddress(world, parent);
  return parent;
}
const partnerOf = async (parent: Phone): Promise<Phone> => reader({ familyCode: await parent.invite() });
const proofs = (who: Phone, { db, services } = world) => proofsOf(db, services.base.lookup, who.email);
const allLines = async () => (await world.db.query('SELECT 1 FROM consent_proofs')).length;
const remove = (who: Phone, kid: Phone) =>
  who.ok('DELETE /v1/family/players/:id', { params: { id: kid.id }, body: { password: who.password } });

/** Asks for it, and the 14 days pass. */
async function leaves(who: Phone): Promise<void> {
  await who.ok('DELETE /v1/account', { body: { password: who.password } });
  world.clock.advance(14 * DAY);
  await world.services.farewell.deleteDue();
  expect(await world.db.query('SELECT 1 FROM players WHERE id = $1', [who.id])).toEqual([]);
}
/** A day passes, and then the letters that wait. Comes back with their subjects. */
async function lettersTo(who: Phone): Promise<string[]> {
  world.mails.length = 0;
  world.clock.advance(DAY);
  await world.services.consents.remind();
  await world.settled();
  return world.mails.filter((mail) => mail.to === who.email).map((mail) => mail.subject);
}

describe('the proof of a yes', () => {
  it('is there from the moment in which the child goes, and not before', async () => {
    const parent = await reader();
    const at = world.clock.now();
    const kid = await world.kid(parent);
    world.clock.advance(3 * HOUR);
    expect(await proofs(parent)).toEqual([]);
    await remove(parent, kid);
    expect(await proofs(parent)).toEqual([{ version: NEWEST, at, endedAt: at + 3 * HOUR, own: true }]);
    // found from every way of writing the address, and from no other address
    const { base } = world.services;
    expect(await proofsOf(world.db, base.lookup, ` ${parent.email.toUpperCase()} `)).toHaveLength(1);
    expect(await proofsOf(world.db, base.lookup, `x${parent.email}`)).toEqual([]);
  });

  it('says nothing about the child, nor who the grown-up is', async () => {
    const parent = await reader();
    const { family } = await parent.ok('GET /v1/me');
    const [account] = await world.db.query('SELECT email_hash, email_enc FROM accounts WHERE player_id = $1', [
      parent.id,
    ]);
    const kid = await world.kid(parent, { nickname: 'Merry Kite' });
    await remove(parent, kid);
    const { base } = world.services;
    const [row] = await world.db.query('SELECT * FROM consent_proofs WHERE who = $1', [
      base.lookup.hash('consent', parent.email),
    ]);
    expect(Object.keys(row!).sort()).toEqual(['at', 'ended_at', 'id', 'own', 'version', 'who']);
    const text = JSON.stringify(row);
    for (const secret of [kid.id, parent.id, family.id, parent.email, 'Merry', 'Kite', ...Object.values(account!)])
      expect(text).not.toContain(secret);
  });

  it('stays when the yes is taken back with the link of a letter', async () => {
    const parent = await reader();
    const at = world.clock.now();
    await world.kid(parent);
    expect(await lettersTo(parent)).toEqual(['You said yes for Brave Marmot']);
    const token = world.token('consent', parent.email);
    await world.phone().ok('POST /v1/auth/consent/take-back', { body: { token } });
    // a second tap finds nothing, and writes nothing
    expect((await world.phone().call('POST /v1/auth/consent/take-back', { body: { token } })).status).toBe(400);
    expect(await proofs(parent)).toEqual([{ version: NEWEST, at, endedAt: at + DAY, own: true }]);
  });

  it('stays when the family goes, one line for each yes, also for a child of one day', async () => {
    const parent = await reader();
    const first = world.clock.now();
    await world.kid(parent);
    world.clock.advance(14 * DAY - HOUR);
    const second = world.clock.now();
    await world.kid(parent, { nickname: 'Merry Kite' });
    await leaves(parent);
    const endedAt = world.clock.now();
    expect(await proofs(parent)).toEqual([
      { version: NEWEST, at: first, endedAt, own: true },
      { version: NEWEST, at: second, endedAt, own: true },
    ]);
  });

  it.each([
    ['en', 'For 3 years we also keep the proof of a yes for a child: which text, the two days, and a code in place of'],
    ['es', 'Además guardamos durante 3 años la prueba de un sí para un menor: qué texto, los dos días y un código en'],
  ])('stands in the last letter, and only when there is one: %s', async (locale, words) => {
    const lastLetter = async (kids: number): Promise<string> => {
      const parent = await reader({ locale });
      for (let kid = 0; kid < kids; kid++) await world.kid(parent);
      await leaves(parent);
      await world.settled();
      return world.mails.findLast((mail) => mail.to === parent.email)!.text.replace(/\s+/g, ' ');
    };
    expect(await lastLetter(1)).toContain(words);
    expect(await lastLetter(0)).not.toMatch(/proof|prueba/);
  });

  it('stays when a family has not played for a year', async () => {
    const parent = await reader();
    const at = world.clock.now();
    await world.kid(parent);
    world.clock.advance(340 * DAY);
    await world.services.farewell.deleteInactive();
    expect(await proofs(parent)).toEqual([]);
    world.clock.advance(30 * DAY);
    await world.services.farewell.deleteInactive();
    expect(await proofs(parent)).toEqual([{ version: NEWEST, at, endedAt: at + 370 * DAY, own: true }]);
  });

  it('counts every text that somebody agreed to', async () => {
    const parent = await reader();
    const at = world.clock.now();
    const kid = await world.kid(parent);
    await world.db.query('INSERT INTO consents (player_id, version, given_by, at) VALUES ($1, $2, $3, $4)', [
      kid.id,
      '2026-01-31',
      parent.id,
      at - DAY,
    ]);
    await remove(parent, kid);
    expect((await proofs(parent)).map(({ version, at }) => [version, at])).toEqual([
      ['2026-01-31', at - DAY],
      [NEWEST, at],
    ]);
  });

  it('is not written for somebody who never said yes, nor for an address that nobody has confirmed', async () => {
    const before = await allLines();
    // had no child
    const alone = await reader();
    await leaves(alone);
    // nobody opens the link: the letter has promised that we forget the address
    const stranger = await world.parent();
    world.clock.advance(14 * DAY);
    await world.services.farewell.forgetUnconfirmed();
    expect(await world.db.query('SELECT 1 FROM players WHERE id = $1', [stranger.id])).toEqual([]);
    expect(await allLines()).toBe(before);
  });

  it("is in the export of whoever said it, also of a later account, and in nobody else's", async () => {
    const parent = await reader();
    const at = world.clock.now();
    const kid = await world.kid(parent);
    // another family has a child with the same invented name
    const stranger = await reader();
    await remove(stranger, await world.kid(stranger));
    const inTheExport = async (who: Phone) =>
      ((await who.ok('GET /v1/account/export')) as { account: { endedConsents: unknown } }).account.endedConsents;
    expect(await inTheExport(parent)).toEqual([]);
    world.clock.advance(HOUR);
    await remove(parent, kid);
    const iso = (time: number) => new Date(time).toISOString();
    const line = { version: NEWEST, at: iso(at), endedAt: iso(at + HOUR), givenByYou: true };
    expect(await inTheExport(parent)).toEqual([line]);

    await leaves(parent);
    // somebody types an address into a new account. Only its owner may know what was agreed to with it
    const again = await world.parent({ email: parent.email });
    expect(await inTheExport(again)).toEqual([]);
    await confirmAddress(world, again);
    expect(await inTheExport(again)).toEqual([line]);
  });

  it('is found for whoever answers a letter, together with every yes that still stands', async () => {
    const parent = await reader();
    const partner = await partnerOf(parent);
    const known = (who: Phone) => world.services.consents.everyYesOf(` ${who.email.toUpperCase()}`);
    const first = world.clock.now();
    const kid = await world.kid(parent);
    world.clock.advance(HOUR);
    const second = world.clock.now();
    await world.kid(parent, { nickname: 'Merry Kite' });
    await remove(parent, kid);
    expect(await known(parent)).toEqual([
      { version: NEWEST, at: second, endedAt: null, own: true },
      { version: NEWEST, at: first, endedAt: second, own: true },
    ]);
    expect(await known(partner)).toEqual([]);
    await leaves(parent);
    expect((await known(parent)).map(({ endedAt }) => endedAt)).toEqual([second, world.clock.now()]);
    // the child is still there, and nobody claims that this one had said yes for it
    expect(await known(partner)).toEqual([{ version: NEWEST, at: second, endedAt: null, own: false }]);
    // an address that nobody has confirmed has agreed to nothing
    expect(await known(await world.parent())).toEqual([]);
  });

  it('is gone after three years, to the day', async () => {
    const parent = await reader();
    const kid = await world.kid(parent);
    await remove(parent, kid);
    expect(PROOF_YEARS).toBe(3);
    world.clock.advance(PROOF_YEARS * 365 * DAY - 1);
    await removeOld(world.services.base);
    expect(await proofs(parent)).toHaveLength(1);
    world.clock.advance(1);
    expect(await removeOld(world.services.base)).toContain('proofs of a yes');
    expect(await allLines()).toBe(0);
  });
});

describe('when the grown-up who said yes leaves', () => {
  it('that yes ends, and the one who stays is asked once', async () => {
    const parent = await reader();
    const partner = await partnerOf(parent);
    const at = world.clock.now();
    const kid = await world.kid(parent);
    expect(await lettersTo(parent)).toEqual(['You said yes for Brave Marmot']);
    await leaves(parent);
    const left = world.clock.now();
    expect(await proofs(parent)).toEqual([{ version: NEWEST, at, endedAt: left, own: true }]);
    expect(await proofs(partner)).toEqual([]);
    expect(await lettersTo(partner)).toEqual(['The yes for Brave Marmot']);
    for (let day = 0; day < 40; day++) expect(await lettersTo(partner)).toEqual([]);

    // silence changes nothing. At the end nobody says that this one had said yes
    await remove(partner, kid);
    expect(await proofs(partner)).toEqual([{ version: NEWEST, at, endedAt: world.clock.now(), own: false }]);
    expect(await proofs(parent)).toHaveLength(1);
  });

  it('nobody is asked about a child for whom somebody else had said it', async () => {
    const parent = await reader();
    const partner = await partnerOf(parent);
    await world.kid(partner);
    expect(await lettersTo(partner)).toEqual(['You said yes for Brave Marmot']);
    await leaves(parent);
    expect(await proofs(parent)).toEqual([]);
    expect(await lettersTo(partner)).toEqual([]);
  });

  it('nor about an older text, when a later yes stands', async () => {
    const parent = await reader();
    const partner = await partnerOf(parent);
    const kid = await world.kid(partner);
    const at = world.clock.now() - DAY;
    await world.db.query(
      'INSERT INTO consents (player_id, version, given_by, at, told_at) VALUES ($1, $2, $3, $4, $4)',
      [kid.id, '2026-01-31', parent.id, at],
    );
    expect(await lettersTo(partner)).toEqual(['You said yes for Brave Marmot']);
    await leaves(parent);
    expect(await proofs(parent)).toMatchObject([{ version: '2026-01-31', at, own: true }]);
    expect(await lettersTo(partner)).toEqual([]);
    // that older one has ended with the one who had said it, and ends for nobody a second time
    await remove(partner, kid);
    expect(await proofs(partner)).toMatchObject([{ version: NEWEST, own: true }]);
  });

  it('only those are asked who stay, and an unconfirmed address only when it is confirmed', async () => {
    const parent = await reader();
    const partner = await partnerOf(parent);
    const guest = await world.parent({ familyCode: await parent.invite() });
    await world.kid(parent);
    await lettersTo(parent);
    await parent.ok('DELETE /v1/account', { body: { password: parent.password } });
    world.clock.advance(5 * DAY);
    await partner.ok('DELETE /v1/account', { body: { password: partner.password } });
    world.clock.advance(9 * DAY);
    await world.services.farewell.deleteDue();
    // who has asked to leave has decided about everything already
    expect(await lettersTo(partner)).toEqual([]);
    expect(await lettersTo(guest)).toEqual([]);
    await world.db.query('UPDATE accounts SET verified_at = $2 WHERE player_id = $1', [guest.id, world.clock.now()]);
    expect(await lettersTo(guest)).toEqual(['The yes for Brave Marmot']);
  });

  it('whoever wants to leave and changes their mind is asked then', async () => {
    const parent = await reader();
    const partner = await partnerOf(parent);
    await world.kid(parent);
    await lettersTo(parent);
    await parent.ok('DELETE /v1/account', { body: { password: parent.password } });
    world.clock.advance(3 * DAY);
    await partner.ok('DELETE /v1/account', { body: { password: partner.password } });
    world.clock.advance(11 * DAY);
    await world.services.farewell.deleteDue();
    expect(await lettersTo(partner)).toEqual([]);
    // the support team writes the letter once more only to somebody who can answer it
    expect(await world.services.consents.writeAgain(partner.email)).toBe(0);
    await partner.ok('POST /v1/account/keep');
    expect(await lettersTo(partner)).toEqual(['The yes for Brave Marmot']);
  });

  it('two leave together: each yes has one line, and the family goes with the last one', async () => {
    const parent = await reader();
    const partner = await partnerOf(parent);
    const at = world.clock.now();
    await world.kid(parent);
    world.clock.advance(HOUR);
    await world.kid(partner, { nickname: 'Merry Kite' });
    for (const who of [parent, partner]) {
      await who.ok('DELETE /v1/account', { body: { password: who.password } });
      world.clock.advance(HOUR);
    }
    world.clock.advance(14 * DAY);
    await world.services.farewell.deleteDue();
    const endedAt = world.clock.now();
    expect(await proofs(parent)).toEqual([{ version: NEWEST, at, endedAt, own: true }]);
    expect(await proofs(partner)).toEqual([
      // the first child was still there when the other one had gone
      { version: NEWEST, at, endedAt, own: false },
      { version: NEWEST, at: at + HOUR, endedAt, own: true },
    ]);
  });
});

describe('a restored backup', () => {
  it('ends a yes once, although the same people leave a second time', async () => {
    const parent = await reader();
    const partner = await partnerOf(parent);
    const at = world.clock.now();
    await world.kid(parent);
    const restored = await restoredCopy(world.db);
    await leaves(parent);
    await forget(world.db, restored, true);
    const again = await startWorld({ env: { EMAIL_VERIFICATION: 'required' }, db: restored });
    try {
      again.clock.set(world.clock.now() + HOUR);
      await again.services.farewell.deleteDue();
      const { lookup } = again.services.base;
      expect(await proofsOf(restored, lookup, parent.email)).toEqual([
        { version: NEWEST, at, endedAt: again.clock.now(), own: true },
      ]);
      expect(await proofsOf(restored, lookup, partner.email)).toEqual([]);
    } finally {
      await again.close();
    }
  });
});
