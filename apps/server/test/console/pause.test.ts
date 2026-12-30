/** What a pause does besides closing doors: letters, locking out whoever got in, a whole family, and what others see. */
import type { PauseReason } from '@game/core';
import { PAUSE_REASONS } from '@game/core';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { accept, ask, befriend, confirmAddress, end, family, noticesOf, seenBy, sign } from '../friends/support.ts';
import type { LineWorld } from '../live-line/support.ts';
import { call, secondPhone, sitDown, startLineWorld } from '../live-line/support.ts';
import type { Phone } from '../support/phone.ts';
import type { Colleague } from '../support/staff.ts';
import { colleague } from '../support/staff.ts';
import { good, guests, neighbours, offer, shown, statusOf } from '../trades/support.ts';

let world: LineWorld;
let mia: Colleague;
beforeAll(async () => {
  world = await startLineWorld();
  mia = await colleague(world, 'support');
});
afterAll(() => world?.close());
beforeEach(async () => {
  await world.settled();
  world.mails.length = 0;
});

/** Never in a letter: it could say who has told us something. */
const REASON = 'Zebra crossing next door';
const params = ({ id }: Phone) => ({ params: { id } });
const pause = async (who: Phone, why: PauseReason = 'robot', whole = false) => {
  const request = { ...params(who), body: { suspended: true, reason: REASON, why } as const };
  const reply = whole
    ? await mia.phone.ok('POST /admin/api/players/:id/suspend-family', request)
    : await mia.phone.ok('POST /admin/api/players/:id/suspend', request);
  await world.settled();
  return reply;
};
const goOn = async (who: Phone, whole = false) => {
  const request = { ...params(who), body: { suspended: false, reason: REASON } as const };
  const reply = whole
    ? await mia.phone.ok('POST /admin/api/players/:id/suspend-family', request)
    : await mia.phone.ok('POST /admin/api/players/:id/suspend', request);
  await world.settled();
  return reply;
};
const lettersTo = ({ email }: Phone) => world.mails.filter((mail) => mail.to === email);
const isPaused = async (who: Phone): Promise<boolean> =>
  (await mia.phone.ok('GET /admin/api/players/:id', params(who))).suspended;
const linesOf = ({ id }: Phone) =>
  world.db.query<{ action: string; detail: Record<string, unknown> }>(
    "SELECT action, detail FROM audit WHERE target = $1 AND action <> 'player.view' ORDER BY id",
    [id],
  );

const confirmed = async (more = {}): Promise<Phone> => {
  const parent = await world.parent(more);
  await confirmAddress(world, parent);
  world.mails.length = 0;
  return parent;
};
/** A second grown-up in the family of the first one. */
async function partnerOf(parent: Phone, isConfirmed = true, more = {}): Promise<Phone> {
  const code = await parent.invite();
  const partner = await world.parent({ ...more, familyCode: code });
  if (isConfirmed) await confirmAddress(world, partner);
  await world.settled();
  world.mails.length = 0;
  return partner;
}
const logIn = async (phone: Phone, password = phone.password) => {
  const other = world.phone();
  const body = { email: phone.email, password, deviceId: other.deviceId, work: await other.work() };
  return other.call('POST /v1/auth/login', { body });
};

// ---------------------------------------------------------------- letters

