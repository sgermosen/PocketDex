import type { ChangeKidRequest, Command, SafetySettings } from '@game/core';
import { DAY, DEFAULT_AVATAR } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { confirmAddress } from '../friends/support.ts';
import { secondPhone } from '../live-line/support.ts';
import { duringChange } from '../support/during.ts';
import type { Phone } from '../support/phone.ts';
import { colleague } from '../support/staff.ts';
import type { World } from '../support/world.ts';
import { child, person, startWorld } from '../support/world.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

describe("children's phones", () => {
  it('join with a code that works once', async () => {
    const parent = await world.parent();
    const member = await parent.ok('POST /v1/family/kids', {
      body: { ...child(), nickname: 'Swift Otter', ageBand: 'little' },
    });
    expect(member).toMatchObject({ role: 'kid', nickname: 'Swift Otter', ageBand: 'little' });
    const { code, expiresAt } = await parent.ok('POST /v1/family/players/:id/pair-code', {
      params: { id: member.playerId },
    });
    expect(expiresAt).toBe(world.clock.now() + 10 * 60_000);

    const phone = world.phone('android');
    // typed by a child: small letters, with a gap
    const body = { code: `${code.slice(0, 4)} ${code.slice(4)}`.toLowerCase(), deviceId: phone.deviceId };
    phone.session = await phone.ok('POST /v1/auth/pair', { body });
    expect(phone.session).toMatchObject({ playerId: member.playerId, role: 'kid' });
    expect(await world.phone().call('POST /v1/auth/pair', { body })).toMatchObject({ status: 403, error: 'code' });

    const me = await phone.ok('GET /v1/me');
    expect(me.family.members.map((m) => m.role)).toEqual(['adult', 'kid']);
    expect(me.emailVerified).toBe(true);
    const { state } = await phone.ok('GET /v1/player');
    expect(state.profile.ageBand).toBe('little');
  });

  it('cannot use a code that is older than ten minutes or was replaced', async () => {
    const parent = await world.parent();
    const { playerId: id } = await parent.ok('POST /v1/family/kids', { body: child() });
    const first = await parent.ok('POST /v1/family/players/:id/pair-code', { params: { id } });
    const second = await parent.ok('POST /v1/family/players/:id/pair-code', { params: { id } });
    const pair = (code: string) =>
      world.phone().call('POST /v1/auth/pair', { body: { code, deviceId: world.phone().deviceId } });
    expect(await pair(first.code)).toMatchObject({ error: 'code' });
    world.clock.advance(10 * 60_000);
    expect(await pair(second.code)).toMatchObject({ error: 'code' });
  });

  it('get no code for somebody who is deleted in the same second, and nothing breaks', async () => {
    // the child alone or the whole family: both lock the family first (services/farewell.ts)
    for (const whom of ['players WHERE id = $1 AND family_id', 'families WHERE id']) {
      const erase = `WITH home AS (
          SELECT f.id FROM families f JOIN players p ON p.family_id = f.id WHERE p.id = $1 FOR UPDATE OF f
        ) DELETE FROM ${whom} IN (SELECT id FROM home) AND set_config('game.erase', 'on', TRUE) = 'on'`;
      const parent = await world.parent();
      const { playerId: id } = await parent.ok('POST /v1/family/kids', { body: child() });
      await world.settled();
      await duringChange(world.db, [erase, [id]], async () => {
        const { status } = await parent.call('POST /v1/family/players/:id/pair-code', { params: { id } });
        // in memory the family is gone before the question arrives, and its phones are signed out
        expect([401, 404]).toContain(status);
      });
    }
  });

  it('get no rights of grown-ups', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    const refusals = await Promise.all([
      kid.call('POST /v1/family/kids', { body: child() }),
      kid.call('POST /v1/family/invite', { body: { password: parent.password } }),
      kid.call('PATCH /v1/family', { body: { name: 'Mine' } }),
      kid.call('PUT /v1/family/players/:id/safety', { params: { id: kid.id }, body: { radiusM: 2000 } }),
      kid.call('PATCH /v1/family/players/:id', { params: { id: kid.id }, body: { ageBand: 'tween' } }),
      kid.call('GET /v1/family/players/:id/safety', { params: { id: parent.id } }),
      kid.call('GET /v1/family/report'),
      kid.call('GET /v1/account/export'),
      kid.call('DELETE /v1/account', { body: { password: parent.password } }),
      kid.call('GET /v1/shop/orders'),
    ]);
    for (const answer of refusals) expect(answer).toMatchObject({ status: 403, error: 'parentOnly' });
    expect((await kid.ok('GET /v1/family/players/:id/safety', { params: { id: kid.id } })).radiusM).toBeGreaterThan(0);
  });

  it('are at most eight', async () => {
    const parent = await world.parent();
    for (let i = 0; i < 8; i++) await parent.ok('POST /v1/family/kids', { body: child() });
    expect(await parent.call('POST /v1/family/kids', { body: child() })).toMatchObject({
      status: 409,
      error: 'familyFull',
    });
  });

  it('get their place only with a name from our list', async () => {
    const parent = await world.parent();
    expect(await parent.call('POST /v1/family/kids', { body: { ...child(), nickname: 'Emma' } })).toMatchObject({
      status: 400,
      error: 'invalid',
    });
  });
});

