/** Questions that only a grown-up may answer: who sees them, who may answer, and that an answer counts once. */
import { DAY } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { accept, ask, confirmAddress, end, family, noticesOf, questionsOf, seenBy, sign } from './support.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

const answer = (grownUp: Phone, id: string, approve: boolean, more: { proof?: null } = {}) =>
  grownUp.call('POST /v1/approvals/:id', { params: { id }, body: { approve }, ...more });
const partnerOf = async (w: World, parent: Phone): Promise<Phone> =>
  w.parent({ familyCode: (await parent.ok('POST /v1/family/invite')).code });

describe('what a grown-up reads', () => {
  it('says who asks and for whom, in the own language, with invented names only', async () => {
    const parent = await world.parent({ locale: 'es-MX' });
    const partner = await partnerOf(world, parent);
    const kid = await world.kid(parent, { nickname: 'Golden Otter' });
    const other = await world.parent({ nickname: 'Brave Lantern' });
    const { avatar } = (await other.ok('GET /v1/me')).me;
    await other.ok('PATCH /v1/family', { body: { name: 'Quagga456' } });
    await ask(kid, other);

    const [spanish] = await parent.ok('GET /v1/approvals');
    expect(spanish).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      kind: 'friend',
      kid: { playerId: kid.id, nickname: 'Golden Otter' },
      title: 'Farol Valiente',
      detail: expect.stringMatching(
        /^Nutria Dorada quiere hacer amistad con Farol Valiente\. .* solo si conoces .* ¿Farol Valiente es de ustedes\?$/,
      ),
      other: { playerId: other.id, nickname: 'Brave Lantern', avatar },
      createdAt: Date.UTC(2027, 2, 10, 12),
    });
    const [english] = await partner.ok('GET /v1/approvals');
    expect(english).toMatchObject({
      id: spanish!.id,
      title: 'Brave Lantern',
      detail: expect.stringMatching(
        /^Golden Otter would like to be friends with Brave Lantern\. .* only if you know .* is Brave Lantern yours\?$/,
      ),
    });
    // a yes for one child opens the table to both families
    expect(spanish!.detail).toContain('las dos familias también pueden animar juntas, en vivo');
    expect(english!.detail).toContain('both families can also cheer together, live');
    expect(JSON.stringify([spanish, english])).not.toContain('Quagga');
    expect((await parent.ok('GET /v1/me')).pendingApprovals).toBe(1);
    expect((await partner.ok('GET /v1/me')).pendingApprovals).toBe(1);
  });

  it('is in the order in which it was asked, for all children of the family', async () => {
    const { parent, kid } = await family(world);
    const sibling = await world.kid(parent, { nickname: 'Cosy Badger' });
    const others = [await world.parent(), await world.parent(), await world.parent()];
    for (const [i, other] of others.entries()) {
      world.clock.advance(1_000);
      await ask(i === 1 ? sibling : kid, other);
    }
    const questions = await parent.ok('GET /v1/approvals');
    expect(questions.map((q) => [q.kid.playerId, q.other?.playerId])).toEqual([
      [kid.id, others[0]!.id],
      [sibling.id, others[1]!.id],
      [kid.id, others[2]!.id],
    ]);
    expect((await parent.ok('GET /v1/me')).pendingApprovals).toBe(3);
  });

  it('never reaches a child', async () => {
    const { parent, kid } = await family(world);
    await ask(kid, await world.parent());
    const [question] = await parent.ok('GET /v1/approvals');
    expect(await kid.call('GET /v1/approvals')).toMatchObject({ status: 403, error: 'parentOnly' });
    expect(await answer(kid, question!.id, true)).toMatchObject({ status: 403, error: 'parentOnly' });
    expect((await kid.ok('GET /v1/me')).pendingApprovals).toBe(0);
    expect(await questionsOf(world, kid)).toHaveLength(1);
  });

  it('disappears when there is nothing to decide any more', async () => {
    const { parent, kid } = await family(world);
    await ask(kid, await world.parent());
    const [question] = await parent.ok('GET /v1/approvals');
    // the other family has deleted its account: no foreign key leads from here to there
    await world.db.query('DELETE FROM friendships WHERE a_id = $1 OR b_id = $1', [kid.id]);
    expect(await parent.ok('GET /v1/approvals')).toEqual([]);
    expect((await parent.ok('GET /v1/me')).pendingApprovals).toBe(0);
    expect(await answer(parent, question!.id, true)).toMatchObject({ status: 404, error: 'notFound' });

    // the same for every other kind, and there is none for a purchase: a child sees no store
    const home = (await parent.ok('GET /v1/me')).family.id;
    const about = (kind: string) =>
      world.db.query<{ id: string }>(
        `INSERT INTO approvals (id, family_id, kid_id, kind, subject, created_at)
         VALUES (gen_random_uuid(), $1, $2, $3, gen_random_uuid(), 1) RETURNING id`,
        [home, kid.id, kind],
      );
    const [trade] = await about('trade');
    expect(await parent.ok('GET /v1/approvals')).toEqual([]);
    expect(await answer(parent, trade!.id, true)).toMatchObject({ status: 404, error: 'notFound' });
    await expect(about('purchase')).rejects.toThrow('approvals_kind_check');
  });
});