describe('the letter about a pause', () => {
  const WHY = {
    robot: ['two thumbs', 'dos pulgares'],
    app: ['has changed the app', 'modifica la aplicación'],
    receipt: ['belongs to another purchase', 'es de otra compra'],
    contact: ['a contact with another family', 'un contacto con otra familia'],
    takenOver: ['somebody else was using this account', 'otra persona usaba esta cuenta'],
  } as const satisfies Record<Exclude<PauseReason, 'danger'>, readonly [string, string]>;

  it.each(['en', 'es'] as const)('says why, what still works and how to answer, in %s', async (locale) => {
    const parent = await confirmed({ locale, nickname: 'Sunny Otter' });
    const at = locale === 'en' ? 0 : 1;
    for (const why of PAUSE_REASONS) {
      world.mails.length = 0;
      const { letters } = await pause(parent, why);
      if (why === 'danger') {
        expect([letters, world.mails]).toEqual([0, []]);
        expect(await goOn(parent)).toEqual({ ok: true, letters: 0 });
        expect(world.mails).toEqual([]);
        continue;
      }
      expect([letters, world.mails.length]).toEqual([1, 1]);
      const [{ to, subject, text }] = world.mails as [(typeof world.mails)[0]];
      expect(to).toBe(parent.email);
      expect(subject).toMatch(locale === 'en' ? /^We have paused the account of / : /^Pusimos en pausa la cuenta de /);
      expect(text).toMatch(new RegExp(WHY[why][at]));
      expect(text).toContain(locale === 'en' ? 'within 14 days' : 'en un plazo de 14 días');
      expect(text).toContain(locale === 'en' ? 'download your data' : 'descargar tus datos');
      // only this reason, and never what the colleague has written
      for (const other of Object.keys(WHY) as Array<keyof typeof WHY>)
        if (other !== why) expect(text).not.toMatch(new RegExp(WHY[other][at]));
      expect(`${subject}${text}`).not.toMatch(/Zebra|undefined|\{|staff/);

      world.mails.length = 0;
      expect(await goOn(parent)).toEqual({ ok: true, letters: 1 });
      expect(world.mails[0]!.subject).toContain(locale === 'en' ? 'can play again' : 'puede volver a jugar');
      expect(world.mails[0]!.text).not.toContain('Zebra');
    }
  });

  it('goes to every grown-up with a confirmed address, in the own language, and names the child', async () => {
    const parent = await confirmed();
    const partner = await partnerOf(parent, true, { locale: 'es' });
    const kid = await world.kid(parent);
    world.mails.length = 0;
    expect(await pause(kid, 'contact')).toEqual({ ok: true, letters: 2 });
    expect(lettersTo(parent).map((m) => m.subject)).toEqual(['We have paused the account of Brave Marmot']);
    expect(lettersTo(partner)[0]!.subject).toMatch(/^Pusimos en pausa la cuenta de /);
    expect((await linesOf(kid)).at(-1)).toEqual({
      action: 'player.suspend',
      detail: { reason: REASON, why: 'contact', family: expect.any(String), letters: 2 },
    });
  });

  it('goes to nobody without a confirmed address, and the reply says so', async () => {
    const parent = await world.parent();
    const partner = await partnerOf(parent, false);
    world.mails.length = 0;
    expect(await pause(partner)).toEqual({ ok: true, letters: 0 });
    expect(world.mails).toEqual([]);
  });

  it('comes once when two colleagues press at the same moment, and nobody presses twice for nothing', async () => {
    const parent = await confirmed();
    const tom = await colleague(world, 'support');
    const body = { suspended: true, reason: REASON, why: 'app' } as const;
    const replies = await Promise.all(
      [mia, tom, mia].map(({ phone }) => phone.ok('POST /admin/api/players/:id/suspend', { ...params(parent), body })),
    );
    await world.settled();
    expect(replies.map((r) => r.letters).sort()).toEqual([0, 0, 1]);
    expect(lettersTo(parent)).toHaveLength(1);
    expect(await linesOf(parent)).toHaveLength(1);
    // another reason later on is no second pause: only the two worse ones count, see below
    expect(await pause(parent, 'contact')).toEqual({ ok: true, letters: 0 });
    expect(await linesOf(parent)).toHaveLength(1);
  });

  it('says that the others play on only when somebody does', async () => {
    const alone = await confirmed();
    await pause(alone);
    expect(lettersTo(alone)[0]!.text).not.toContain('plays on');
    const parent = await confirmed({ locale: 'es' });
    const kid = await world.kid(parent);
    await pause(kid);
    expect(lettersTo(parent)[0]!.text).toContain('El resto de la familia sigue jugando.');
    world.mails.length = 0;
    await pause(parent);
    expect(lettersTo(parent)[0]!.text).not.toContain('sigue jugando');
  });

  it('about the end comes only to whoever could read about the beginning', async () => {
    const parent = await confirmed();
    // paused before there were letters
    await world.db.query('UPDATE players SET suspended = TRUE, paused_at = 1 WHERE id = $1', [parent.id]);
    const seen = await mia.phone.ok('GET /admin/api/players/:id', params(parent));
    expect(seen.pause).toEqual({ at: 1 });
    expect(await goOn(parent)).toEqual({ ok: true, letters: 0 });
    expect(world.mails).toEqual([]);
    expect(await mia.phone.ok('GET /admin/api/players/:id', params(parent))).not.toHaveProperty('pause');
  });
});

// ---------------------------------------------------------------- somebody else got in

describe('when somebody else got into an account', () => {
  it('the password, every session and every code are gone, and only the mailbox opens the door again', async () => {
    const parent = await confirmed();
    const partner = await partnerOf(parent);
    const kid = await world.kid(parent);
    const stranger = await secondPhone(world, parent);
    const { code } = await stranger.ok('POST /v1/family/players/:id/pair-code', params(kid));
    const invitation = await stranger.invite();

    expect((await pause(parent, 'takenOver')).letters).toBe(2);
    expect(lettersTo(parent)[0]!.text).toContain('Choose "New password" in the game');
    expect(lettersTo(partner)[0]!.text).toContain('Sunny Otter can choose a new one');
    for (const phone of [parent, stranger]) {
      expect(await phone.call('GET /v1/me')).toMatchObject({ status: 401, error: 'session' });
      expect(await phone.call('GET /v1/account/export')).toMatchObject({ status: 401, error: 'session' });
    }
    expect(await logIn(parent)).toMatchObject({ status: 401, error: 'credentials' });
    expect(await logIn(parent, '')).not.toMatchObject({ status: 200 });
    const phone = world.phone();
    const pairing = { code, deviceId: phone.deviceId };
    expect(await phone.call('POST /v1/auth/pair', { body: pairing as never })).not.toMatchObject({ status: 200 });
    await expect(world.parent({ familyCode: invitation })).rejects.toThrow();
    // the other grown-up plays on. The phone of the child needs a new code: pause-doors.test.ts says why
    expect((await partner.call('GET /v1/player')).status).toBe(200);
    expect(await kid.call('GET /v1/player')).toMatchObject({ status: 401, error: 'session' });

    // whoever reads the mailbox comes in, and is still paused
    await world.phone().ok('POST /v1/auth/forgot', { body: { email: parent.email } });
    await world.settled();
    const password = 'a new pair of boots';
    await world.phone().ok('POST /v1/auth/reset', { body: { token: world.token('reset', parent.email), password } });
    expect(await logIn(parent)).toMatchObject({ error: 'credentials' });
    parent.password = password;
    const back = await secondPhone(world, parent);
    expect(await back.ok('GET /v1/me')).toMatchObject({ suspended: true });
    expect(await back.call('GET /v1/player')).toMatchObject({ error: 'suspended' });
    await goOn(parent);
    expect((await back.call('GET /v1/player')).status).toBe(200);
  });

  it('a code that was asked for just before the pause does not come after it', async () => {
    const parent = await confirmed();
    const kid = await world.kid(parent);
    const { families, players } = world.services;
    // the server knows this session already, and then the pause is quicker
    const { familyId } = await players.read(world.db, parent.id);
    const session = { playerId: parent.id, familyId } as Parameters<typeof families.invite>[0];
    await pause(parent, 'takenOver');
    await expect(families.invite(session)).rejects.toMatchObject({ code: 'suspended' });
    await expect(families.pairCode(session, kid.id)).rejects.toMatchObject({ code: 'suspended' });
    expect(await world.db.query('SELECT 1 FROM pair_codes WHERE family_id = $1', [familyId])).toEqual([]);
  });

  it('a child loses only its phones, and nobody has to choose a new password', async () => {
    const parent = await confirmed();
    const kid = await world.kid(parent);
    const sibling = await world.kid(parent);
    await pause(kid, 'takenOver');
    expect(lettersTo(parent)[0]!.text).toMatch(/connect the phone of .* again with a new code/);
    expect(await kid.call('GET /v1/me')).toMatchObject({ error: 'session' });
    expect((await sibling.call('GET /v1/player')).status).toBe(200);
    expect((await parent.call('GET /v1/player')).status).toBe(200);
    expect((await logIn(parent)).status).toBe(200);
  });

  it('a log-in that has just checked the old password comes too late, also with an old kind of hash', async () => {
    const { passwords } = world.services;
    for (const outdated of [false, true]) {
      const parent = await confirmed();
      const verify = passwords.verify.bind(passwords);
      // the pause happens while the server still thinks about the password
      passwords.verify = async (password, stored) => {
        const answer = await verify(password, stored);
        passwords.verify = verify;
        await pause(parent, 'takenOver');
        return { ...answer, outdated };
      };
      try {
        expect(await logIn(parent)).toMatchObject({ status: 401, error: 'credentials' });
      } finally {
        passwords.verify = verify;
      }
      expect(await logIn(parent)).toMatchObject({ status: 401, error: 'credentials' });
      const rows = await world.db.query('SELECT 1 FROM sessions WHERE player_id = $1', [parent.id]);
      expect(rows).toHaveLength(0);
    }
  });
});

// ---------------------------------------------------------------- it is worse than we thought

describe('somebody who is paused already, and then it is worse', () => {
  const pauseOf = async (who: Phone) => (await mia.phone.ok('GET /admin/api/players/:id', params(who))).pause;

  it('is logged out without playing again in between, with one letter about it', async () => {
    const parent = await confirmed();
    await pause(parent, 'robot');
    const { at } = (await pauseOf(parent))!;
    world.clock.advance(60_000);
    world.mails.length = 0;
    const tom = await colleague(world, 'support');
    const body = { suspended: true, reason: REASON, why: 'takenOver' } as const;
    const replies = await Promise.all(
      [mia, tom].map(({ phone }) => phone.ok('POST /admin/api/players/:id/suspend', { ...params(parent), body })),
    );
    await world.settled();
    expect(replies.map((r) => r.letters).sort()).toEqual([0, 1]);
    expect(lettersTo(parent)).toHaveLength(1);
    expect(lettersTo(parent)[0]!.text).toContain('somebody else was using this account');
    expect((await parent.call('GET /v1/account/export')).error).toBe('session');
    expect((await logIn(parent)).error).toBe('credentials');
    // still the same pause
    expect(await pauseOf(parent)).toEqual({ at, why: 'takenOver' });
    expect((await linesOf(parent)).map(({ detail }) => detail['why'])).toEqual(['robot', 'takenOver']);
    // and no way back to a reason that is less
    expect(await pause(parent, 'robot')).toEqual({ ok: true, letters: 0 });
    expect(await pauseOf(parent)).toEqual({ at, why: 'takenOver' });
  });

  it('a danger is silent from then on, and stays one when somebody got in as well', async () => {
    const parent = await confirmed();
    await pause(parent, 'contact');
    world.mails.length = 0;
    expect(await pause(parent, 'danger')).toEqual({ ok: true, letters: 0 });
    expect(await pauseOf(parent)).toMatchObject({ why: 'danger' });
    expect(await pause(parent, 'takenOver')).toEqual({ ok: true, letters: 0 });
    expect((await parent.call('GET /v1/me')).error).toBe('session');
    expect(await pauseOf(parent)).toMatchObject({ why: 'danger' });
    expect((await linesOf(parent)).at(-1)!.detail).toMatchObject({ why: 'danger', loggedOut: true, letters: 0 });
    expect(await goOn(parent)).toEqual({ ok: true, letters: 0 });
    expect(world.mails).toEqual([]);
  });

  it('holds for a whole family that was paused together', async () => {
    const parent = await confirmed();
    const kid = await world.kid(parent);
    await pause(kid, 'contact', true);
    world.mails.length = 0;
    expect(await pause(kid, 'takenOver', true)).toEqual({ ok: true, letters: 1 });
    expect(await pause(kid, 'takenOver', true)).toEqual({ ok: true, letters: 0 });
    for (const phone of [parent, kid]) {
      expect((await phone.call('GET /v1/me')).error).toBe('session');
      expect(await pauseOf(phone)).toMatchObject({ why: 'takenOver', family: true });
    }
    expect(await goOn(parent, true)).toEqual({ ok: true, letters: 1 });
    expect(await Promise.all([parent, kid].map(isPaused))).toEqual([false, false]);
  });
});

// ---------------------------------------------------------------- a whole family

describe('a pause for a whole family', () => {
  it('stops everybody at once: one letter for each grown-up, one line for each player, and back again', async () => {
    const parent = await confirmed();
    const partner = await partnerOf(parent, true, { locale: 'es' });
    const [kid, sibling] = [await world.kid(parent), await world.kid(parent)];
    const everybody = [parent, partner, kid, sibling];
    const code = await parent.invite();
    world.mails.length = 0;

    expect(await pause(kid, 'contact', true)).toEqual({ ok: true, letters: 2 });
    for (const phone of everybody) {
      expect(await phone.call('GET /v1/player')).toMatchObject({ status: 403, error: 'suspended' });
      expect(await linesOf(phone)).toEqual([
        {
          action: 'family.suspend',
          detail: { reason: REASON, why: 'contact', family: expect.any(String), letters: 2 },
        },
      ]);
    }
    expect(world.mails).toHaveLength(2);
    expect(lettersTo(parent)[0]!.subject).toMatch(/^We have paused your .* family$/);
    expect(lettersTo(parent)[0]!.text).not.toContain('plays on');
    expect(lettersTo(partner)[0]!.subject).toMatch(/^Pusimos en pausa las cuentas de tu familia de /);
    // nobody comes in through the back door
    await expect(world.parent({ familyCode: code })).rejects.toThrow();
    const seen = await mia.phone.ok('GET /admin/api/players/:id', params(parent));
    expect([seen.household, seen.pause]).toEqual([
      { players: 4, playing: 0, paused: true },
      { at: world.clock.now(), why: 'contact', family: true },
    ]);
    expect(await pause(sibling, 'robot', true)).toEqual({ ok: true, letters: 0 });

    world.mails.length = 0;
    expect(await goOn(sibling, true)).toEqual({ ok: true, letters: 2 });
    expect(world.mails.map((m) => m.subject).sort()).toEqual([
      expect.stringMatching(/^Tu familia de .* puede volver a jugar$/),
      expect.stringMatching(/^Your .* family can play again$/),
    ]);
    for (const phone of everybody) expect((await phone.call('GET /v1/player')).status).toBe(200);
    expect(await goOn(parent, true)).toEqual({ ok: true, letters: 0 });
    expect(await linesOf(kid)).toHaveLength(2);
  });

  it('leaves whoever was paused alone before, and lets one of them go on alone', async () => {
    const parent = await confirmed();
    const [kid, sibling] = [await world.kid(parent), await world.kid(parent)];
    await pause(kid, 'robot');
    world.clock.advance(1_000);
    await pause(parent, 'contact', true);
    const seen = await mia.phone.ok('GET /admin/api/players/:id', params(kid));
    expect(seen.pause).toEqual({ at: world.clock.now() - 1_000, why: 'robot' });
    expect(await linesOf(kid)).toHaveLength(1);
    // one of them is let go alone, the others wait for the end of the big one
    await goOn(sibling);
    expect(await Promise.all([parent, kid, sibling].map(isPaused))).toEqual([true, true, false]);
    await goOn(sibling, true);
    expect(await Promise.all([parent, kid, sibling].map(isPaused))).toEqual([false, true, false]);
    await goOn(kid);
    expect(await isPaused(kid)).toBe(false);
  });

  it('says at the end who stays paused, but never of somebody who was paused in silence', async () => {
    const parent = await confirmed();
    const [kid, sibling] = [
      await world.kid(parent, { nickname: 'Brave Marmot' }),
      await world.kid(parent, { nickname: 'Sunny Otter' }),
    ];
    await pause(kid, 'robot');
    await pause(sibling, 'danger');
    await pause(parent, 'contact', true);
    world.mails.length = 0;
    expect(await goOn(parent, true)).toEqual({ ok: true, letters: 1 });
    const { text } = lettersTo(parent)[0]!;
    expect(text).toContain('Only the account of Brave Marmot stays paused');
    expect(text).not.toContain('Sunny Otter');
  });

  it('locks out every phone when somebody got in, also of whoever was paused before', async () => {
    const parent = await confirmed();
    const partner = await partnerOf(parent);
    const kid = await world.kid(parent);
    await pause(partner);
    await pause(kid, 'takenOver', true);
    for (const phone of [parent, partner, kid]) expect((await phone.call('GET /v1/me')).error).toBe('session');
    for (const phone of [parent, partner]) expect((await logIn(phone)).error).toBe('credentials');
  });

  it('for a danger writes to nobody, at the beginning and at the end', async () => {
    const parent = await confirmed();
    const kid = await world.kid(parent);
    expect(await pause(kid, 'danger', true)).toEqual({ ok: true, letters: 0 });
    expect(await goOn(kid, true)).toEqual({ ok: true, letters: 0 });
    expect(world.mails).toEqual([]);
  });
});

// ---------------------------------------------------------------- what a paused grown-up sees

describe('a grown-up who is paused', () => {
  it('sees and ends only the own phones, and not when the others were here last', async () => {
    const parent = await confirmed();
    const partner = await partnerOf(parent);
    const kid = await world.kid(parent);
    const theirs = (await parent.ok('GET /v1/sessions')).find((s) => s.playerId === kid.id)!;
    await pause(parent);
    const phones = await parent.ok('GET /v1/sessions');
    expect(phones.map((s) => s.playerId)).toEqual([parent.id]);
    const revoke = (id: string) => parent.call('DELETE /v1/sessions/:id', { params: { id } });
    expect(await revoke(theirs.id)).toMatchObject({ status: 404 });
    expect((await kid.call('GET /v1/me')).status).toBe(200);
    const { members } = (await parent.ok('GET /v1/me')).family;
    expect(members.filter((m) => m.lastDay).map((m) => m.playerId)).toEqual([parent.id]);
    // for the other one nothing is different
    expect((await partner.ok('GET /v1/sessions')).length).toBe(3);
    expect((await partner.ok('GET /v1/me')).family.members.every((m) => m.lastDay)).toBe(true);
  });

  it('exports only the own part while another grown-up can do the rest, and everything when nobody else can', async () => {
    const parent = await confirmed();
    const partner = await partnerOf(parent);
    const kid = await world.kid(parent);
    type File = {
      players: Array<{ playerId: string }>;
      devices: Array<{ playerId: string }>;
      family: { lastDay?: string; members: Array<{ lastDay?: string }> };
      onlyYou?: string;
    };
    const fileOf = async (phone: Phone) => (await phone.ok('GET /v1/account/export')) as unknown as File;
    await pause(parent);
    const own = await fileOf(parent);
    expect(own.players.map((p) => p.playerId)).toEqual([parent.id]);
    expect(own.devices.map((d) => d.playerId)).toEqual([parent.id]);
    expect(own.family.lastDay).toBeUndefined();
    expect(own.family.members.filter((m) => m.lastDay)).toEqual([]);
    expect(own.onlyYou).toContain('only your own part');
    expect(JSON.stringify(own.players)).not.toContain(kid.id);
    expect(new Set((await fileOf(partner)).players.map((p) => p.playerId))).toEqual(new Set([partner.id, kid.id]));
    // nobody else can do it now
    await pause(partner);
    const whole = await fileOf(parent);
    expect(new Set(whole.players.map((p) => p.playerId))).toEqual(new Set([parent.id, kid.id]));
    expect(new Set(whole.devices.map((d) => d.playerId))).toEqual(new Set([parent.id, partner.id, kid.id]));
    expect(whole.onlyYou).toBeUndefined();
  });

  it('comes in by no other door: not with a code of just before, and with no child that is made in this moment', async () => {
    const parent = await confirmed();
    const kid = await world.kid(parent);
    const invitation = await parent.invite();
    const { code } = await parent.ok('POST /v1/family/players/:id/pair-code', params(kid));
    // the pause of a child leaves the codes of its family alone
    const sibling = await world.kid(parent);
    const { familyId } = await world.services.players.read(world.db, parent.id);
    const codes = () => world.db.query('SELECT 1 FROM pair_codes WHERE family_id = $1', [familyId]);
    const before = (await codes()).length;
    await pause(sibling);
    expect(await codes()).toHaveLength(before);

    await pause(parent, 'danger');
    expect(await codes()).toEqual([]);
    await expect(world.parent({ familyCode: invitation })).rejects.toThrow();
    const phone = world.phone();
    const pairing = { code, deviceId: phone.deviceId };
    expect(await phone.call('POST /v1/auth/pair', { body: pairing as never })).not.toMatchObject({ status: 200 });
    const { families } = world.services;
    const session = { playerId: parent.id, familyId } as Parameters<typeof families.addKid>[0];
    const child = { nickname: 'Brave Marmot', ageBand: 'kid', consentVersion: 'x' } as Parameters<
      typeof families.addKid
    >[1];
    await expect(families.addKid(session, child)).rejects.toMatchObject({ code: 'suspended' });
  });

  it('does not get more out of a pause for the whole family when somebody could be in danger', async () => {
    const parent = await confirmed();
    const partner = await partnerOf(parent);
    const kid = await world.kid(parent);
    await pause(kid, 'danger', true);
    for (const phone of [parent, partner]) {
      const file = (await phone.ok('GET /v1/account/export')) as unknown as {
        players: Array<{ playerId: string }>;
        devices: Array<{ playerId: string }>;
      };
      expect(file.players.map((p) => p.playerId)).toEqual([phone.id]);
      expect(file.devices.map((d) => d.playerId)).toEqual([phone.id]);
      const body = { password: phone.password };
      expect(await phone.call('DELETE /v1/family/players/:id', { ...params(kid), body })).toMatchObject({
        error: 'suspended',
      });
    }
  });

  it('deletes a child only when no other grown-up can decide about it', async () => {
    const parent = await confirmed();
    const partner = await partnerOf(parent);
    const kid = await world.kid(parent);
    const remove = () =>
      parent.call('DELETE /v1/family/players/:id', { ...params(kid), body: { password: parent.password } });
    await pause(parent);
    expect(await remove()).toMatchObject({ status: 403, error: 'suspended' });
    expect((await kid.call('GET /v1/me')).status).toBe(200);
    await pause(partner);
    expect((await remove()).status).toBe(200);
    expect((await kid.call('GET /v1/me')).error).toBe('session');
  });
});

// ---------------------------------------------------------------- the export

describe('the export', () => {
  type Player = {
    playerId: string;
    pausedAt?: string;
    pausedWhy?: string;
    support: { waiting: unknown[]; done: Array<{ action: string; reason: string | null }>; looked: unknown[] };
    endedFriends: unknown[];
  };
  const fileOf = async (phone: Phone) =>
    (await phone.ok('GET /v1/account/export')) as unknown as { about: string; players: Player[] };

  const partOf = async (reader: Phone, who: Phone): Promise<Player> =>
    (await fileOf(reader)).players.find((p) => p.playerId === who.id)!;

  /** What a reader can compare: every name, and how many there are of everything. Not when, who and how much. */
  const shape = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(shape)
      : value && typeof value === 'object'
        ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)]))
        : typeof value;
  const THREE = ['robot', 'contact', 'danger'] as const;

  it('says the same about a paused child, whatever the reason is: neither why nor that we have looked, but whom to ask', async () => {
    const files = [];
    for (const why of THREE) {
      const parent = await confirmed();
      // the file goes by when somebody came, and then by their number
      world.clock.advance(1);
      const kid = await world.kid(parent);
      const stranger = await world.parent();
      await befriend(world, kid, stranger);
      await end(kid, stranger);
      await mia.phone.ok('GET /admin/api/players/:id', params(kid));
      const before = await partOf(parent, kid);
      expect([before.support.looked.length, before.endedFriends]).toEqual([
        1,
        [{ since: '2027-03-10', until: '2027-03-10' }],
      ]);
      await pause(kid, why);
      const during = await fileOf(parent);
      const part = during.players.find((p) => p.playerId === kid.id)!;
      expect(part.pausedWhy).toContain('Write to us');
      expect(part.support).toEqual({
        waiting: [],
        done: [{ at: expect.any(String), action: 'player.suspend', reason: null }],
        looked: [],
      });
      expect(part.endedFriends).toEqual([]);
      await goOn(kid);
      const after = await fileOf(parent);
      expect((await partOf(parent, kid)).support).toMatchObject({
        done: [
          { action: 'player.suspend', reason: null },
          { action: 'player.resume', reason: null },
        ],
        looked: [],
      });
      expect(JSON.stringify([during.players, after.players])).not.toMatch(/Zebra|robot|danger/);
      files.push([during, after]);
    }
    for (const file of files) expect(shape(file)).toEqual(shape(files[0]));
  });

  it('and about a paused grown-up, while the other one decides', async () => {
    const files = [];
    for (const why of THREE) {
      const parent = await confirmed();
      const partner = await partnerOf(parent);
      world.clock.advance(1);
      await world.kid(parent);
      await pause(parent, why);
      files.push([await fileOf(parent), await fileOf(partner)]);
      await goOn(parent);
      files.at(-1)!.push(await fileOf(parent), await fileOf(partner));
    }
    for (const file of files) expect(shape(file)).toEqual(shape(files[0]));
    // the first lines are the same for everybody, also where nobody was ever paused, so they tell nothing about a family
    const { about } = await fileOf(await confirmed());
    expect(about).toContain('after a pause of an account nothing stands here about its reason');
    for (const file of files.flat()) expect(file.about).toBe(about);
  });

  it.each(['robot', 'danger'] as const)('keeps silent when the one who was paused has left: %s', async (why) => {
    const parent = await confirmed();
    const [kid, sibling] = [await world.kid(parent), await world.kid(parent)];
    await mia.phone.ok('GET /admin/api/players/:id', params(sibling));
    const looked = async () => (await partOf(parent, sibling)).support.looked.length;
    expect(await looked()).toBe(1);
    await pause(kid, why);
    expect(await looked()).toBe(0);
    await parent.ok('DELETE /v1/family/players/:id', { ...params(kid), body: { password: parent.password } });
    expect(await looked()).toBe(0);
  });
});