describe('second grown-up', () => {
  it('joins the family with an invitation and an own account', async () => {
    const parent = await world.parent();
    await parent.ok('PATCH /v1/family', { body: { name: 'The Lanterns' } });
    const code = await parent.invite();
    const partner = await world.parent({ familyCode: code, nickname: 'Quiet Teapot' });
    const { family, me } = await partner.ok('GET /v1/me');
    expect(family.name).toBe('The Lanterns');
    expect(me.role).toBe('adult');
    expect(family.members.map((m) => m.playerId).sort()).toEqual([parent.id, partner.id].sort());

    const third = world.phone();
    const body = {
      ...person(),
      email: 'third@example.com',
      password: 'a good long password',
      work: await third.work(),
      deviceId: third.deviceId,
      familyCode: code,
    };
    expect(await third.call('POST /v1/auth/register', { body })).toMatchObject({ status: 403, error: 'code' });
  });

  it('is only invited by somebody who knows the password, and a wrong one harms no invitation', async () => {
    const parent = await world.parent();
    const invite = (body?: unknown) => parent.send('POST', '/v1/family/invite', body);
    const codes = () =>
      world.db.query<{ code_hash: string }>(
        'SELECT code_hash FROM pair_codes c JOIN players p USING (family_id) WHERE p.id = $1',
        [parent.id],
      );
    for (const body of [undefined, {}, { password: '' }, { password: null }])
      expect(await invite(body)).toMatchObject({ status: 400, error: 'invalid' });
    expect(await invite({ password: 'whoever finds this phone' })).toMatchObject({ status: 401, error: 'credentials' });
    expect(await codes()).toEqual([]);

    const code = await parent.invite();
    const before = await codes();
    expect(before).toHaveLength(1);
    expect(await invite({ password: 'whoever finds this phone' })).toMatchObject({ status: 401, error: 'credentials' });
    expect(await codes()).toEqual(before);
    const partner = await world.parent({ familyCode: code });
    expect((await partner.ok('GET /v1/me')).family.members).toHaveLength(2);
  });

  it('brings nothing for anybody, neither for who invites nor for who comes', async () => {
    const parent = await world.parent();
    const things = async (p: Phone) => {
      const { wallet, bag, wardrobe, xp } = (await p.ok('GET /v1/player')).state;
      return { wallet, bag, wardrobe, xp };
    };
    const before = await things(parent);
    const code = await parent.invite();
    const partner = await world.parent({ familyCode: code });
    expect(await things(parent)).toEqual(before);
    expect(await things(partner)).toEqual(before);
  });

  it('cannot come in with a code for a child, and a child not with an invitation', async () => {
    const parent = await world.parent();
    const { playerId } = await parent.ok('POST /v1/family/kids', { body: child() });
    const forKid = await parent.ok('POST /v1/family/players/:id/pair-code', { params: { id: playerId } });
    const phone = world.phone();
    const body = {
      ...person(),
      email: 'partner@example.com',
      password: 'a good long password',
      work: await phone.work(),
      deviceId: phone.deviceId,
      familyCode: forKid.code,
    };
    expect(await phone.call('POST /v1/auth/register', { body })).toMatchObject({ status: 403, error: 'code' });
    const forAdult = await parent.invite();
    expect(
      await phone.call('POST /v1/auth/pair', { body: { code: forAdult, deviceId: phone.deviceId } }),
    ).toMatchObject({ status: 403, error: 'code' });
  });
});