describe('an answer', () => {
  it('comes only from the own family, and with a proof', async () => {
    const [one, two] = [await family(world), await family(world)];
    await ask(one.kid, two.kid);
    const [question] = await one.parent.ok('GET /v1/approvals');
    const foreign = await answer(two.parent, question!.id, true);
    const unknown = await answer(one.parent, '00000000-0000-4000-8000-00000000dead', true);
    expect(foreign).toMatchObject({ status: 404, error: 'notFound' });
    expect(foreign.body).toEqual(unknown.body);
    expect(await answer(one.parent, question!.id, true, { proof: null })).toMatchObject({
      status: 403,
      error: 'integrity',
    });
    for (const body of [{}, { approve: 'yes' }, { approve: 1 }, { approve: true, by: two.parent.id }])
      expect(
        await one.parent.send('POST', `/v1/approvals/${question!.id}`, body, { needsProof: true }),
        JSON.stringify(body),
      ).toMatchObject({ status: 400, error: 'invalid' });
    expect(await seenBy(one.kid, two.kid)).toBe('waitingParent');
  });

  it('counts once: the same again is fine, the opposite is not', async () => {
    const [one, two] = [await family(world), await family(world)];
    const partner = await partnerOf(world, one.parent);
    await ask(one.kid, two.kid);
    const [yes] = await one.parent.ok('GET /v1/approvals');
    expect(await answer(one.parent, yes!.id, true)).toMatchObject({ status: 200, body: { ok: true } });
    expect(await answer(one.parent, yes!.id, true)).toMatchObject({ status: 200, body: { ok: true } });
    expect(await answer(partner, yes!.id, true)).toMatchObject({ status: 200 });
    expect(await answer(partner, yes!.id, false)).toMatchObject({ status: 409, error: 'conflict' });
    expect(await seenBy(one.kid, two.kid)).toBe('outgoing');
    expect(await one.parent.ok('GET /v1/approvals')).toEqual([]);

    await accept(two.kid, one.kid);
    const [no] = await two.parent.ok('GET /v1/approvals');
    expect(await answer(two.parent, no!.id, false)).toMatchObject({ status: 200 });
    expect(await answer(two.parent, no!.id, false)).toMatchObject({ status: 200 });
    expect(await answer(two.parent, no!.id, true)).toMatchObject({ status: 409, error: 'conflict' });
    expect(await seenBy(one.kid, two.kid)).toBeNull();
    // a yes from before does not count for a new request
    await ask(one.kid, two.kid);
    expect(await seenBy(one.kid, two.kid)).toBe('waitingParent');
  });

  it('of two grown-ups who disagree at the same moment is the one that came first', async () => {
    const [one, two] = [await family(world), await family(world)];
    const partner = await partnerOf(world, one.parent);
    for (let round = 0; round < 10; round++) {
      await ask(one.kid, two.kid);
      const [question] = await one.parent.ok('GET /v1/approvals');
      const [yes, no] = await Promise.all([
        answer(one.parent, question!.id, true),
        answer(partner, question!.id, false),
      ]);
      expect([yes.status, no.status].sort()).toEqual([200, 409]);
      expect(await seenBy(one.kid, two.kid)).toBe(yes.status === 200 ? 'outgoing' : null);
      const [stored] = await world.db.query('SELECT answer, answered_by FROM approvals WHERE id = $1', [question!.id]);
      expect(stored).toEqual(
        yes.status === 200 ? { answer: true, answered_by: one.parent.id } : { answer: false, answered_by: partner.id },
      );
      await end(one.kid, two.kid);
    }
  });

  it('of both families at the same moment makes one friendship', async () => {
    const [one, two] = [await family(world), await family(world)];
    for (let round = 0; round < 10; round++) {
      await ask(one.kid, two.kid);
      await ask(two.kid, one.kid);
      const [[mine], [theirs]] = [await one.parent.ok('GET /v1/approvals'), await two.parent.ok('GET /v1/approvals')];
      const both = await Promise.all([answer(one.parent, mine!.id, true), answer(two.parent, theirs!.id, true)]);
      expect(both.map((r) => r.status)).toEqual([200, 200]);
      expect([await seenBy(one.kid, two.kid), await seenBy(two.kid, one.kid)]).toEqual(['friend', 'friend']);
      await end(two.kid, one.kid);
    }
  });

  it('comes too late when the child has changed its mind', async () => {
    const [one, two] = [await family(world), await family(world)];
    await ask(one.kid, two.kid);
    const [question] = await one.parent.ok('GET /v1/approvals');
    await end(one.kid, two.kid);
    for (const approve of [true, false])
      expect(await answer(one.parent, question!.id, approve)).toMatchObject({ status: 404, error: 'notFound' });
    expect(await seenBy(one.kid, two.kid)).toBeNull();
  });
});