// ---------------------------------------------------------------- a friendship that has ended

describe('a friendship that has ended', () => {
  const friendsOf = async (who: Phone) => (await mia.phone.ok('GET /admin/api/players/:id', params(who))).friends;
  const kept = () => world.db.query('SELECT * FROM ended_friendships');

  it('leaves a line for us and for nobody else, also when a grown-up ends it for a child', async () => {
    const [ours, theirs] = [await family(world), await family(world)];
    await befriend(world, ours.kid, theirs.kid);
    const since = world.clock.now();
    world.clock.advance(60_000);
    expect((await end(ours.parent, theirs.kid, { player: ours.kid.id })).status).toBe(200);
    const [line] = await friendsOf(theirs.kid);
    expect(line).toEqual({
      playerId: ours.kid.id,
      nickname: 'Brave Marmot',
      status: 'ended',
      since,
      ended: { at: since + 60_000, by: { playerId: ours.parent.id, nickname: 'Sunny Otter' } },
    });
    // no phone hears of it, and the export says neither with whom nor who has ended it
    for (const phone of [ours.kid, theirs.kid]) expect(await phone.ok('GET /v1/friends')).toHaveLength(1);
    const file = JSON.stringify(await theirs.parent.ok('GET /v1/account/export'));
    for (const { id } of [ours.kid, ours.parent]) expect(file).not.toContain(id);
  });

  it('is not remembered when it was only a question, and is there again for every time', async () => {
    const [ours, theirs] = [await family(world), await family(world)];
    const before = (await kept()).length;
    await ask(ours.kid, theirs.kid);
    await sign(world, ours.kid);
    await end(theirs.kid, ours.kid);
    expect(await kept()).toHaveLength(before);
    for (let i = 0; i < 2; i++) {
      await befriend(world, ours.kid, theirs.kid);
      world.clock.advance(1_000);
      await end(theirs.kid, ours.kid);
    }
    expect((await friendsOf(ours.kid)).map((f) => f.status)).toEqual(['ended', 'ended']);
    // friends once more: that comes first
    await befriend(world, ours.kid, theirs.kid);
    expect((await friendsOf(ours.kid)).map((f) => f.status)).toEqual(['friend', 'ended', 'ended']);
  });

  it('goes with either of the two, and a grown-up who has gone leaves no name', async () => {
    const [ours, theirs] = [await family(world), await family(world)];
    const partner = await partnerOf(ours.parent);
    await befriend(world, ours.kid, theirs.kid);
    await end(partner, theirs.kid, { player: ours.kid.id });
    await world.db.tx(async (t) => {
      const { familyId } = await world.services.players.read(t, partner.id);
      await world.services.farewell.eraseMember(t, { playerId: partner.id, familyId });
    });
    expect((await friendsOf(theirs.kid))[0]!.ended).toEqual({ at: expect.any(Number) });
    const [params, body] = [{ id: ours.kid.id }, { password: ours.parent.password }];
    await ours.parent.ok('DELETE /v1/family/players/:id', { params, body });
    expect(await friendsOf(theirs.kid)).toEqual([]);
  });
});