/** An invitation is made in a minute, also by somebody who has only borrowed the phone. */
describe('a grown-up who has just come in', () => {
  let strict: World;
  beforeAll(async () => {
    strict = await startWorld({ env: { EMAIL_VERIFICATION: 'required' } });
  });
  afterAll(() => strict?.close());

  const invitedBy = async (parent: Phone) => ({ familyCode: await parent.invite() });
  async function confirmed(more: Parameters<World['parent']>[0] = {}): Promise<Phone> {
    const parent = await strict.parent(more);
    await confirmAddress(strict, parent);
    return parent;
  }

  it('is named in a letter to every other grown-up, each in the own language', async () => {
    const mum = await confirmed();
    const grandma = await confirmed({ ...(await invitedBy(mum)), locale: 'es' });
    // nobody has confirmed this address, and we have promised not to write to it again
    const uncle = await strict.parent(await invitedBy(mum));
    await strict.settled();
    strict.mails.length = 0;

    const dad = await strict.parent({ ...(await invitedBy(mum)), nickname: 'Quiet Teapot' });
    await strict.settled();
    const letterTo = (who: Phone) => strict.mails.filter(({ to }) => to === who.email);
    expect(letterTo(uncle)).toEqual([]);
    expect(letterTo(mum)).toHaveLength(1);
    expect(letterTo(mum)[0]).toMatchObject({
      subject: 'One more grown-up in your Mirabrilla family',
      text: expect.stringContaining('Quiet Teapot'),
    });
    expect(letterTo(grandma)).toHaveLength(1);
    expect(letterTo(grandma)[0]!.subject).toBe('Un adulto más en tu familia de Mirabrilla');
    // the invented name in the words of the reader, and never the address of the new one
    expect(letterTo(grandma)[0]!.text).not.toContain('Quiet Teapot');
    expect(JSON.stringify([letterTo(mum), letterTo(grandma)])).not.toContain(dad.email);
    // the new one gets the letter that everybody gets
    expect(letterTo(dad).map(({ subject }) => subject)).toEqual(["Your yes or no for your child's game"]);
  });

  it('reads whose family it is as soon as the address is confirmed: somebody else may have typed it', async () => {
    const stranger = await confirmed({ nickname: 'Quiet Teapot' });
    const letterTo = async (who: Phone) => {
      await strict.settled();
      return strict.mails.filter(({ to }) => to === who.email).map(({ subject, text }) => ({ subject, text }));
    };
    // with the link of the first letter, and only one more, however often somebody taps
    const partner = await strict.parent({ ...(await invitedBy(stranger)), locale: 'es' });
    await Promise.all([1, 2, 3].map(() => confirmAddress(strict, partner)));
    await confirmAddress(strict, partner);
    expect((await letterTo(partner)).map(({ subject }) => subject)).toEqual([
      expect.stringContaining('sí o'),
      'Ahora eres parte de una familia de Mirabrilla',
    ]);

    // whoever knows nothing of all this tries to register, and then takes the way that our letter names
    const victim = await strict.parent(await invitedBy(stranger));
    await expect(strict.parent({ email: victim.email })).rejects.toThrow('emailTaken');
    const known = (await letterTo(victim)).at(-1)!;
    expect(known.subject).toBe('You already have a Mirabrilla account');
    expect(known.text).toContain('Quiet Teapot');
    expect(known.text).toContain('do not add a child there');
    await victim.ok('POST /v1/auth/forgot', { body: { email: victim.email } });
    await strict.settled();
    const body = { token: strict.token('reset', victim.email), password: 'a new pair of boots' };
    await victim.ok('POST /v1/auth/reset', { body });
    const { subject, text } = (await letterTo(victim)).at(-1)!;
    expect(subject).toBe('You are part of a Mirabrilla family now');
    expect(text).toContain('Quiet Teapot');
    expect(text).toContain('can open their game on another phone');
    // the next new password is nothing special
    await victim.ok('POST /v1/auth/forgot', { body: { email: victim.email } });
    await strict.settled();
    const before = strict.mails.length;
    await victim.ok('POST /v1/auth/reset', { body: { ...body, token: strict.token('reset', victim.email) } });
    await strict.settled();
    expect(strict.mails).toHaveLength(before);

    // nobody has invited the first one, and an own family needs no such words
    const alone = await confirmed();
    await expect(strict.parent({ email: alone.email })).rejects.toThrow('emailTaken');
    expect((await letterTo(alone)).map(({ subject }) => subject)).toEqual([
      "Your yes or no for your child's game",
      'You already have a Mirabrilla account',
    ]);
    expect((await letterTo(alone)).at(-1)!.text).not.toContain('together with');
  });

  it('is warned before the address is confirmed, whatever letter does it, and reads no name until then', async () => {
    const warning = /invited you into a family that is already here/;
    const last = async (who: Phone) => {
      await strict.settled();
      const { text } = strict.mails.findLast(({ to }) => to === who.email)!;
      return { text: text.replace(/\s+/g, ' '), isMarked: /#[\w-]{40,}\.invited\s/.test(text) };
    };
    const forgot = async (who: Phone) => {
      await who.ok('POST /v1/auth/forgot', { body: { email: who.email } });
      return last(who);
    };
    const stranger = await strict.parent({ nickname: 'Quiet Teapot' });
    // an own family: nobody was there before
    expect(await last(stranger)).toMatchObject({ text: expect.not.stringMatching(warning), isMarked: false });
    await confirmAddress(strict, stranger);

    const victim = await strict.parent(await invitedBy(stranger));
    const letters = [await last(victim), await forgot(victim)];
    await victim.ok('POST /v1/account/verification');
    letters.push(await last(victim));
    for (const letter of letters) {
      expect(letter).toMatchObject({ text: expect.stringMatching(warning), isMarked: true });
      expect(letter.text).not.toContain('Quiet Teapot');
    }
    // whoever has confirmed knows the family by now
    await confirmAddress(strict, victim);
    expect(await forgot(victim)).toMatchObject({ text: expect.not.stringMatching(warning), isMarked: false });
  });

  it('decides nothing about a child before the own address is confirmed', async () => {
    const mum = await confirmed();
    const kid = await strict.kid(mum, { ageBand: 'little' });
    const dad = await strict.parent(await invitedBy(mum));
    const params = { id: kid.id };
    const looser = { radiusM: 2000, quietFrom: 0, quietTo: 0, dailyMinutes: 0, requireHandshake: false };
    const change = () => dad.call('PUT /v1/family/players/:id/safety', { params, body: looser });
    const before = (await kid.ok('GET /v1/player')).state;
    for (const answer of [
      await change(),
      await dad.call('PATCH /v1/family/players/:id', { params, body: { ageBand: 'tween' } }),
      await dad.call('DELETE /v1/family/players/:id', { params, body: { password: dad.password } }),
    ])
      expect(answer).toMatchObject({ status: 403, error: 'emailUnverified' });
    const { profile, safety } = (await kid.ok('GET /v1/player')).state;
    expect({ profile, safety }).toEqual({ profile: before.profile, safety: before.safety });
    // the own rules are nobody else's business
    const own = { params: { id: dad.id }, body: { radiusM: 300 } };
    expect((await dad.ok('PUT /v1/family/players/:id/safety', own)).radiusM).toBe(300);

    await confirmAddress(strict, dad);
    expect(await change()).toMatchObject({ status: 200, body: looser });
  });

  it('logs nobody else out and lets nobody spend more before the own address is confirmed', async () => {
    const mum = await confirmed();
    const kid = await strict.kid(mum);
    const dad = await strict.parent(await invitedBy(mum));
    const phones = await dad.ok('GET /v1/sessions');
    const logOut = (who: Phone) =>
      dad.call('DELETE /v1/sessions/:id', { params: { id: phones.find((s) => s.playerId === who.id)!.id } });
    const change = (body: Partial<SafetySettings>) =>
      dad.call('PUT /v1/family/players/:id/safety', { params: { id: dad.id }, body });
    const money = async () => {
      const { safety, nextCap } = await mum.ok('GET /v1/me');
      return [safety.purchases, safety.monthlyCapCents, nextCap?.cents];
    };
    const [, cap] = await money();
    for (const refused of [
      await logOut(mum),
      await logOut(kid),
      await change({ purchases: 'on' }),
      await change({ monthlyCapCents: Number(cap) + 100 }),
      await change({ radiusM: 300, purchases: 'on', monthlyCapCents: 100 }),
    ])
      expect(refused).toMatchObject({ status: 403, error: 'emailUnverified' });
    for (const phone of [mum, kid]) expect((await phone.call('GET /v1/me')).status).toBe(200);
    expect(await money()).toEqual(['off', cap, undefined]);
    // less is fine for everybody, also when the page sends along what is there already
    expect(await change({ purchases: 'off', monthlyCapCents: 500 })).toMatchObject({ status: 200 });
    expect(await money()).toEqual(['off', 500, undefined]);
    expect((await logOut(dad)).status).toBe(200);

    dad.session = (await secondPhone(strict, dad)).session;
    await confirmAddress(strict, dad);
    expect(await change({ purchases: 'on', monthlyCapCents: 900 })).toMatchObject({ status: 200 });
    expect(await money()).toEqual(['on', 500, 900]);
    expect((await logOut(kid)).status).toBe(200);
    expect(await kid.call('GET /v1/me')).toMatchObject({ error: 'session' });
  });

  it('does not count as the one who decides while the other grown-up is paused', async () => {
    const mum = await confirmed();
    const kid = await strict.kid(mum);
    const dad = await strict.parent(await invitedBy(mum));
    const mia = await colleague(strict, 'support');
    await mia.phone.ok('POST /admin/api/players/:id/suspend', {
      params: { id: mum.id },
      body: { suspended: true, reason: 'Plays around the clock', why: 'robot' },
    });
    const playersOf = async () =>
      ((await mum.ok('GET /v1/account/export')) as { players: Array<{ playerId: string }> }).players.map(
        ({ playerId }) => playerId,
      );
    const remove = (who: Phone) =>
      who.call('DELETE /v1/family/players/:id', { params: { id: kid.id }, body: { password: who.password } });
    expect(await playersOf()).toContain(kid.id);
    expect(await remove(dad)).toMatchObject({ error: 'emailUnverified' });
    await confirmAddress(strict, dad);
    expect(await playersOf()).toEqual([mum.id]);
    expect(await remove(mum)).toMatchObject({ error: 'suspended' });
    await strict.db.query('UPDATE accounts SET verified_at = NULL WHERE player_id = $1', [dad.id]);
    expect((await remove(mum)).status).toBe(200);
  });
});

describe('families', () => {
  it('cannot reach each other', async () => {
    const [ours, theirs] = [await world.parent(), await world.parent()];
    const kid = await world.kid(theirs);
    const params = { id: kid.id };
    const attacks = await Promise.all([
      ours.call('POST /v1/family/players/:id/pair-code', { params }),
      ours.call('GET /v1/family/players/:id/safety', { params }),
      ours.call('PUT /v1/family/players/:id/safety', { params, body: { radiusM: 2000 } }),
      ours.call('PATCH /v1/family/players/:id', { params, body: { nickname: 'Swift Otter' } }),
      ours.call('DELETE /v1/family/players/:id', { params, body: { password: ours.password } }),
    ]);
    for (const answer of attacks) expect(answer).toMatchObject({ status: 404, error: 'notFound' });
    expect((await ours.ok('GET /v1/me')).family.members).toHaveLength(1);
    expect((await kid.ok('GET /v1/me')).family.members).toHaveLength(2);
  });

  it('keep their name encrypted', async () => {
    const parent = await world.parent();
    await parent.ok('PATCH /v1/family', { body: { name: '  Family   O’Hara 🌈 ' } });
    expect((await parent.ok('GET /v1/me')).family.name).toBe('Family O’Hara 🌈');
    const rows = await world.db.query<{ row: string }>('SELECT to_jsonb(f)::TEXT AS row FROM families f');
    expect(rows.map((r) => r.row).join()).not.toContain('Hara');
    expect(await parent.call('PATCH /v1/family', { body: { name: '<script>' } })).toMatchObject({
      status: 400,
      error: 'invalid',
    });
  });

  it('need a confirmed address for children, codes and invitations when the server says so', async () => {
    const strict = await startWorld({ env: { EMAIL_VERIFICATION: 'required' } });
    try {
      const parent = await strict.parent();
      expect(await parent.call('POST /v1/family/kids', { body: child() })).toMatchObject({
        status: 403,
        error: 'emailUnverified',
      });
      expect(await parent.call('POST /v1/family/invite', { body: { password: parent.password } })).toMatchObject({
        status: 403,
        error: 'emailUnverified',
      });
      await strict.settled();
      await parent.ok('POST /v1/auth/verify-email', { body: { token: strict.token('verify', parent.email) } });
      expect((await strict.kid(parent)).role).toBe('kid');
    } finally {
      await strict.close();
    }
  });
});

describe('the profile of a child', () => {
  const patch = (parent: Phone, id: string, body: ChangeKidRequest) =>
    parent.call('PATCH /v1/family/players/:id', { params: { id }, body });

  it('gets another name and another figure from a grown-up, and the phone of the child hears about it', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent, { nickname: 'Brave Lantern', ageBand: 'kid' });
    const before = await kid.ok('GET /v1/player');
    const avatar = { ...DEFAULT_AVATAR, hair: 'braids', color: '#27aca0' } as const;
    const answer = await patch(parent, kid.id, { nickname: 'Swift Otter', avatar });
    expect(answer).toMatchObject({
      status: 200,
      body: { playerId: kid.id, role: 'kid', nickname: 'Swift Otter', ageBand: 'kid', avatar },
    });
    const after = await kid.ok('GET /v1/player');
    expect(after.rev).toBeGreaterThan(before.rev);
    expect(after.state.profile).toEqual({ ...before.state.profile, nickname: 'Swift Otter', avatar });
    expect(after.state.safety).toEqual(before.state.safety);
    const { family } = await kid.ok('GET /v1/me');
    expect(family.members.find((m) => m.playerId === kid.id)).toMatchObject({ nickname: 'Swift Otter', avatar });
    // what waited on the phone of the child arrives as well
    expect((await kid.play({ type: 'flag', key: 'ui:later', value: 1 })).results).toMatchObject([{ ok: true }]);
    expect((await kid.ok('GET /v1/player')).state.profile.nickname).toBe('Swift Otter');
  });

  it('gets the rules of the right age, and what a grown-up has set stays when it is stricter', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent, { ageBand: 'tween' });
    const params = { id: kid.id };
    await parent.ok('PUT /v1/family/players/:id/safety', {
      params,
      body: { radiusM: 300, trading: 'off', purchases: 'on' },
    });
    expect((await patch(parent, kid.id, { ageBand: 'little' })).status).toBe(200);
    const { state } = await kid.ok('GET /v1/player');
    expect(state.profile).toMatchObject({ ageBand: 'little', helper: 'little' });
    // money belongs to the family, not to an age
    expect(state.safety).toMatchObject({ requireHandshake: true, radiusM: 300, trading: 'off', purchases: 'on' });
    // back again: nothing gets looser by itself
    await patch(parent, kid.id, { ageBand: 'tween' });
    expect((await kid.ok('GET /v1/player')).state).toMatchObject({
      profile: { ageBand: 'tween', helper: 'explorer' },
      safety: { requireHandshake: true, radiusM: 300, trading: 'off' },
    });
  });

  it('takes nothing that is not on offer, and changes nobody else', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    const other = await world.kid(parent);
    const before = await kid.ok('GET /v1/player');
    const wishes: unknown[] = [
      {},
      { nickname: 'Emma' },
      { ageBand: 'adult' },
      { avatar: { ...DEFAULT_AVATAR, hair: 'mohawk' } },
      { avatar: { hair: 'bob' } },
      { nickname: 'Swift Otter', helper: 'little' },
      { nickname: 'Swift Otter', avatar: { ...DEFAULT_AVATAR, note: 'our street' } },
    ];
    for (const wish of wishes)
      expect(await patch(parent, kid.id, wish as ChangeKidRequest), JSON.stringify(wish)).toMatchObject({
        status: 400,
        error: 'invalid',
      });
    // a grown-up has an own phone and an own word in it
    expect(await patch(parent, parent.id, { ageBand: 'little' })).toMatchObject({ status: 400, error: 'invalid' });
    expect((await parent.ok('GET /v1/me')).me.ageBand).toBe('adult');
    expect(await kid.ok('GET /v1/player')).toEqual(before);
    // the jar of the family may fill meanwhile, but who somebody is stays
    const looks = async () => {
      const { profile, safety } = (await other.ok('GET /v1/player')).state;
      return { profile, safety };
    };
    const seen = await looks();
    expect((await patch(parent, kid.id, { nickname: 'Swift Otter', ageBand: 'little' })).status).toBe(200);
    expect(await looks()).toEqual(seen);
  });

  it('is changed by both grown-ups of the family, and by nobody without a session', async () => {
    const mum = await world.parent();
    const kid = await world.kid(mum, { nickname: 'Brave Lantern', ageBand: 'kid' });
    const dad = await world.parent({ familyCode: await mum.invite() });
    const stranger = await world.parent();
    const before = await kid.ok('GET /v1/player');
    expect(await patch(world.phone(), kid.id, { ageBand: 'tween' })).toMatchObject({ status: 401 });
    expect(await patch(stranger, kid.id, { ageBand: 'tween' })).toMatchObject({ status: 404, error: 'notFound' });
    expect((await patch(stranger, 'nobody', { ageBand: 'tween' })).status).toBeGreaterThanOrEqual(400);
    expect(await kid.ok('GET /v1/player')).toEqual(before);
    // the same second on two phones: neither change takes the other one back
    const answers = await Promise.all([
      patch(mum, kid.id, { nickname: 'Swift Otter' }),
      patch(dad, kid.id, { ageBand: 'little' }),
      patch(mum, kid.id, { avatar: { ...DEFAULT_AVATAR, hair: 'braids' } }),
      kid.play({ type: 'flag', key: 'ui:meanwhile', value: 1 }),
    ]);
    expect(answers.slice(0, 3)).toMatchObject([{ status: 200 }, { status: 200 }, { status: 200 }]);
    expect((await kid.ok('GET /v1/player')).state).toMatchObject({
      profile: { nickname: 'Swift Otter', ageBand: 'little', avatar: { hair: 'braids' } },
      safety: { requireHandshake: true },
      flags: { 'ui:meanwhile': 1 },
    });
  });

  it('opens nothing for an older child by itself: not the live map, not trades, not the purse', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent, { ageBand: 'little' });
    const { safety: before } = (await kid.ok('GET /v1/player')).state;
    await patch(parent, kid.id, { ageBand: 'tween' });
    expect((await kid.ok('GET /v1/player')).state.safety).toEqual(before);
  });

  it('of somebody who is deleted in the same second is not there any more, and nothing breaks', async () => {
    const parent = await world.parent();
    const { playerId: id } = await parent.ok('POST /v1/family/kids', { body: child() });
    await world.settled();
    const erase = `WITH home AS (
        SELECT f.id FROM families f JOIN players p ON p.family_id = f.id WHERE p.id = $1 FOR UPDATE OF f
      ) DELETE FROM players WHERE id = $1 AND family_id IN (SELECT id FROM home) AND set_config('game.erase', 'on', TRUE) = 'on'`;
    await duringChange(world.db, [erase, [id]], async () => {
      expect(await patch(parent, id, { ageBand: 'tween' })).toMatchObject({ status: 404, error: 'notFound' });
    });
    expect((await parent.ok('GET /v1/me')).family.members).toHaveLength(1);
  });
});

