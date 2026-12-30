import type { PauseReason, RouteBody } from '@game/core';
import { DAY, HOUR, MINUTE } from '@game/core';
import { createTranslator } from '@game/i18n';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Mail } from '../../src/adapters.ts';
import type { Db } from '../../src/db/index.ts';
import { deletionMail } from '../../src/mail/index.ts';
import { CONSENT_VERSIONS } from '../../src/services/consent-versions.ts';
import { wasPaused } from '../../src/services/export.ts';
import { inactivityMail, knownAddressMail, leavingMail, pausedMail } from '../../src/services/letters.ts';
import {
  ask,
  befriend,
  confirmAddress,
  end,
  family,
  rowsOf as friendshipOf,
  questionsOf,
  seenBy,
  sign,
} from '../friends/support.ts';
import { buy, pass } from '../shop/support.ts';
import { forget, restoredCopy } from '../support/backup.ts';
import { duringChange } from '../support/during.ts';
import type { Phone } from '../support/phone.ts';
import type { Colleague } from '../support/staff.ts';
import { colleague } from '../support/staff.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { neighbours, nodded } from '../trades/support.ts';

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
    const partner = await world.parent({ familyCode: await parent.invite() });
    world.clock.advance(5 * 60_000);
    await kid.play({ type: 'outing.start', together: true }, { type: 'tick', activeMs: 60_000 });
    world.services.exporter.exporters.set('pen friends', async (_, id) => [`friend of ${id}`]);
    const answer = await parent.call('GET /v1/account/export');
    world.services.exporter.exporters.delete('pen friends');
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
      confirmationSentAt: null,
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
      consents: [{ version: CONSENT_VERSIONS[0], givenBy: parent.id, at: time, secondLetterAt: null }],
      phones: [{ number: kid.deviceId, platform: 'web', failedProofs: 0 }],
      days: [{ active_ms: 60_000 }],
      'pen friends': [`friend of ${kid.id}`],
    });
    expect((child.ledger as unknown[]).length).toBeGreaterThan(0);
    // whoever counts something new about a day shows it to the family as well. Nobody writes `trades` any more
    const columns = await world.db.query<{ name: string }>(
      `SELECT column_name AS name FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'player_days' AND column_name NOT IN ('player_id', 'trades')`,
    );
    expect(Object.keys((child.days as object[])[0]!).sort()).toEqual(columns.map(({ name }) => name).sort());
    const text = JSON.stringify(data);
    for (const secret of [parent.session!.token, parent.session!.secret, kid.session!.token, partner.email])
      expect(text).not.toContain(secret);
  });
});