// ---------------------------------------------------------------- the others

describe('for everybody else somebody who is paused is only not here at the moment', () => {
  /** No word of a pause in anything that this phone can read. */
  const hearsNothing = async (phone: Phone): Promise<void> => {
    const all = [
      await phone.ok('GET /v1/friends'),
      await phone.ok('GET /v1/trades'),
      await phone.ok('GET /v1/gifts'),
      await phone.ok('GET /v1/me'),
    ];
    expect(JSON.stringify(all)).not.toMatch(/suspend|pause/i);
  };

  it('trades that wait go home, with the word for every trade that did not happen', async () => {
    const { one, two } = await neighbours(world);
    const { id } = await shown(world, one.kid, two.kid);
    const heard = await noticesOf(world, () => pause(two.kid, 'contact'));
    expect(heard).toContainEqual({ topic: 'trade', players: [one.kid.id, two.kid.id] });
    expect(await statusOf(id, one.kid)).toBe('cancelled');
    const [again] = await guests(world, one.kid, 'soxolo');
    expect(await offer(one.kid, two.kid, again!)).toMatchObject({ status: 409, error: 'notReady' });
    await hearsNothing(one.kid);
    await goOn(two.kid);
    expect(await statusOf(id, one.kid, two.kid)).toBe('cancelled');
    await good(offer(one.kid, two.kid, again!));
  });

  it('a gift on its way is not to be seen, and is there again afterwards', async () => {
    const { one, two } = await neighbours(world);
    const parcel = { to: one.kid.id, emote: 'hug' } as const;
    await two.kid.ok('POST /v1/gifts', { body: parcel });
    const [gift] = await one.kid.ok('GET /v1/gifts');
    const heard = await noticesOf(world, () => pause(two.parent, 'contact', true));
    expect(heard).toContainEqual({ topic: 'gift', players: [one.kid.id] });
    expect(await one.kid.ok('GET /v1/gifts')).toEqual([]);
    const open = () => one.kid.call('POST /v1/gifts/:id/open', { params: { id: gift!.id } });
    expect(await open()).toMatchObject({ status: 404, error: 'notFound' });
    expect(await one.kid.call('POST /v1/gifts', { body: { ...parcel, to: two.kid.id } })).toMatchObject({
      error: 'notReady',
    });
    await hearsNothing(one.kid);
    await goOn(two.parent, true);
    expect(await one.kid.ok('GET /v1/gifts')).toEqual([gift]);
    expect((await open()).status).toBe(200);
  });

  it('a request disappears and comes back, and only phones that have seen it hear of it', async () => {
    const [ours, theirs] = [await family(world), await family(world)];
    await ask(ours.kid, theirs.kid);
    // nobody has signed: the other side sees nothing, so it must not hear anything either
    const silent = await noticesOf(world, () => pause(ours.kid));
    expect(JSON.stringify(silent)).not.toContain(theirs.kid.id);
    await goOn(ours.kid);
    await sign(world, ours.kid);
    expect(await seenBy(theirs.kid, ours.kid)).toBe('incoming');
    const heard = await noticesOf(world, () => pause(ours.kid));
    expect(heard).toContainEqual({ topic: 'friend', players: [theirs.kid.id] });
    expect(await seenBy(theirs.kid, ours.kid)).toBeNull();
    expect((await accept(theirs.kid, ours.kid)).error).toBe('notFound');
    await hearsNothing(theirs.kid);
    await goOn(ours.kid);
    expect(await seenBy(theirs.kid, ours.kid)).toBe('incoming');
    // a question to the grown-up of the other family disappears in the same way
    await accept(theirs.kid, ours.kid);
    expect(await theirs.parent.ok('GET /v1/approvals')).toHaveLength(1);
    const told = await noticesOf(world, () => pause(ours.kid));
    expect(told.some((n) => 'topic' in n && n.topic === 'approval')).toBe(true);
    expect(await theirs.parent.ok('GET /v1/approvals')).toEqual([]);
  });

  it('a code leads nowhere, as if nobody had it', async () => {
    const [stranger, { parent, kid }] = [await world.parent(), await family(world)];
    const { friendCode: code } = await kid.ok('GET /v1/me');
    await pause(parent, 'contact', true);
    const wrong = await stranger.call('POST /v1/friends', { body: { code: 'ZZZZ-ZZZZ' } });
    const right = await stranger.call('POST /v1/friends', { body: { code } });
    expect([right.status, right.error, right.body]).toEqual([wrong.status, wrong.error, wrong.body]);
  });

  it('a chair at the table of the family is empty, and nobody gets in again', async () => {
    const { one, two } = await neighbours(world);
    const [host, other] = [await call(world, one.kid), await call(world, two.kid)];
    const code = await sitDown(host, other);
    const heard = host.mark();
    await pause(two.parent, 'contact', true);
    expect(await other.end()).toBe(1008);
    const { members } = await host.next('party', (p) => p.members.length === 1);
    expect(members[0]!.playerId).toBe(one.kid.id);
    expect(JSON.stringify(heard())).not.toMatch(/suspend|pause/i);
    // a third one of that family who plays on another phone meets nobody here either
    expect(await two.kid.call('GET /v1/friends')).toMatchObject({ error: 'suspended' });
    expect(code).toMatch(/\w/);
    await host.hangUp();
  });
});