describe('safety settings', () => {
  it('of a child are changed by grown-ups and reach the state of the child', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    const before = await kid.ok('GET /v1/player');
    const safety = await parent.ok('PUT /v1/family/players/:id/safety', {
      params: { id: kid.id },
      body: { radiusM: 750, trading: 'off', quietFrom: 19 * 60 },
    });
    expect(safety).toMatchObject({ radiusM: 750, trading: 'off', quietFrom: 19 * 60 });
    const after = await kid.ok('GET /v1/player');
    expect(after.state.safety).toEqual(safety);
    expect(after.rev).toBeGreaterThan(before.rev);
    expect(await parent.ok('GET /v1/family/players/:id/safety', { params: { id: kid.id } })).toEqual(safety);
    // nobody can walk around the world, not even with permission
    const wild = await parent.ok('PUT /v1/family/players/:id/safety', {
      params: { id: kid.id },
      body: { radiusM: 50_000 },
    });
    expect(wild.radiusM).toBeLessThanOrEqual(2_000);
  });

  it('about money are the same for the whole family, and more money needs a night', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    const partner = await world.parent({ familyCode: await parent.invite() });
    const money = async () =>
      Promise.all([parent, kid, partner].map(async (p) => (await p.ok('GET /v1/player')).state.safety)).then((all) =>
        all.map((s) => `${s.purchases} ${s.monthlyCapCents}`),
      );
    const [start] = await money();
    expect(new Set(await money()).size).toBe(1);
    expect(start).toMatch(/^off /);
    const cap = Number(start!.split(' ')[1]);

    const put = (body: { purchases?: 'on' | 'off'; monthlyCapCents?: number }) =>
      parent.ok('PUT /v1/family/players/:id/safety', { params: { id: parent.id }, body });
    expect(await put({ purchases: 'on', monthlyCapCents: cap + 500 })).toMatchObject({
      purchases: 'on',
      monthlyCapCents: cap,
    });
    expect(new Set(await money())).toEqual(new Set([`on ${cap}`]));
    world.clock.advance(DAY - 1000);
    await world.services.families.applyDueRaises();
    expect(new Set(await money())).toEqual(new Set([`on ${cap}`]));
    world.clock.advance(1000);
    // the page of a child is right from the first second, before the job has run
    expect(await parent.ok('GET /v1/family/players/:id/safety', { params: { id: kid.id } })).toMatchObject({
      purchases: 'on',
      monthlyCapCents: cap + 500,
    });
    await world.services.families.applyDueRaises();
    expect(new Set(await money())).toEqual(new Set([`on ${cap + 500}`]));

    // less money counts at once and cancels a raise that is waiting
    await put({ monthlyCapCents: cap + 900 });
    expect(await put({ monthlyCapCents: 300 })).toMatchObject({ monthlyCapCents: 300 });
    world.clock.advance(2 * DAY);
    await world.services.families.applyDueRaises();
    expect(new Set(await money())).toEqual(new Set(['on 300']));
  });

  it('are raised for everybody else when a family is deleted while the job is at work', async () => {
    const { db, services } = world;
    const parents = [await world.parent(), await world.parent(), await world.parent()];
    const stays = parents[1]!;
    const homes = await Promise.all(parents.map(async (parent) => (await parent.ok('GET /v1/me')).family.id));
    const cap = (await stays.ok('GET /v1/me')).safety.monthlyCapCents + 500;
    for (const parent of parents)
      await parent.ok('PUT /v1/family/players/:id/safety', {
        params: { id: parent.id },
        body: { monthlyCapCents: cap },
      });
    world.clock.advance(DAY);
    // the job knows all three already when two of them go
    const { tx } = db;
    db.tx = async (work) => {
      db.tx = tx;
      for (const home of [homes[0]!, homes[2]!]) await tx((t) => services.farewell.eraseFamily(t, home));
      return tx(work);
    };
    expect(await services.families.applyDueRaises()).toBe('1 limits raised');
    const [row] = await db.query('SELECT cap_cents, next_cap_at FROM families WHERE id = $1', [homes[1]]);
    expect(row).toEqual({ cap_cents: cap, next_cap_at: null });
    expect(await db.query('SELECT 1 FROM families WHERE id = ANY($1::UUID[])', [homes])).toHaveLength(1);
  });

  it('of a grown-up cannot be changed by somebody who only sends a command', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    expect((await kid.play({ type: 'safety.update', patch: { radiusM: 2000 } })).results).toMatchObject([
      { ok: false, error: 'parentOnly' },
    ]);
    const answer = await parent.play(
      { type: 'safety.update', patch: { purchases: 'on' } },
      { type: 'safety.update', patch: { radiusM: 1250 } },
    );
    expect(answer.results).toMatchObject([{ ok: false, error: 'forbidden' }, { ok: true }]);
    expect(answer.state.safety).toMatchObject({ purchases: 'off', radiusM: 1250 });
  });
});

