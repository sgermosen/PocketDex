/**
 * What a parent can do with nothing but a mail program: take back the yes for a child, and leave. So this asks who gets
 * which letter, what its link can do and what not, and what happens when two people act at the same moment.
 */
import { DAY, HOUR } from '@game/core';
import { createTranslator } from '@game/i18n';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Mail } from '../../src/adapters.ts';
import type { Tx } from '../../src/db/index.ts';
import { LINK_TEXTS } from '../../src/routes/link-texts.ts';
import { CONSENT_VERSIONS } from '../../src/services/consent-versions.ts';
import { confirmAddress } from '../friends/support.ts';
import type { Answer, Phone } from '../support/phone.ts';
import { untilOthersWait, watchCircles, whileChanging } from '../support/waiting.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld({
    env: {
      EMAIL_VERIFICATION: 'required',
      OPERATOR_NAME: 'Ada Otter',
      OPERATOR_ADDRESS: 'Calle 5 #12, 68000 Oaxaca',
      OPERATOR_PHONE: '+1 555 0100',
      PRIVACY_EMAIL: 'privacy@mirabrilla.test',
    },
  });
});
afterAll(() => world?.close());

const DEAD = { status: 400, error: 'token' };

const remind = () => world.services.consents.remind();
const letters = (who: Phone) => world.mails.filter((mail) => mail.to === who.email);
const subjects = (who: Phone) => letters(who).map((mail) => mail.subject);
/** Without the breaks of the lines. */
const flat = (mail: Mail | undefined) => mail!.text.replace(/\s+/g, ' ');
const dayOf = (at: number, locale: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(at);

/** A grown-up who has confirmed the address. */
async function reader(more: Parameters<World['parent']>[0] = {}): Promise<Phone> {
  const parent = await world.parent(more);
  await confirmAddress(world, parent);
  return parent;
}
/** A grown-up and a child. The yes for it is said in this moment. */
async function family(locale = 'en'): Promise<{ parent: Phone; kid: Phone }> {
  const parent = await reader({ locale });
  return { parent, kid: await world.kid(parent) };
}
const invitedBy = async (parent: Phone) => ({ familyCode: (await parent.ok('POST /v1/family/invite')).code });
const familyOf = async (who: Phone): Promise<string> => (await who.ok('GET /v1/me')).family.id;
const playersOf = async (who: Phone) => (await who.ok('GET /v1/me')).family.members.map((m) => m.playerId);

/** The 14 days of this grown-up are over at once. */
async function gone(who: Phone): Promise<void> {
  await world.db.query('UPDATE accounts SET delete_after = $2 WHERE player_id = $1', [who.id, world.clock.now()]);
  await world.services.farewell.deleteDue();
}

/** Waits a day, and comes back with the secret of the second letter. */
async function secondLetter(who: Phone): Promise<string> {
  world.clock.advance(DAY);
  await remind();
  await world.settled();
  return world.token('consent', who.email);
}
// as from a computer that knows nothing of the game
const look = (token: string) => world.phone().call('POST /v1/auth/consent', { body: { token } });
const takeBack = (token: string) => world.phone().call('POST /v1/auth/consent/take-back', { body: { token } });
const askToLeave = (email: string) => world.phone().call('POST /v1/auth/leave-link', { body: { email } });
const leave = (token: string) => world.phone().call('POST /v1/auth/leave', { body: { token } });
async function linkToLeave(who: Phone): Promise<string> {
  expect(await askToLeave(who.email)).toMatchObject({ status: 200 });
  await world.settled();
  return world.token('leave', who.email);
}
const remove = (who: Phone, kid: Phone) =>
  who.call('DELETE /v1/family/players/:id', { params: { id: kid.id }, body: { password: who.password } });

/** All of `work` arrives while somebody else holds the family, and then goes on at the same moment. */
async function atOnce<T>(familyId: string, work: Array<() => Promise<Answer<T>>>): Promise<Array<Answer<T>>> {
  let answers: Array<Answer<T>> = [];
  const held = ['SELECT 1 FROM families WHERE id = $1 FOR UPDATE', [familyId]] as [string, string[]];
  await whileChanging(
    world.db,
    held,
    async () => {
      answers = await Promise.all(work.map((one) => one()));
    },
    work.length,
  );
  return answers;
}

/**
 * `work` comes while a transaction holds what `hold` has locked, and `rest` runs when it waits. Comes back with how often
 * the two stood in each other's way.
 */
async function inTheMiddleOf(
  hold: (t: Tx) => Promise<unknown>,
  rest: (t: Tx) => Promise<unknown>,
  work: () => Promise<unknown>,
): Promise<number> {
  const circles = watchCircles(world.db);
  let begins = (): void => {};
  const isHeld = new Promise<void>((resolve) => {
    begins = resolve;
  });
  const first = world.db.tx(async (t) => {
    await hold(t);
    begins();
    await untilOthersWait(world.db, t);
    await rest(t);
  });
  await Promise.race([isHeld, first]);
  await Promise.all([first, work()]);
  await world.settled();
  return circles();
}

describe('the second letter to a parent', () => {
  it.each([
    [
      'en',
      'You said yes for Brave Marmot',
      (day: string) => `On ${day} you allowed us to store the game of Brave Marmot.`,
      '/consent/',
    ],
    [
      'es',
      'Dijiste que sí para Marmota Valiente',
      (day: string) => `El ${day} nos permitiste guardar la partida de Marmota Valiente.`,
      '/es/consent/',
    ],
  ])('comes a day after the yes and not a moment before, and only once: %s', async (locale, subject, words, text) => {
    const { parent } = await family(locale);
    const at = world.clock.now();
    const before = letters(parent).length;
    world.clock.advance(DAY - 1);
    await remind();
    await world.settled();
    expect(letters(parent)).toHaveLength(before);
    world.clock.advance(1);
    // several servers look at the same moment
    await Promise.all([remind(), remind(), remind()]);
    await world.settled();
    expect(letters(parent)).toHaveLength(before + 1);
    const letter = letters(parent).at(-1)!;
    expect(letter.subject).toBe(subject);
    expect(flat(letter)).toContain(words(dayOf(at, locale)));
    expect(flat(letter)).toContain('Ada Otter, Calle 5 #12, 68000 Oaxaca, +1 555 0100, privacy@mirabrilla.test');
    expect(letter.text).toContain(`${text}${CONSENT_VERSIONS[0]}\n`);
    expect(world.token('consent', parent.email)).toBeTruthy();
    for (const days of [1, 365]) {
      world.clock.advance(days * DAY);
      await remind();
    }
    await world.settled();
    expect(letters(parent)).toHaveLength(before + 1);
  });

  it('speaks of every child for itself, and the export says when it was written', async () => {
    const { parent, kid } = await family();
    const sister = await world.kid(parent, { nickname: 'Merry Kite' });
    world.clock.advance(HOUR);
    const late = await world.kid(parent, { nickname: 'Sunny Otter' });
    world.clock.advance(DAY - HOUR);
    await remind();
    await world.settled();
    // each has a link of its own, and one does not end the other
    const links = letters(parent)
      .slice(-2)
      .map((mail) => /#([\w-]{40,})/.exec(mail.text)![1]!);
    const names = await Promise.all(links.map(async (token) => (await look(token)).body.nickname));
    expect(subjects(parent).slice(-2)).toEqual(names.map((name) => `You said yes for ${name}`));
    expect(names.sort()).toEqual(['Brave Marmot', 'Merry Kite']);
    const { players } = (await parent.ok('GET /v1/account/export')) as {
      players: Array<{ playerId: string; consents: Array<{ secondLetterAt: string | null }> }>;
    };
    const told = (child: Phone) =>
      players.find(({ playerId }) => playerId === child.id)!.consents.map(({ secondLetterAt }) => secondLetterAt);
    const now = new Date(world.clock.now()).toISOString();
    expect([kid, sister, late].map(told)).toEqual([[now], [now], [null]]);
  });

  it('is not written for a child that is gone by then, also when it goes while the job is on its way', async () => {
    const [{ parent, kid }, other] = [await family(), await family()];
    expect(await remove(parent, kid)).toMatchObject({ status: 200 });
    world.clock.advance(DAY);
    await whileChanging(
      world.db,
      [
        `WITH held AS (SELECT id FROM families WHERE id = $2 FOR UPDATE)
         DELETE FROM players WHERE id = $1 AND family_id IN (SELECT id FROM held) AND set_config('game.erase', 'on', TRUE) = 'on'`,
        [other.kid.id, await familyOf(other.parent)],
      ],
      remind,
    );
    await world.settled();
    for (const who of [parent, other.parent])
      expect(subjects(who).filter((subject) => subject.startsWith('You said yes'))).toEqual([]);
  });

  it('waits for a family that is leaving in this moment: the two never stand in the way of each other', async () => {
    const { parent } = await family();
    const id = await familyOf(parent);
    world.clock.advance(DAY);
    const circles = await inTheMiddleOf(
      async (t) => {
        await t.query('SELECT 1 FROM families WHERE id = $1 FOR UPDATE', [id]);
        await t.query('SELECT 1 FROM players WHERE family_id = $1 ORDER BY id FOR UPDATE', [id]);
      },
      (t) => world.services.farewell.eraseFamily(t, id),
      remind,
    );
    expect(circles).toBe(0);
    expect(subjects(parent).filter((subject) => subject.startsWith('You said yes'))).toEqual([]);
  });

  it('waits for a child that asks its grown-ups something in this moment, and then both letters are written', async () => {
    const { parent, kid } = await family();
    const id = await familyOf(parent);
    world.clock.advance(DAY);
    const { approvals, players } = world.services;
    const circles = await inTheMiddleOf(
      async (t) => {
        await approvals.hold(t, id);
        await players.lockOne(t, kid.id);
      },
      async (t) =>
        approvals.ask(t, {
          kid: await players.lockOne(t, kid.id),
          kind: 'friend',
          subject: '00000000-0000-4000-8000-000000000079',
        }),
      remind,
    );
    expect(circles).toBe(0);
    expect(subjects(parent).slice(-2).sort()).toEqual([
      'Brave Marmot is asking for your yes or no',
      'You said yes for Brave Marmot',
    ]);
  });

  it('goes to the grown-ups who are left when the one who said yes has gone, and does not say that it was them', async () => {
    const { parent } = await family();
    const at = world.clock.now();
    const partner = await reader({ locale: 'es', ...(await invitedBy(parent)) });
    const newcomer = await world.parent(await invitedBy(parent));
    await gone(parent);
    const token = await secondLetter(partner);
    const letter = letters(partner).at(-1);
    expect(letter!.subject).toBe('El sí para Marmota Valiente');
    expect(flat(letter)).toContain(
      'La persona adulta que nos permitió guardar la partida de Marmota Valiente ya no está en tu familia. Ahora decides tú.',
    );
    expect(await look(token)).toMatchObject({ body: { nickname: 'Marmota Valiente', at, yours: false } });
    // nobody has confirmed this address, and there we have promised to be quiet
    expect(letters(newcomer)).toHaveLength(1);
  });

  it('waits until somebody can read it, and keeps nobody else waiting', async () => {
    const { parent } = await family();
    const newcomer = await world.parent(await invitedBy(parent));
    await gone(parent);
    const next = await family();
    await secondLetter(next.parent);
    expect(subjects(next.parent)).toContain('You said yes for Brave Marmot');
    expect(letters(newcomer)).toHaveLength(1);
    await confirmAddress(world, newcomer);
    await remind();
    await world.settled();
    expect(subjects(newcomer).at(-1)).toBe('The yes for Brave Marmot');
  });

  it('is written for two hundred in one run, the oldest first, so that no other letter has to wait behind them', async () => {
    const { base, players } = world.services;
    const parent = await reader();
    const familyId = await familyOf(parent);
    const count = 203;
    await base.db.tx(async (t) => {
      for (let i = 0; i < count; i++) {
        const profile = { nickname: 'Merry Kite', ageBand: 'kid' as const };
        const { id } = await players.create(t, { familyId, role: 'kid', profile });
        await t.query('INSERT INTO consents (player_id, version, given_by, at) VALUES ($1, $2, $3, $4)', [
          id,
          CONSENT_VERSIONS[0],
          parent.id,
          world.clock.now() - i,
        ]);
      }
    });
    world.clock.advance(DAY);
    expect(await remind()).toBe('200 second letters about a yes');
    const waiting = await world.db.query<{ at: number }>(
      'SELECT c.at FROM consents c JOIN players p ON p.id = c.player_id WHERE p.family_id = $1 AND c.told_at IS NULL ORDER BY c.at',
      [familyId],
    );
    expect(waiting.map(({ at }) => at)).toEqual([2, 1, 0].map((i) => world.clock.now() - DAY - i));
    expect(await remind()).toBe('3 second letters about a yes');
    await world.settled();
  });

  it('does not wait for a family whose letter cannot be written today, and the job says so', async () => {
    const [stuck, next] = [await family(), await family()];
    const write = (value: string) =>
      world.db.query('UPDATE accounts SET email_enc = $2 WHERE player_id = $1', [stuck.parent.id, value]);
    const [row] = await world.db.query<{ email_enc: string }>('SELECT email_enc FROM accounts WHERE player_id = $1', [
      stuck.parent.id,
    ]);
    await write(row!.email_enc.replace(/^[^.]+/, 'd20000101'));
    world.clock.advance(DAY);
    await expect(remind()).rejects.toThrow('No data key');
    await write(row!.email_enc);
    await world.settled();
    expect(subjects(next.parent)).toContain('You said yes for Brave Marmot');
    expect(subjects(stuck.parent)).not.toContain('You said yes for Brave Marmot');
    await remind();
    await world.settled();
    expect(subjects(stuck.parent)).toContain('You said yes for Brave Marmot');
  });
});

describe('taking back a yes', () => {
  it('begins with a look that says which child, which day and whose yes, and changes nothing', async () => {
    const { parent, kid } = await family('es');
    const at = world.clock.now();
    const token = await secondLetter(parent);
    for (let i = 0; i < 2; i++) {
      const answer = await look(token);
      expect(answer).toMatchObject({ status: 200, body: { nickname: 'Marmota Valiente', at, yours: true } });
      expect(Object.keys(answer.body).sort()).toEqual(['at', 'nickname', 'yours']);
    }
    expect((await kid.call('GET /v1/me')).status).toBe(200);
  });

  it('deletes the profile of this child at once and leaves everybody else alone, without another letter', async () => {
    const { parent, kid } = await family();
    const token = await secondLetter(parent);
    const sister = await world.kid(parent);
    const stranger = await family();
    const before = world.mails.length;
    expect(await takeBack(token)).toMatchObject({ status: 200, body: { ok: true } });
    expect(await kid.call('GET /v1/me')).toMatchObject({ status: 401, error: 'session' });
    for (const table of ['consents', 'ledger', 'sessions', 'pair_codes'])
      expect(await world.db.query(`SELECT 1 FROM ${table} WHERE player_id = $1`, [kid.id]), table).toEqual([]);
    expect((await playersOf(parent)).sort()).toEqual([parent.id, sister.id].sort());
    expect((await stranger.kid.call('GET /v1/me')).status).toBe(200);
    // whoever opens the letter again or taps twice hears that it is done
    for (const answer of [await look(token), await takeBack(token)]) expect(answer).toMatchObject(DEAD);
    await world.settled();
    expect(world.mails).toHaveLength(before);
  });

  it('of a parent who has gone is told to all who could have done it, but not to the one who did', async () => {
    const { parent } = await family();
    const partner = await reader(await invitedBy(parent));
    const third = await reader({ locale: 'es', ...(await invitedBy(parent)) });
    const newcomer = await world.parent(await invitedBy(parent));
    await gone(parent);
    const token = await secondLetter(partner);
    expect(await takeBack(token)).toMatchObject({ status: 200 });
    await world.settled();
    expect(subjects(third).at(-1)).toBe('El perfil de Marmota Valiente está borrado');
    expect(subjects(partner).at(-1)).toBe('The yes for Brave Marmot');
    expect(letters(newcomer)).toHaveLength(1);
    expect(await look(world.token('consent', third.email))).toMatchObject(DEAD);
  });

  it('works for thirty days', async () => {
    const { parent, kid } = await family();
    const token = await secondLetter(parent);
    world.clock.advance(30 * DAY - 1);
    expect((await look(token)).status).toBe(200);
    world.clock.advance(1);
    for (const answer of [await look(token), await takeBack(token)]) expect(answer).toMatchObject(DEAD);
    expect((await playersOf(parent)).sort()).toEqual([parent.id, kid.id].sort());
  });

  it('works for a parent who answers our letter later: the next one goes to the address of the account', async () => {
    const { parent, kid } = await family();
    const partner = await reader(await invitedBy(parent));
    const again = (address: string) => world.services.consents.writeAgain(address);
    const old = await secondLetter(parent);
    world.clock.advance(30 * DAY);
    expect(await look(old)).toMatchObject(DEAD);
    // somebody else in the family said this yes, and nobody has the other addresses
    for (const address of [partner.email, 'nobody@example.com', '%', '']) expect(await again(address)).toBe(0);
    const before = letters(parent).length;
    expect(await again(` ${parent.email.toUpperCase()}`)).toBe(1);
    await Promise.all([remind(), remind()]);
    await world.settled();
    expect(subjects(parent).slice(before)).toEqual(['You said yes for Brave Marmot']);
    expect(await takeBack(world.token('consent', parent.email))).toMatchObject({ status: 200 });
    expect(await playersOf(parent)).not.toContain(kid.id);
    expect(await again(parent.email)).toBe(0);
  });

  it('is all that this link can do, and no other link can do it', async () => {
    const { parent, kid } = await family();
    const verify = world.token('verify', parent.email);
    const consent = await secondLetter(parent);
    const goodbye = await linkToLeave(parent);
    await parent.ok('POST /v1/auth/forgot', { body: { email: parent.email } });
    await world.settled();
    const reset = world.token('reset', parent.email);
    for (const wrong of [verify, goodbye, reset, consent.slice(0, -1), `${consent}A`, 'A'.repeat(43)])
      for (const answer of [await look(wrong), await takeBack(wrong)]) expect(answer).toMatchObject(DEAD);
    for (const wrong of [consent, verify, reset]) expect(await leave(wrong)).toMatchObject(DEAD);
    for (const wrong of [consent, goodbye]) {
      const body = { token: wrong, password: 'a new pair of boots' };
      expect(await world.phone().call('POST /v1/auth/reset', { body })).toMatchObject(DEAD);
      expect(await world.phone().call('POST /v1/auth/verify-email', { body: { token: wrong } })).toMatchObject(DEAD);
    }
    for (const body of [{}, { token: 7 }, { token: 'short' }, { token: consent, playerId: kid.id }])
      for (const path of ['consent', 'consent/take-back', 'leave'])
        expect(await world.phone().send('POST', `/v1/auth/${path}`, body)).toMatchObject({ error: 'invalid' });
    expect(await parent.ok('GET /v1/me')).not.toHaveProperty('deleteAfter');
    expect((await playersOf(parent)).sort()).toEqual([parent.id, kid.id].sort());
  });

  it('never reaches a child of another family, whatever stands in the database', async () => {
    const [mine, theirs] = [await family(), await family()];
    const token = await secondLetter(mine.parent);
    await world.db.query("UPDATE email_tokens SET about = $2 WHERE player_id = $1 AND purpose = 'consent'", [
      mine.parent.id,
      theirs.kid.id,
    ]);
    for (const answer of [await look(token), await takeBack(token)]) expect(answer).toMatchObject(DEAD);
    expect((await theirs.kid.call('GET /v1/me')).status).toBe(200);
  });

  it('happens once when two people tap in the same moment', async () => {
    const { parent } = await family();
    const token = await secondLetter(parent);
    const answers = await atOnce(await familyOf(parent), [() => takeBack(token), () => takeBack(token)]);
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 400]);
    expect(answers.find(({ status }) => status === 400)).toMatchObject(DEAD);
    expect(await playersOf(parent)).toEqual([parent.id]);
  });

  it('and deleting the child in the app in the same moment do not trip over each other', async () => {
    const { parent, kid } = await family();
    const token = await secondLetter(parent);
    const [byLink, inApp] = await atOnce<unknown>(await familyOf(parent), [
      () => takeBack(token),
      () => remove(parent, kid),
    ]);
    // one of them does it, and the other one hears that nobody is there any more
    if (inApp!.status === 200) expect(byLink).toMatchObject(DEAD);
    else expect([byLink!.status, inApp!.status]).toEqual([200, 404]);
    await world.settled();
    expect(subjects(parent).filter((subject) => subject === 'The profile of Brave Marmot is deleted')).toHaveLength(
      inApp!.status === 200 ? 1 : 0,
    );
    expect(await playersOf(parent)).toEqual([parent.id]);
  });
});