describe('what was between families', () => {
  const rowsOf = async (id: string) => {
    const [row] = await world.db.query<Record<'friendships' | 'gifts' | 'questions', number>>(
      `SELECT (SELECT count(*) FROM friendships WHERE a_id = $1 OR b_id = $1) AS friendships,
              (SELECT count(*) FROM gifts WHERE from_id = $1 OR to_id = $1) AS gifts,
              (SELECT count(*) FROM approvals WHERE kid_id = $1) AS questions`,
      [id],
    );
    return row!;
  };
  /** Two children who are friends and have sent each other something, and a request that waits. */
  const contacts = async () => {
    const [one, two, three] = [await family(world), await family(world), await family(world)];
    await befriend(world, one.kid, two.kid);
    for (const [from, to] of [
      [one.kid, two.kid],
      [two.kid, one.kid],
    ] as const)
      await from.ok('POST /v1/gifts', { body: { to: to.id, emote: 'hug' } });
    world.clock.advance(1_000);
    await ask(one.kid, three.kid);
    return { one, two, three };
  };

  it('is in the export: friends, gifts and questions of the own children', async () => {
    const { one, two, three } = await contacts();
    await three.parent.ok('PATCH /v1/family', { body: { name: 'Quagga456' } });
    const [parcel] = await one.kid.ok('GET /v1/gifts');
    await one.kid.ok('POST /v1/gifts/:id/open', { params: { id: parcel!.id } });
    await confirmAddress(world, one.parent);
    world.clock.advance(1_000);
    await ask(one.kid, two.parent);
    world.clock.advance(1_000);
    // a request that the grown-ups over there have not agreed to is not there, also not here
    await ask(three.parent, one.kid);
    await ask(three.kid, one.parent);

    const read = async (who: Phone) =>
      (await who.ok('GET /v1/account/export')) as { players: Array<Record<string, unknown>> };
    const data = await read(one.parent);
    const [time, day] = [expect.stringMatching(/^\d{4}-\d\d-\d\dT/), '2027-03-10'];
    const said = { saidYesAt: time, grownUpSaidYesAt: null, grownUp: null, since: null };
    expect(data.players.find((p) => p.playerId === one.kid.id)).toMatchObject({
      friends: [
        { nickname: 'Brave Marmot', status: 'friend', since: day, saidYesAt: time, grownUp: one.parent.id },
        { nickname: 'Brave Marmot', status: 'waitingParent', ...said },
        { nickname: 'Sunny Otter', status: 'waitingParent', ...said },
        { nickname: 'Sunny Otter', status: 'incoming', ...said, saidYesAt: null },
      ],
      gifts: expect.arrayContaining([
        { to: 'Brave Marmot', day, emote: 'hug', grants: [], sentAt: time },
        { from: 'Brave Marmot', day, emote: 'hug', grants: [], openedAt: time },
      ]),
      questions: [
        { kind: 'friend', askedAt: time, answer: 'yes', answeredAt: time, answeredBy: one.parent.id },
        { kind: 'friend', askedAt: time, answer: null, answeredAt: null, answeredBy: null },
        { kind: 'friend', askedAt: time, answer: null, answeredAt: null, answeredBy: null },
      ],
      lastQuestionMail: null,
    });
    expect(data.players.find((p) => p.playerId === one.parent.id)).toMatchObject({
      friends: [],
      gifts: [],
      questions: [],
      lastQuestionMail: day,
    });
    // nobody reads here who the other family is, nor when the other child has opened something
    const [mine, theirs] = [JSON.stringify(data), await read(two.parent)];
    for (const secret of [two.kid.id, two.parent.id, three.kid.id, two.parent.email, 'Quagga456'])
      expect(mine).not.toContain(secret);
    const sent = (theirs.players.find((p) => p.playerId === two.kid.id)!.gifts as object[]).find((g) => 'to' in g);
    expect(sent).toEqual({ to: 'Brave Marmot', day, emote: 'hug', grants: [], sentAt: time });
  });

  it('goes with a child, on both sides and without a word', async () => {
    const { one, two, three } = await contacts();
    await sign(world, one.kid);
    expect(await seenBy(three.kid, one.kid)).toBe('incoming');
    expect(await rowsOf(one.kid.id)).toEqual({ friendships: 2, gifts: 2, questions: 2 });
    world.mails.length = 0;
    await one.parent.ok('DELETE /v1/family/players/:id', {
      params: { id: one.kid.id },
      body: { password: one.parent.password },
    });
    expect(await rowsOf(one.kid.id)).toEqual({ friendships: 0, gifts: 0, questions: 0 });
    expect(await two.kid.ok('GET /v1/gifts')).toEqual([]);
    for (const { kid } of [two, three]) expect(await seenBy(kid, one.kid)).toBeNull();
    await world.settled();
    expect(world.mails.filter((mail) => mail.to !== one.parent.email)).toEqual([]);
  });

  it('goes with the whole family', async () => {
    const { one, two } = await contacts();
    await befriend(world, one.parent, two.parent);
    await one.parent.ok('DELETE /v1/account', { body: { password: one.parent.password } });
    // until then nothing changes for anybody
    expect(await seenBy(two.kid, one.kid)).toBe('friend');
    world.clock.advance(14 * DAY);
    await world.services.farewell.deleteDue();
    for (const { id } of [one.kid, one.parent])
      expect(await rowsOf(id)).toEqual({ friendships: 0, gifts: 0, questions: 0 });
    expect((await two.kid.ok('GET /v1/friends')).filter((f) => !f.family)).toEqual([]);
  });

  it('stays when one of two grown-ups leaves: the yes counts, but nobody knows any more whose it was', async () => {
    const [one, two] = [await family(world), await family(world)];
    const partner = await world.parent({ familyCode: await one.parent.invite() });
    await ask(one.kid, two.kid);
    const [question] = await partner.ok('GET /v1/approvals');
    await partner.ok('POST /v1/approvals/:id', { params: { id: question!.id }, body: { approve: true } });
    await two.kid.ok('POST /v1/friends/:id/accept', { params: { id: one.kid.id } });
    await sign(world, two.kid);
    await partner.ok('DELETE /v1/account', { body: { password: partner.password } });
    world.clock.advance(14 * DAY);
    await world.services.farewell.deleteDue();
    expect(await exists('players', 'id', partner.id)).toBe(false);
    expect(await seenBy(one.kid, two.kid)).toBe('friend');
    const signs = await world.db.query<{ by: string | null }>(
      `SELECT CASE WHEN a_id = $1 THEN a_ok_by ELSE b_ok_by END AS by FROM friendships WHERE $1 IN (a_id, b_id)
       UNION ALL SELECT answered_by FROM approvals WHERE kid_id = $1`,
      [one.kid.id],
    );
    expect(signs).toEqual([{ by: null }, { by: null }]);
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
    const partner = await world.parent({ familyCode: await parent.invite() });
    await partner.ok('DELETE /v1/account', { body: { password: partner.password } });
    world.clock.advance(14 * DAY);
    await world.services.farewell.deleteDue();
    expect(await partner.call('GET /v1/me')).toMatchObject({ status: 401 });
    expect((await parent.ok('GET /v1/me')).family.members.map((m) => m.playerId)).toEqual([parent.id]);
  });

  it('of one of two grown-ups leaves a child what they have bought, but keeps no receipt of theirs', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    const partner = await world.parent({ familyCode: await parent.invite() });
    await parent.ok('PUT /v1/family/players/:id/safety', { params: { id: parent.id }, body: { purchases: 'on' } });
    const { id } = await buy(world, partner, pass(world).id, kid.id);
    const bill = async () =>
      (await world.db.query('SELECT player_id, ordered_by, receipt_enc, status FROM orders WHERE id = $1', [id]))[0];
    expect(await bill()).toMatchObject({ ordered_by: partner.id, receipt_enc: expect.any(String) });
    await partner.ok('DELETE /v1/account', { body: { password: partner.password } });
    world.clock.advance(14 * DAY);
    await world.services.farewell.deleteDue();
    expect(await bill()).toEqual({ player_id: kid.id, ordered_by: null, receipt_enc: null, status: 'granted' });
  });
});