describe('the live map', () => {
  const liveMap = (on = true) => ({ modes: { gps: on, steps: true, stroll: true } });

  it('needs a grown-up with a confirmed address, however somebody asks', async () => {
    const strict = await startWorld({ env: { EMAIL_VERIFICATION: 'required' } });
    try {
      const parent = await strict.parent();
      const command: Command = { type: 'safety.update', patch: liveMap() };
      const byRequest = () =>
        parent.call('PUT /v1/family/players/:id/safety', { params: { id: parent.id }, body: liveMap() });
      expect((await parent.play(command)).results).toMatchObject([{ ok: false, error: 'forbidden' }]);
      expect(await byRequest()).toMatchObject({ status: 403, error: 'emailUnverified' });

      await strict.db.query('UPDATE accounts SET verified_at = $2 WHERE player_id = $1', [
        parent.id,
        strict.clock.now(),
      ]);
      const { results, state } = await parent.play(command);
      expect(results).toMatchObject([{ ok: true }]);
      expect(state.safety.modes.gps).toBe(true);
      await parent.play({ type: 'safety.update', patch: liveMap(false) });
      expect(await byRequest()).toMatchObject({ status: 200, body: liveMap() });
    } finally {
      await strict.close();
    }
  });

  it('stays closed for children, whoever opens it', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    const safety = await parent.ok('PUT /v1/family/players/:id/safety', { params: { id: kid.id }, body: liveMap() });
    expect(safety.modes.gps).toBe(false);
  });
});