describe('deleting a child in the app', () => {
  it('is told to the parent who said yes for this child, whoever of the two did it', async () => {
    for (const who of ['the same', 'the other'] as const) {
      const { parent, kid } = await family('es');
      const partner = await reader(await invitedBy(parent));
      const before = letters(partner).length;
      expect(await remove(who === 'the same' ? parent : partner, kid)).toMatchObject({ status: 200 });
      await world.settled();
      const letter = letters(parent).at(-1);
      expect(letter!.subject).toBe('El perfil de Marmota Valiente está borrado');
      expect(flat(letter)).toContain(
        `El ${dayOf(world.clock.now(), 'es')}, un adulto de tu familia borró el perfil de Marmota Valiente`,
      );
      expect(letters(partner)).toHaveLength(before);
    }
  });

  it('is told to those who are left when the parent who said yes has gone', async () => {
    const { parent, kid } = await family();
    const [partner, third] = [await reader(await invitedBy(parent)), await reader(await invitedBy(parent))];
    const newcomer = await world.parent(await invitedBy(parent));
    await gone(parent);
    expect(await remove(partner, kid)).toMatchObject({ status: 200 });
    await world.settled();
    for (const who of [partner, third]) expect(subjects(who).at(-1)).toBe('The profile of Brave Marmot is deleted');
    expect(letters(newcomer)).toHaveLength(1);
  });

  it('needs a confirmed address, like adding one: somebody who only has an invitation cannot do it', async () => {
    const { parent, kid } = await family();
    const newcomer = await world.parent(await invitedBy(parent));
    await world.settled();
    const before = world.mails.length;
    expect(await remove(newcomer, kid)).toMatchObject({ status: 403, error: 'emailUnverified' });
    expect((await kid.call('GET /v1/me')).status).toBe(200);
    await world.settled();
    expect(world.mails).toHaveLength(before);
    // nobody loses a right by that: the link in the first letter is one tap away, and leaving needs no confirmed address
    expect(await newcomer.call('DELETE /v1/account', { body: { password: newcomer.password } })).toMatchObject({
      status: 200,
    });
    await confirmAddress(world, newcomer);
    expect(await remove(newcomer, kid)).toMatchObject({ status: 200 });
  });
});