const leave = (who: Phone) => who.ok('DELETE /v1/account', { body: { password: who.password } });
const letters = (who: Phone) => world.mails.filter((mail) => mail.to === who.email);

describe('a letter that names a day', () => {
  // in these names of the calendar the sign is the other way round: Etc/GMT+6 is six hours behind
  it.each([
    ['an evening in Mexico', 'es', 'Etc/GMT+6', -6, 2],
    ['a morning in Auckland', 'en', 'Etc/GMT-13', 13, 19],
  ])('means the day where the reader lives, like the app: %s', async (_, locale, timeZone, hours, utcHour) => {
    world.clock.set(Math.ceil(world.clock.now() / DAY) * DAY + utcHour * HOUR);
    const dayOf = (at: number, zone = timeZone) =>
      new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: zone }).format(at);
    const parent = await world.parent({ locale });
    const partner = await world.parent({ locale, familyCode: await parent.invite() });
    for (const [who, subject] of [
      [partner, /^(Tu acceso|Your access)/],
      [parent, /^(Tu cuenta familiar|Your family account)/],
    ] as const) {
      const { rev } = await who.ok('GET /v1/player');
      await who.sync(rev, who.queue([{ type: 'tick', activeMs: 0 }], world.clock.now(), hours * 60));
      const { deleteAfter } = await leave(who);
      await world.settled();
      const mail = letters(who).at(-1)!;
      expect(dayOf(deleteAfter)).not.toBe(dayOf(deleteAfter, 'UTC'));
      expect(mail.subject).toMatch(subject);
      expect(mail.subject).toContain(dayOf(deleteAfter));
      expect(mail.text.replace(/\s+/g, ' ')).toContain(dayOf(deleteAfter));
    }
    const reader = { to: parent.email, locale, tz: hours * 60 };
    const deleteAfter = world.clock.now() + 30 * DAY;
    expect(inactivityMail(reader, { deleteAfter }).text).toContain(dayOf(deleteAfter));
  });
});