describe('mails about questions', () => {
  it('go only to confirmed addresses, once a day, and name only the own child', async () => {
    const parent = await world.parent();
    await confirmAddress(world, parent);
    const spanish = await world.parent({
      locale: 'es',
      familyCode: (await parent.ok('POST /v1/family/invite')).code,
    });
    await confirmAddress(world, spanish);
    const unconfirmed = await partnerOf(world, parent);
    const kid = await world.kid(parent, { nickname: 'Golden Otter' });
    const others = [
      await world.parent({ nickname: 'Brave Lantern' }),
      await world.parent({ nickname: 'Brave Lantern' }),
      await world.parent({ nickname: 'Brave Lantern' }),
    ];
    await world.settled();
    world.mails.length = 0;

    await ask(kid, others[0]!);
    await ask(kid, others[1]!);
    await world.settled();
    expect(world.mails.map((m) => m.to).sort()).toEqual([parent.email, spanish.email].sort());
    expect(world.mails.find((m) => m.to === parent.email)!.subject).toBe('Golden Otter is asking for your yes or no');
    expect(world.mails.find((m) => m.to === spanish.email)!.subject).toBe('Nutria Dorada te pide un sí o un no');
    for (const { subject, text, html } of world.mails)
      for (const name of ['Brave Lantern', 'Farol Valiente', unconfirmed.email])
        expect(`${subject}${text}${html}`).not.toContain(name);

    // answering, accepting and ending are no reason to write
    world.mails.length = 0;
    await sign(world, kid);
    await accept(others[0]!, kid);
    await end(others[0]!, kid);
    await end(kid, others[1]!);
    await world.settled();
    expect(world.mails).toEqual([]);

    world.clock.advance(DAY);
    await ask(kid, others[2]!);
    await world.settled();
    expect(world.mails.map((m) => m.to).sort()).toEqual([parent.email, spanish.email].sort());
  });

  it('do not come again when an area asks twice for the same thing', async () => {
    const { parent, kid } = await family(world);
    await confirmAddress(world, parent);
    await ask(kid, await world.parent());
    const [question] = await world.db.query<{ family_id: string; subject: string }>(
      'SELECT family_id, subject FROM approvals WHERE kid_id = $1',
      [kid.id],
    );
    await world.settled();
    world.mails.length = 0;
    // tomorrow another mail would be fine
    world.clock.advance(DAY);
    const { approvals, players } = world.services;
    const again = () =>
      world.db.tx(async (t) => {
        await approvals.hold(t, question!.family_id);
        await approvals.ask(t, { kid: await players.lockOne(t, kid.id), kind: 'friend', subject: question!.subject });
      });
    expect(await noticesOf(world, again)).toEqual([]);
    await world.settled();
    expect(world.mails).toEqual([]);
    expect(await questionsOf(world, kid)).toHaveLength(1);
  });

  it('never go to a grown-up whom the support team has paused', async () => {
    const parent = await world.parent();
    await confirmAddress(world, parent);
    const kid = await world.kid(parent);
    await world.settled();
    world.mails.length = 0;
    await world.db.query('UPDATE players SET suspended = TRUE WHERE id = $1', [parent.id]);
    await ask(kid, await world.parent());
    await world.settled();
    expect(world.mails.filter((m) => m.to === parent.email)).toEqual([]);
  });
});