describe('family report', () => {
  it('shows sums per day for everybody and nothing else', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    world.clock.advance(10 * 60_000);
    const { results } = await kid.play(
      { type: 'outing.start', together: true },
      { type: 'walk', meters: 400, ms: 300_000, mode: 'steps', ring: 1 },
      { type: 'tick', activeMs: 60_000 },
    );
    expect(results.map((r) => r.error)).toEqual([undefined, undefined, undefined]);
    const report = await parent.ok('GET /v1/family/report', { query: { days: '3' } });
    expect(report.days).toBe(3);
    const days = report.members.find((m) => m.playerId === kid.id)!.days;
    expect(days.map((d) => d.dayKey)).toEqual(
      [2, 1, 0].map((n) => new Date(world.clock.now() - n * DAY).toISOString().slice(0, 10)),
    );
    expect(days[2]).toMatchObject({ meters: 400, minutes: 1 });
    expect(days[0]).toMatchObject({ meters: 0, minutes: 0, purified: 0, talks: 0 });
    expect(Object.keys(days[2]!).sort()).toEqual(['dayKey', 'meters', 'minutes', 'purified', 'talks']);
  });
});

describe('what only the server knows about an account', () => {
  const pause = (phone: Phone, suspended = true) =>
    world.db.query('UPDATE players SET suspended = $2 WHERE id = $1', [phone.id, suspended]);

  it('is told to a paused grown-up, who can still take everything along and leave', async () => {
    const parent = await world.parent();
    expect(await parent.ok('GET /v1/me')).not.toHaveProperty('suspended');
    await pause(parent);
    expect(await parent.ok('GET /v1/me')).toMatchObject({ suspended: true, email: parent.email });
    // everything else goes on saying no
    for (const answer of await Promise.all([parent.call('GET /v1/player'), parent.call('GET /v1/approvals')]))
      expect(answer).toMatchObject({ status: 403, error: 'suspended' });
    expect(await parent.ok('GET /v1/account/export')).toMatchObject({ account: { email: parent.email } });
    await parent.ok('DELETE /v1/account', { body: { password: parent.password } });
    await parent.ok('POST /v1/account/keep');

    await pause(parent, false);
    expect(await parent.ok('GET /v1/me')).not.toHaveProperty('suspended');
  });

  it('is told about a paused child to the grown-ups, and to no other child', async () => {
    const parent = await world.parent();
    const [paused, sibling] = [await world.kid(parent), await world.kid(parent)];
    await pause(paused);

    const forParent = await parent.ok('GET /v1/me');
    expect(forParent).not.toHaveProperty('suspended');
    const marked = (members: Array<{ playerId: string; suspended?: true }>) =>
      members.filter((m) => m.suspended).map((m) => m.playerId);
    expect(marked(forParent.family.members)).toEqual([paused.id]);
    // the answer to a new name replaces the family on the phone: the mark must not get lost
    expect(marked((await parent.ok('PATCH /v1/family', { body: { name: 'The Lanterns' } })).members)).toEqual([
      paused.id,
    ]);

    expect((await paused.ok('GET /v1/me')).suspended).toBe(true);
    const forSibling = await sibling.ok('GET /v1/me');
    expect(forSibling.family.members).toHaveLength(3);
    expect(JSON.stringify([forSibling, await sibling.ok('GET /v1/friends')])).not.toContain('suspended');
    // code that does not say who reads it gets the answer for a child
    expect(marked(await world.services.families.members(world.db, forSibling.family.id))).toEqual([]);
  });

  it('is the address, for its owner only', async () => {
    const parent = await world.parent({ email: 'Rose.Garden@Example.com' });
    const partner = await world.parent({ familyCode: await parent.invite() });
    const kid = await world.kid(parent);
    const all = await Promise.all([parent, partner, kid].map((phone) => phone.ok('GET /v1/me')));
    expect(all.map((me) => me.email)).toEqual(['rose.garden@example.com', partner.email, undefined]);
    for (const me of all.slice(1)) expect(JSON.stringify(me)).not.toContain('rose.garden');
    expect(JSON.stringify(all[2])).not.toContain('@');
    // otherwise the system of the phone would write this answer down by itself
    expect((await parent.call('GET /v1/me')).headers['cache-control']).toBe('no-store');
    expect(world.log.filter((line) => line.includes('/v1/me')).length).toBeGreaterThanOrEqual(3);
    expect(world.log.join('\n')).not.toMatch(/rose\.garden/i);
  });

  it('is a higher limit that waits, for every grown-up and until it counts', async () => {
    const parent = await world.parent();
    const partner = await world.parent({ familyCode: await parent.invite() });
    const kid = await world.kid(parent);
    const limitOf = async (phone: Phone) => {
      const { safety, nextCap } = await phone.ok('GET /v1/me');
      return { now: safety.monthlyCapCents, next: nextCap };
    };
    const change = (monthlyCapCents: number) =>
      parent.ok('PUT /v1/family/players/:id/safety', { params: { id: parent.id }, body: { monthlyCapCents } });
    const { now, next } = await limitOf(parent);
    expect(next).toBeUndefined();

    await change(now + 500);
    const waiting = { now, next: { cents: now + 500, at: world.clock.now() + DAY } };
    expect(await Promise.all([parent, partner].map(limitOf))).toEqual([waiting, waiting]);
    expect(await limitOf(kid)).toEqual({ now, next: undefined });
    world.clock.advance(DAY - 1);
    expect(await limitOf(partner)).toEqual(waiting);
    // it counts from this moment, whether the job has already run or not
    world.clock.advance(1);
    const counts = { now: now + 500, next: undefined };
    expect(await Promise.all([parent, kid].map(limitOf))).toEqual([counts, counts]);
    await world.services.families.applyDueRaises();
    expect(await Promise.all([parent, kid].map(limitOf))).toEqual([counts, counts]);

    // somebody changes their mind before the day is over
    await change(now + 900);
    await change(now);
    expect(await limitOf(parent)).toEqual({ now, next: undefined });
  });
});