describe('a letter that sends somebody back into the game', () => {
  it.each(['en', 'es'])('names the button as the app does: %s', (locale) => {
    const t = createTranslator(locale);
    const [reader, deleteAfter] = [{ to: 'a@example.com', locale, tz: 0 }, world.clock.now()];
    const quoted = (mail: Mail) =>
      [...mail.text.replace(/\s+/g, ' ').matchAll(/["“](.+?)["”]/g)].map(([, words]) => words);
    expect(quoted(knownAddressMail(reader, {}))).toEqual([t('account.login.forgot')]);
    for (const who of ['adult', 'otherAdult', 'family'] as const)
      expect(quoted(pausedMail(reader, { nickname: 'Sunny Otter', why: 'takenOver', who }))).toEqual([
        t('account.login.forgot'),
      ]);
    for (const mail of [leavingMail(reader, { deleteAfter }), deletionMail(reader, { deleteAfter })])
      expect(quoted(mail)).toEqual([t('account.manage.keep')]);
  });
});

describe('the letter that a deletion is done', () => {
  const dayComes = async (): Promise<void> => {
    world.clock.advance(14 * DAY);
    await world.services.farewell.deleteDue();
    await world.settled();
  };

  it.each([
    [
      'en',
      'Everything is deleted',
      'We have deleted your family account today: profiles, creatures, albums and this address. The encrypted safety copies forget it within 14 days. Bills stay as long as the tax law wants, without any link to you. You are welcome at any time.',
    ],
    [
      'es',
      'Todo está borrado',
      'Hoy borramos tu cuenta familiar: perfiles, criaturas, álbumes y esta dirección. Las copias de seguridad cifradas lo olvidan en un máximo de 14 días. Los recibos se quedan el tiempo que pide la ley fiscal, sin ninguna relación contigo. Puedes volver cuando quieras.',
    ],
  ])('goes to the last grown-up: %s', async (locale, subject, words) => {
    const parent = await world.parent({ locale });
    await leave(parent);
    await dayComes();
    const last = letters(parent).at(-1)!;
    expect(last.subject).toBe(subject);
    expect(last.text.replace(/\s+/g, ' ')).toContain(words);
  });

  it.each([
    [
      'en',
      'Your access is deleted',
      'your own access today: your profile, your creatures, your album and this address. The others in your family keep everything.',
    ],
    [
      'es',
      'Tu acceso está borrado',
      'tu propio acceso: tu perfil, tus criaturas, tu álbum y esta dirección. Las demás personas de tu familia lo conservan todo.',
    ],
  ])('says to one of two that the others keep everything: %s', async (locale, subject, words) => {
    const parent = await world.parent();
    const partner = await world.parent({ locale, familyCode: await parent.invite() });
    await world.settled();
    const before = letters(parent).length;
    await leave(partner);
    await dayComes();
    const last = letters(partner).at(-1)!;
    expect(last.subject).toBe(subject);
    expect(last.text.replace(/\s+/g, ' ')).toContain(words);
    expect(letters(parent)).toHaveLength(before);
  });

  it('promises nothing about the others when they leave together, and nobody hears the opposite of the first letter', async () => {
    const parent = await world.parent();
    const partner = await world.parent({ familyCode: await parent.invite() });
    await leave(partner);
    world.clock.advance(HOUR);
    await leave(parent);
    // the order on the disk is another one than the order of their wishes
    await world.db.query('UPDATE accounts SET terms_at = terms_at WHERE player_id = $1', [partner.id]);
    await dayComes();
    expect(letters(partner).map((mail) => mail.subject)).toEqual([
      expect.stringContaining('yes or no'),
      expect.stringContaining('Your access will be deleted on'),
      'Your access is deleted',
    ]);
    expect(letters(partner).at(-1)!.text).not.toContain('The others');
    expect(letters(parent).map((mail) => mail.subject)).toEqual([
      expect.stringContaining('yes or no'),
      expect.stringContaining('Your family account will be deleted on'),
      'Everything is deleted',
    ]);
  });

  it('comes once, also when two servers delete at the same moment', async () => {
    const parents = await Promise.all(Array.from({ length: 5 }, () => world.parent()));
    await Promise.all(parents.map(leave));
    world.clock.advance(14 * DAY);
    const { farewell } = world.services;
    await Promise.all([farewell.deleteDue(), farewell.deleteDue()]);
    await world.settled();
    for (const parent of parents)
      expect(letters(parent).filter((mail) => mail.subject === 'Everything is deleted')).toHaveLength(1);
  });

  it('does not wait for a family that cannot be deleted today, and the job says so', async () => {
    const [stuck, next] = [await world.parent(), await world.parent()];
    await leave(stuck);
    await leave(next);
    world.clock.advance(14 * DAY);
    const sealed = (
      await world.db.query<{ email_enc: string }>('SELECT email_enc FROM accounts WHERE player_id = $1', [stuck.id])
    )[0]!.email_enc;
    const write = (value: string) =>
      world.db.query('UPDATE accounts SET email_enc = $2 WHERE player_id = $1', [stuck.id, value]);
    await write(sealed.replace(/^[^.]+/, 'd20000101'));
    await expect(world.services.farewell.deleteDue()).rejects.toThrow('No data key');
    expect(await exists('accounts', 'player_id', next.id)).toBe(false);
    expect(await exists('accounts', 'player_id', stuck.id)).toBe(true);
    await write(sealed);
    await world.services.farewell.deleteDue();
    expect(await exists('accounts', 'player_id', stuck.id)).toBe(false);
    await world.settled();
    for (const parent of [stuck, next]) expect(letters(parent).at(-1)!.subject).toBe('Everything is deleted');
  });

  it('does not come a second time after a backup was restored', async () => {
    const parent = await world.parent();
    await world.settled();
    // what infra/backup/forget.sql writes for people who had left before the restore
    await world.db.query('UPDATE accounts SET delete_after = 0 WHERE player_id = $1', [parent.id]);
    await world.services.farewell.deleteDue();
    await world.settled();
    expect(await exists('accounts', 'player_id', parent.id)).toBe(false);
    expect(letters(parent)).toHaveLength(1);
  });

  it('is only said when it is true: whoever keeps the account in the last second has it', async () => {
    const parents = await Promise.all(Array.from({ length: 6 }, () => world.parent()));
    await Promise.all(parents.map(leave));
    world.clock.advance(14 * DAY);
    const [, ...answers] = await Promise.all([
      world.services.farewell.deleteDue(),
      ...parents.map((parent) => parent.call('POST /v1/account/keep')),
    ]);
    await world.settled();
    for (const [i, parent] of parents.entries()) {
      const kept = (answers[i] as { status: number }).status === 200;
      expect(await exists('accounts', 'player_id', parent.id)).toBe(kept);
      expect(letters(parent).some((mail) => mail.subject === 'Everything is deleted')).toBe(!kept);
    }
  });

  it('waits for somebody who changes their mind while the job is running', async () => {
    const parent = await world.parent();
    await leave(parent);
    world.clock.advance(14 * DAY);
    await duringChange(world.db, ['UPDATE accounts SET delete_after = NULL WHERE player_id = $1', [parent.id]], () =>
      world.services.farewell.deleteDue(),
    );
    expect(await exists('accounts', 'player_id', parent.id)).toBe(true);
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
    // they were asked a month before, and an address that nobody uses stays quiet
    await world.settled();
    expect(world.mails.filter((m) => m.to === quiet.email)).toHaveLength(2);
  });
});