describe('leaving with nothing but a mail program', () => {
  it.each(['en', 'es'] as const)('a letter comes only to an address that has an account: %s', async (locale) => {
    const parent = await reader({ locale });
    const before = world.mails.length;
    const [known, unknown] = [await askToLeave(parent.email), await askToLeave('nobody.at.all@example.com')];
    expect([known.status, known.body]).toEqual([200, { ok: true }]);
    expect([unknown.status, unknown.body]).toEqual([known.status, known.body]);
    await world.settled();
    expect(world.mails).toHaveLength(before + 1);
    const letter = letters(parent).at(-1);
    expect(letter!.text).toContain(`/link/leave#${world.token('leave', parent.email)}`);
    // the letter names the button as the page does
    expect(flat(letter)).toContain(`“${LINK_TEXTS[locale].leave.sure.erase}”`);
    expect(await parent.ok('GET /v1/me')).not.toHaveProperty('deleteAfter');
  });

  it('is the same as in the app: fourteen days, the same letter, and then everything is gone', async () => {
    const { parent, kid } = await family();
    const familyId = await familyOf(parent);
    const token = await linkToLeave(parent);
    const deleteAfter = world.clock.now() + 14 * DAY;
    expect(await leave(token)).toMatchObject({ status: 200, body: { deleteAfter } });
    expect((await parent.ok('GET /v1/me')).deleteAfter).toBe(deleteAfter);
    // the same link again, some hours later: the same day, and no second letter
    world.clock.advance(5 * HOUR);
    expect(await leave(token)).toMatchObject({ status: 200, body: { deleteAfter } });
    await world.settled();
    const about = subjects(parent).filter((subject) => subject.includes('will be deleted'));
    expect(about).toEqual([`Your family account will be deleted on ${dayOf(deleteAfter, 'en')}`]);
    world.clock.set(deleteAfter);
    await world.services.farewell.deleteDue();
    await world.settled();
    expect(await world.db.query('SELECT 1 FROM families WHERE id = $1', [familyId])).toEqual([]);
    expect(await kid.call('GET /v1/me')).toMatchObject({ status: 401, error: 'session' });
    expect(subjects(parent).at(-1)).toBe('Everything is deleted');
    expect(await leave(token)).toMatchObject(DEAD);
  });

  it('of one of two grown-ups leaves the others where they are', async () => {
    const { parent, kid } = await family();
    const partner = await reader(await invitedBy(parent));
    expect(await leave(await linkToLeave(parent))).toMatchObject({ status: 200 });
    await world.settled();
    expect(subjects(parent).at(-1)).toMatch(/^Your access will be deleted on/);
    world.clock.advance(14 * DAY);
    await world.services.farewell.deleteDue();
    expect((await playersOf(partner)).sort()).toEqual([partner.id, kid.id].sort());
  });

  it('also works for somebody whom the support team has paused', async () => {
    const parent = await reader();
    await world.db.query('UPDATE players SET suspended = TRUE WHERE id = $1', [parent.id]);
    expect(await leave(await linkToLeave(parent))).toMatchObject({ status: 200 });
  });

  it('works without a confirmed address, does not confirm it, and keeps the day that the letter names', async () => {
    const parent = await world.parent();
    world.clock.advance(5 * DAY);
    expect(await leave(await linkToLeave(parent))).toMatchObject({ status: 200 });
    const left = () =>
      world.db.query('SELECT verified_at FROM accounts WHERE player_id = $1', [parent.id]) as Promise<object[]>;
    expect(await left()).toEqual([{ verified_at: null }]);
    world.clock.advance(14 * DAY - 1);
    await world.services.farewell.forgetUnconfirmed();
    await world.services.farewell.deleteDue();
    expect(await left()).toHaveLength(1);
    world.clock.advance(1);
    await world.services.farewell.deleteDue();
    expect(await left()).toEqual([]);
  });

  it('is over with a word in the app: the old link does nothing any more', async () => {
    const parent = await reader();
    const token = await linkToLeave(parent);
    await leave(token);
    await parent.ok('POST /v1/account/keep');
    expect(await leave(token)).toMatchObject(DEAD);
    expect(await parent.ok('GET /v1/me')).not.toHaveProperty('deleteAfter');
    // and in the very same moment: the word is just being written while the link is opened
    const again = await linkToLeave(parent);
    await leave(again);
    let answer: Answer<unknown> | undefined;
    await whileChanging(
      world.db,
      [
        `WITH ended AS (DELETE FROM email_tokens WHERE player_id = $1 AND purpose = 'leave')
         UPDATE accounts SET delete_after = NULL WHERE player_id = $1`,
        [parent.id],
      ],
      async () => {
        answer = await leave(again);
      },
    );
    expect(answer).toMatchObject(DEAD);
    expect(await parent.ok('GET /v1/me')).not.toHaveProperty('deleteAfter');
  });

  it('works for a day, and only with the newest letter', async () => {
    const parent = await reader();
    const first = await linkToLeave(parent);
    const second = await linkToLeave(parent);
    expect(await leave(first)).toMatchObject(DEAD);
    world.clock.advance(DAY - 1);
    const late = await linkToLeave(parent);
    expect(await leave(second)).toMatchObject(DEAD);
    world.clock.advance(DAY);
    expect(await leave(late)).toMatchObject(DEAD);
    expect(await parent.ok('GET /v1/me')).not.toHaveProperty('deleteAfter');
  });

  it.each([
    ['leave', 'POST /v1/auth/leave-link'],
    ['reset', 'POST /v1/auth/forgot'],
  ] as const)(
    'works only with the newest letter, also when two are written in the same moment: %s',
    async (kind, route) => {
      const parent = await reader();
      let older = '';
      await inTheMiddleOf(
        async (t) => {
          older = (await world.services.accounts.link(t, kind, parent.id, HOUR)).split('#')[1]!;
        },
        async () => {},
        () => world.phone().ok(route, { body: { email: parent.email } }),
      );
      const password = 'a new pair of boots';
      const use = (token: string): Promise<Answer<unknown>> =>
        kind === 'leave' ? leave(token) : world.phone().call('POST /v1/auth/reset', { body: { token, password } });
      expect(await use(older)).toMatchObject(DEAD);
      expect(await use(world.token(kind, parent.email))).toMatchObject({ status: 200 });
    },
  );

  it('a new password and another letter for it in the same moment never stand in the way of each other', async () => {
    const parent = await reader();
    await parent.ok('POST /v1/auth/forgot', { body: { email: parent.email } });
    await world.settled();
    const body = { token: world.token('reset', parent.email), password: 'a new pair of boots' };
    let answer: Answer<unknown> | undefined;
    const circles = await inTheMiddleOf(
      (t) => t.query('SELECT 1 FROM accounts WHERE player_id = $1 FOR NO KEY UPDATE', [parent.id]),
      (t) => world.services.accounts.link(t, 'reset', parent.id, HOUR),
      async () => {
        answer = await world.phone().call('POST /v1/auth/reset', { body });
      },
    );
    expect(circles).toBe(0);
    // the newer letter counts, and the old password still works
    expect(answer).toMatchObject(DEAD);
    expect(await parent.call('DELETE /v1/account', { body: { password: parent.password } })).toMatchObject({
      status: 200,
    });
  });

  it('is written down once when somebody taps twice in the same moment', async () => {
    const parent = await reader();
    const token = await linkToLeave(parent);
    const answers = await atOnce(await familyOf(parent), [() => leave(token), () => leave(token)]);
    const deleteAfter = world.clock.now() + 14 * DAY;
    for (const answer of answers) expect(answer).toMatchObject({ status: 200, body: { deleteAfter } });
    await world.settled();
    expect(subjects(parent).filter((subject) => subject.includes('will be deleted'))).toHaveLength(1);
  });

  it('of both grown-ups in the same moment tells the second one that the family goes along', async () => {
    const { parent } = await family();
    const partner = await reader(await invitedBy(parent));
    const links = [await linkToLeave(parent), await linkToLeave(partner)];
    const answers = await atOnce(
      await familyOf(parent),
      links.map((token) => () => leave(token)),
    );
    for (const answer of answers) expect(answer).toMatchObject({ status: 200 });
    await world.settled();
    const about = [parent, partner].map((who) =>
      subjects(who)
        .at(-1)!
        .replace(/ will be.*/, ''),
    );
    expect(about.sort()).toEqual(['Your access', 'Your family account']);
  });
});