/** A backup is some hours old. infra/backup/backup.sh asks the live database what has happened since then. */
describe('a restored backup', () => {
  type Pause = RouteBody<'POST /admin/api/players/:id/suspend-family'>;
  const REASON = 'Zebra crossing next door';
  const pause = (mia: Colleague, { id }: Phone, whole: boolean, why?: PauseReason) =>
    mia.phone.ok(whole ? 'POST /admin/api/players/:id/suspend-family' : 'POST /admin/api/players/:id/suspend', {
      params: { id },
      body: (why ? { suspended: true, reason: REASON, why } : { suspended: false, reason: REASON }) satisfies Pause,
    });
  const logIn = async (where: World, { email }: Phone, password: string) => {
    const phone = where.phone();
    const body = { email, password, deviceId: phone.deviceId, work: await phone.work() };
    return phone.call('POST /v1/auth/login', { body });
  };
  const newPassword = async (who: Phone, password: string): Promise<void> => {
    await world.settled();
    await who.ok('POST /v1/auth/forgot', { body: { email: who.email } });
    await world.settled();
    await who.ok('POST /v1/auth/reset', { body: { token: world.token('reset', who.email), password } });
  };
  /** The server on the restored database, and there the same phone as before. */
  const reopen = async (db: Db) => {
    const again = await startWorld({ db });
    again.clock.set(world.clock.now());
    const same = (who: Phone): Phone => Object.assign(again.phone(), { session: who.session });
    return { again, same };
  };
  const pausesIn = (db: Db, who: Phone[]) =>
    db.query(
      `SELECT suspended, paused_at, paused_why, paused_with_family FROM players
       WHERE id = ANY($1::UUID[]) ORDER BY array_position($1::UUID[], id)`,
      [who.map(({ id }) => id)],
    );
  /** Checksums of everything that `forget` could touch. */
  const whole = (db: Db) =>
    Promise.all(
      [
        'players',
        'accounts',
        'sessions',
        'pair_codes',
        'email_tokens',
        'friendships',
        'ended_friendships',
        'gifts',
        'trades',
        'approvals',
        'audit',
      ].map(
        async (table) => (await db.query(`SELECT md5(string_agg(t::TEXT, ',' ORDER BY t::TEXT)) FROM ${table} t`))[0],
      ),
    );

  it('keeps every door closed that was closed since then, and opens those that were opened', async () => {
    const mia = await colleague(world, 'support');
    const [bothers, bothered] = [await family(world), await family(world)];
    const [stranger, forgetful] = [await family(world), await world.parent()];
    const [calm, forgiven] = [await family(world), await family(world)];
    await befriend(world, bothers.kid, bothered.kid);
    await befriend(world, calm.kid, bothered.kid);
    for (const { kid } of [bothers, calm])
      await kid.ok('POST /v1/gifts', { body: { to: bothered.kid.id, emote: 'hug' } });
    await ask(forgiven.kid, bothers.parent);
    await pause(mia, forgiven.kid, true, 'robot');

    const restored = await restoredCopy(world.db);
    world.clock.advance(HOUR);
    await pause(mia, forgiven.kid, true);
    await sign(world, forgiven.kid, false);
    expect((await end(bothered.kid, bothers.kid)).status).toBe(200);
    await pause(mia, bothers.kid, true, 'contact');
    await pause(mia, stranger.parent, true, 'takenOver');
    await newPassword(forgetful, 'a new pair of boots');
    // came after the backup, so nobody there knows this one
    const late = await family(world);
    await befriend(world, late.kid, calm.kid);
    await end(late.kid, calm.kid);

    const before = await whole(restored);
    const counted = await forget(world.db, restored, false);
    expect(await whole(restored)).toEqual(before);
    const done = await forget(world.db, restored, true);
    expect(done).toBe(counted);
    expect(done.replace(/\s+/g, ' ')).toContain(
      'Carried over: 4 pauses that began or changed, 2 that ended, 2 passwords, 3 phones logged out, 0 codes and links that are used up, 1 friendships that ended and 1 requests for one that are over.',
    );
    // what stands there now has already been carried over, and only numbers are ever printed
    const twice = (await forget(world.db, restored, true)).replace(/\s+/g, ' ');
    expect(twice).toContain(
      '0 pauses that began or changed, 0 that ended, 0 passwords, 0 phones logged out, 0 codes and links that are used up, 0 friend',
    );
    expect(`${done}${twice}`).not.toMatch(/[0-9a-f]{8}-|\$|undefined|contact|Zebra/);

    const everybody = [bothers, stranger, forgiven, calm].flatMap(({ parent, kid }) => [parent, kid]);
    const pauses = await pausesIn(restored, everybody);
    expect(pauses).toEqual(await pausesIn(world.db, everybody));
    expect(pauses.map((row) => row['paused_why'])).toEqual([
      ...['contact', 'contact', 'takenOver', 'takenOver'],
      ...[null, null, null, null],
    ]);

    const { again, same } = await reopen(restored);
    try {
      // the stranger is out, on the phones of the children, too, and the old password opens nothing
      for (const who of [stranger.parent, stranger.kid, forgetful])
        expect(await same(who).call('GET /v1/me')).toMatchObject({ status: 401, error: 'session' });
      expect(await logIn(again, stranger.parent, stranger.parent.password)).toMatchObject({ error: 'credentials' });
      expect(await logIn(again, forgetful, forgetful.password)).toMatchObject({ error: 'credentials' });
      expect((await logIn(again, forgetful, 'a new pair of boots')).status).toBe(200);
      // the others do not notice anything
      for (const who of [bothers.parent, bothers.kid, bothered.kid, calm.parent, calm.kid])
        expect((await same(who).call('GET /v1/me')).status).toBe(200);
      expect((await logIn(again, calm.parent, calm.parent.password)).status).toBe(200);
      expect(await same(bothers.kid).call('GET /v1/player')).toMatchObject({ error: 'suspended' });
      expect((await same(forgiven.kid).call('GET /v1/player')).status).toBe(200);

      expect(await seenBy(same(bothered.kid), bothers.kid)).toBeNull();
      expect(await seenBy(same(bothered.kid), calm.kid)).toBe('friend');
      expect(await friendshipOf(again, forgiven.kid, bothers.parent)).toEqual([]);
      expect((await same(bothered.kid).ok('GET /v1/gifts')).map(({ from }) => from.playerId)).toEqual([calm.kid.id]);
      // the support team still finds out who it was
      const ended = 'SELECT * FROM ended_friendships WHERE $1 IN (a_id, b_id)';
      const line = await world.db.query(ended, [bothers.kid.id]);
      expect(line).toEqual([expect.objectContaining({ ended_by: bothered.kid.id })]);
      expect(await restored.query(ended, [bothers.kid.id])).toEqual(line);
      expect(await restored.query(ended, [calm.kid.id])).toEqual([]);
    } finally {
      await again.close();
    }
  });

  it('opens no door a second time: a stolen phone, a code for one more grown-up, links in letters', async () => {
    const mia = await colleague(world, 'support');
    const [robbed, shut, careful, calm] = [
      await world.parent(),
      await family(world),
      await world.parent(),
      await family(world),
    ];
    const stolen = await logIn(world, robbed, robbed.password);
    expect(stolen.status).toBe(200);
    const [used, open] = [await shut.parent.invite(), await calm.parent.invite()];
    await careful.ok('POST /v1/auth/forgot', { body: { email: careful.email } });
    await world.settled();
    const token = world.token('reset', careful.email);

    const restored = await restoredCopy(world.db);
    world.clock.advance(MINUTE);
    const phones = await robbed.ok('GET /v1/sessions');
    const other = phones.find(({ current }) => !current)!;
    await robbed.ok('DELETE /v1/sessions/:id', { params: { id: other.id } });
    await pause(mia, shut.parent, true, 'contact');
    await careful.ok('POST /v1/auth/reset', { body: { token, password: 'a new pair of boots' } });
    // two phones, one of them with the old password. One code, one link
    expect((await forget(world.db, restored, true)).replace(/\s+/g, ' ')).toContain(
      '1 passwords, 2 phones logged out, 2 codes and links that are used up',
    );
    expect(await restored.query('SELECT 1 FROM sessions WHERE id = $1', [other.id])).toEqual([]);

    const { again, same } = await reopen(restored);
    try {
      expect((await same(robbed).ok('GET /v1/sessions')).map(({ current }) => current)).toEqual([true]);
      const reset = { token, password: 'the boots of a stranger' };
      expect(await again.phone().call('POST /v1/auth/reset', { body: reset })).toMatchObject({ error: 'token' });
      await expect(again.parent({ familyCode: used })).rejects.toThrow();
      // a code that nobody has used or taken back still works
      expect((await again.parent({ familyCode: open })).id).toBeTruthy();
    } finally {
      await again.close();
    }
  });

  it('is as silent about a danger as the live one, and knows who has paused somebody', async () => {
    const mia = await colleague(world, 'support');
    const { parent, kid } = await family(world);
    await pause(mia, kid, false, 'robot');
    const restored = await restoredCopy(world.db);
    world.clock.advance(HOUR);
    const tom = await colleague(world, 'support');
    await pause(mia, kid, false, 'danger');
    await pause(tom, parent, false, 'danger');
    await pause(tom, parent, false);
    await forget(world.db, restored, true);
    await forget(world.db, restored, true);
    const lines = 'SELECT at, action, target, detail, staff_id FROM audit WHERE target = ANY($1) ORDER BY id';
    const ids = [parent.id, kid.id];
    const live = await world.db.query<{ staff_id: string }>(lines, [ids]);
    expect(live).toHaveLength(4);
    // this backup does not know Tom yet
    expect(await restored.query(lines, [ids])).toEqual(
      live.map((line) => (line.staff_id === tom.id ? { ...line, staff_id: null } : line)),
    );
    expect(await wasPaused(restored, parent.id)).toBe(true);
    await restored.close();
  });

  it('clears the table at which somebody sat who was paused, and the question about it', async () => {
    const mia = await colleague(world, 'support');
    const { one, two } = await neighbours(world);
    const { id } = await nodded(world, one.kid, two.kid);
    const restored = await restoredCopy(world.db);
    await pause(mia, one.kid, false, 'app');
    await forget(world.db, restored, true);
    expect(await restored.query('SELECT status FROM trades WHERE id = $1', [id])).toEqual([{ status: 'cancelled' }]);
    expect(await two.parent.ok('GET /v1/approvals')).toEqual([]);
    const { again, same } = await reopen(restored);
    expect(await same(two.parent).ok('GET /v1/approvals')).toEqual([]);
    expect(await questionsOf(again, two.kid)).toEqual([]);
    await again.close();
  });

  it('is changed in nothing by a live database in which nothing has happened', async () => {
    const restored = await restoredCopy(world.db);
    const before = await whole(restored);
    const said = await forget(world.db, restored, true);
    expect(
      said
        .match(/\d+/g)!
        .slice(1)
        .every((n) => n === '0'),
    ).toBe(true);
    expect(await whole(restored)).toEqual(before);
    await restored.close();
  });
});