describe('the pages behind the letters', () => {
  it.each(['en', 'es'] as const)('name buttons and places as the letters and the app do: %s', async (language) => {
    const t = createTranslator(language);
    const { consent, leave } = LINK_TEXTS[language];
    // the letter says: open the button and choose “Delete”
    for (const button of [consent.yours.takeBack, consent.theirs.takeBack, consent.sure.erase])
      expect(button.toLowerCase()).toContain(language === 'en' ? 'delete' : 'borrar');
    for (const words of [leave.sure.keep, leave.kept.text, leave.done.text])
      expect(words).toContain(t('account.manage.keep'));
    expect(consent.old).toContain(
      [t('shell.tabs.family'), t('parents.title'), t('parents.door.account.title')].join(' → '),
    );
  });
});

describe('the log', () => {
  it('knows no link, no address and no name of all this', () => {
    const lines = world.log.join('\n');
    const secrets = world.mails.flatMap((mail) => [...mail.text.matchAll(/#([\w-]{40,})/g)].map(([, token]) => token!));
    expect(secrets.length).toBeGreaterThan(20);
    for (const word of [...secrets, ...world.mails.map((mail) => mail.to), 'Marmot', 'Marmota'])
      expect(lines.includes(word), word).toBe(false);
    expect(world.log.filter((line) => line.includes('"level":50'))).toEqual([]);
  });
});
