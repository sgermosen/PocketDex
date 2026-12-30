/** Trades as they are meant to be: who can trade with whom, what everybody sees, and what is not possible. */
import type { TradeInfo } from '@game/core';
import { BALANCE, DAY, HOUR } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { befriend, family, noticesOf, questionsOf, sign } from '../friends/support.ts';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import {
  allow,
  answer,
  change,
  creaturesOf,
  good,
  guests,
  leave,
  neighbours,
  nod,
  nodded,
  offer,
  seen,
  shown,
  statusOf,
} from './support.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

/** Status, nod of the one who began, nod of the other one: what the lights above the table are made of. */
const lights = async (id: string, ...phones: Phone[]) => {
  const { status, from, to } = await seen(id, ...phones);
  return [status, from.confirmed, to.confirmed];
};
/** Who came to this player by a trade. */
const arrived = async (phone: Phone) =>
  Object.values(await creaturesOf(phone))
    .filter(({ origin }) => origin === 'trade')
    .map(({ speciesId }) => speciesId);

describe('four ways to trade', () => {
  it('two children of two families: both nod, both families say yes, and both move at the same moment', async () => {
    const { one, two } = await neighbours(world);
    const [ada, ben] = [one.kid, two.kid];
    const [[give], [get]] = [await guests(world, ada, 'soxolo'), await guests(world, ben, 'fortling')];
    await change(world, ada, give!, { prismatic: true, size: 'tiny', level: 3, love: 900, nickname: 'Pippa' });

    const begun = await good(offer(ada, ben, give!, { wants: 'fortling' }));
    const noon = Date.UTC(2027, 2, 10, 12);
    expect(begun).toEqual({
      id: begun.id,
      from: {
        playerId: ada.id,
        nickname: 'Brave Marmot',
        offer: {
          uid: give,
          speciesId: 'soxolo',
          level: 3,
          prismatic: true,
          size: 'tiny',
          metRealm: expect.any(String),
        },
        confirmed: false,
      },
      to: { playerId: ben.id, nickname: 'Brave Marmot', offer: null, confirmed: false },
      wants: 'fortling',
      status: 'open',
      // the day is enough: at what time another child plays is nobody's business
      createdAt: noon,
      expiresAt: noon + BALANCE.limits.tradeDays * DAY,
    });
    expect(await seen(begun.id, ada, ben)).toEqual(begun);

    const answered = await good(answer(ben, begun.id, get!));
    expect(answered.to.offer).toMatchObject({ uid: get, speciesId: 'fortling' });
    expect(await seen(begun.id, ada, ben)).toEqual(answered);
    expect(await lights(begun.id, ada, ben)).toEqual(['answered', false, false]);

    await good(nod(ada, begun.id, get!));
    expect(await lights(begun.id, ada, ben)).toEqual(['answered', true, false]);
    expect([await questionsOf(world, ada), await questionsOf(world, ben)]).toEqual([[], []]);
    await good(nod(ben, begun.id, give!));
    expect(await lights(begun.id, ada, ben)).toEqual(['waitingParent', true, true]);

    // each family is asked for itself, and one yes is not enough
    expect((await questionsOf(world, ada)).length + (await questionsOf(world, ben)).length).toBe(2);
    await sign(world, ada);
    expect(await lights(begun.id, ada, ben)).toEqual(['waitingParent', true, true]);
    expect([await arrived(ada), await arrived(ben)]).toEqual([[], []]);
    expect(Object.keys(await creaturesOf(ada))).toContain(give);
    await sign(world, ben);
    expect(await lights(begun.id, ada, ben)).toEqual(['done', true, true]);

    const [adas, bens] = [await creaturesOf(ada), await creaturesOf(ben)];
    expect([adas[give!], bens[get!]]).toEqual([undefined, undefined]);
    expect(await arrived(ada)).toEqual(['fortling']);
    // a new friendship: who it is stays, what the other child gave it does not
    const [moved] = Object.values(bens).filter(({ origin }) => origin === 'trade');
    expect(moved).toMatchObject({ speciesId: 'soxolo', prismatic: true, size: 'tiny', level: 3, buddyMeters: 0 });
    expect(moved!.nickname).toBeUndefined();
    expect(moved!.love).toBeLessThanOrEqual(BALANCE.creature.hearts[0]);
    for (const phone of [ada, ben]) expect((await phone.ok('GET /v1/player')).state.stats.trades).toBe(1);
  });

  it('a child and its own mother: she says yes behind the door for grown-ups, too', async () => {
    const { parent, kid } = await family(world);
    const table = await nodded(world, kid, parent);
    expect(await lights(table.id, kid, parent)).toEqual(['waitingParent', true, true]);
    const [question] = await parent.ok('GET /v1/approvals');
    expect(question).toMatchObject({
      kind: 'trade',
      kid: { playerId: kid.id },
      other: { playerId: parent.id },
      trade: { give: { uid: table.give }, get: { uid: table.get } },
    });
    await parent.ok('POST /v1/approvals/:id', { params: { id: question!.id }, body: { approve: true } });
    expect(await statusOf(table.id, kid, parent)).toBe('done');
    expect([await arrived(kid), await arrived(parent)]).toEqual([['fortling'], ['soxolo']]);
  });

  it('a grown-up begins with an own child, and nothing changes about the yes', async () => {
    const { parent, kid } = await family(world);
    const { id, give, get } = await nodded(world, parent, kid);
    expect(await statusOf(id, kid, parent)).toBe('waitingParent');
    const [question] = await parent.ok('GET /v1/approvals');
    // seen from the child, whoever began
    expect(question).toMatchObject({
      kid: { playerId: kid.id },
      trade: { give: { uid: get }, get: { uid: give } },
    });
    await sign(world, kid);
    expect([await arrived(kid), await arrived(parent)]).toEqual([['soxolo'], ['fortling']]);
  });

  it('two brothers: their family is asked once, about the one who began', async () => {
    const { parent, kid } = await family(world);
    const brother = await world.kid(parent, { nickname: 'Merry Kite' });
    const { id } = await nodded(world, brother, kid);
    expect(await parent.ok('GET /v1/approvals')).toMatchObject([
      { kid: { playerId: brother.id }, other: { playerId: kid.id } },
    ]);
    await sign(world, brother);
    expect(await statusOf(id, kid, brother)).toBe('done');
    expect([await arrived(brother), await arrived(kid)]).toEqual([['fortling'], ['soxolo']]);
  });

  it('two grown-ups of two families: with the second nod both have moved, and nobody else is asked', async () => {
    const [mia, tom] = [await world.parent(), await world.parent()];
    await befriend(world, mia, tom);
    // the letters that greet them have left
    await world.settled();
    world.mails.length = 0;
    const { id, give, get } = await shown(world, mia, tom);
    await good(nod(mia, id, get));
    let last: TradeInfo | undefined;
    const heard = await noticesOf(world, async () => {
      last = await good(nod(tom, id, give));
    });
    expect(last).toMatchObject({ status: 'done', from: { confirmed: true }, to: { confirmed: true } });
    // both phones ask for the new state, so that whoever has moved in is there at once
    expect(heard).toEqual([
      { topic: 'state', players: [mia.id] },
      { topic: 'state', players: [tom.id] },
      { topic: 'trade', players: [mia.id, tom.id] },
    ]);
    expect(await seen(id, mia, tom)).toEqual(last);
    expect([await arrived(mia), await arrived(tom)]).toEqual([['fortling'], ['soxolo']]);
    await world.settled();
    expect(world.mails).toEqual([]);
  });

  it('a child and a grown-up of another family: only the family of the child is asked', async () => {
    const [{ parent, kid }, uncle] = [await family(world), await world.parent()];
    await befriend(world, kid, uncle);
    await allow(parent, kid, 'approved');
    const { id } = await nodded(world, uncle, kid);
    expect(await uncle.ok('GET /v1/approvals')).toEqual([]);
    expect(await parent.ok('GET /v1/approvals')).toHaveLength(1);
    await sign(world, kid);
    expect(await statusOf(id, kid, uncle)).toBe('done');
  });
});

describe('a table', () => {
  let one: { parent: Phone; kid: Phone };
  let two: { parent: Phone; kid: Phone };
  let [ada, ben]: Phone[] = [];
  beforeAll(async () => {
    ({ one, two } = await neighbours(world));
    [ada, ben] = [one.kid, two.kid];
  });

  it('forgets both nods when somebody else is shown, because they were meant for the first one', async () => {
    const { id, give, get } = await shown(world, ada!, ben!);
    const [other] = await guests(world, ben!, 'soxolo');
    await good(nod(ada!, id, get));
    await good(answer(ben!, id, other!));
    expect(await lights(id, ada!, ben!)).toEqual(['answered', false, false]);
    // whoever has not looked again nods to somebody who has gone
    expect((await nod(ada!, id, get)).error).toBe('conflict');
    await good(nod(ben!, id, give));
    await good(answer(ben!, id, get));
    expect(await lights(id, ada!, ben!)).toEqual(['answered', false, false]);
    await good(leave(ada!, id));
  });

  it('tells both phones about every step, and nobody else', async () => {
    const [[give], [get]] = [await guests(world, ada!, 'soxolo'), await guests(world, ben!, 'fortling')];
    const both = { topic: 'trade', players: [ada!.id, ben!.id] };
    let id = '';
    const heard = async (work: () => Promise<unknown>) => await noticesOf(world, work);
    expect(await heard(async () => void ({ id } = await good(offer(ada!, ben!, give!))))).toEqual([both]);
    expect(await heard(() => good(answer(ben!, id, get!)))).toEqual([both]);
    expect(await heard(() => good(nod(ada!, id, get!)))).toEqual([both]);
    // nothing has changed, and nobody has to look
    expect(await heard(() => good(nod(ada!, id, get!)))).toEqual([]);
    expect(await heard(() => good(leave(ben!, id)))).toEqual([both]);
    expect(await heard(() => good(leave(ben!, id)))).toEqual([]);
  });

  it('takes every step twice as one, because a phone repeats what it has not heard back from', async () => {
    const { one, two } = await neighbours(world);
    const [mia, tom] = [one.kid, two.kid];
    const [[give], [get]] = [await guests(world, mia, 'soxolo'), await guests(world, tom, 'fortling')];
    const begun = await good(offer(mia, tom, give!, { wants: 'blanketeer' }));
    expect(await good(offer(mia, tom, give!))).toEqual(begun);
    // a wish is only a wish: anybody may answer
    await good(answer(tom, begun.id, get!));
    const half = await good(nod(mia, begun.id, get!));
    // the same one once more is no other picture, and the nod stays
    expect(await good(answer(tom, begun.id, get!))).toEqual(half);
    const waiting = await good(nod(tom, begun.id, give!));
    expect(await good(nod(tom, begun.id, give!))).toEqual(waiting);
    for (const kid of [mia, tom]) {
      expect(await questionsOf(world, kid)).toHaveLength(1);
      await sign(world, kid);
    }
    const done = await good(nod(tom, begun.id, give!));
    expect(done).toEqual({ ...waiting, status: 'done' });
    expect(await good(nod(mia, begun.id, get!))).toEqual(done);
    expect((await leave(mia, begun.id)).error).toBe('conflict');
    expect([await arrived(mia), await arrived(tom)]).toEqual([['fortling'], ['soxolo']]);
  });

  it('is the same one when a phone writes its number in capital letters', async () => {
    const [[give], [get]] = [await guests(world, ada!, 'soxolo'), await guests(world, ben!, 'fortling')];
    const loud = { id: ben!.id.toUpperCase() } as Phone;
    const { id } = await good(offer(ada!, loud, give!));
    expect((await good(offer(ada!, loud, give!))).id).toBe(id);
    await good(answer(ben!, id.toUpperCase(), get!));
    expect((await good(nod(ada!, id.toUpperCase(), get!))).id).toBe(id);
    await good(leave(ada!, id.toUpperCase()));
    expect(await statusOf(id, ada!, ben!)).toBe('cancelled');
  });

  it('can be left by either side at any moment, and the question goes with it', async () => {
    for (const who of [ada!, ben!]) {
      const { id } = await nodded(world, ada!, ben!);
      expect((await one.parent.ok('GET /v1/me')).pendingApprovals).toBe(1);
      await sign(world, ada!);
      await good(leave(who, id));
      expect(await statusOf(id, ada!, ben!)).toBe('cancelled');
      expect(await two.parent.ok('GET /v1/approvals')).toEqual([]);
      expect(await questionsOf(world, ben!)).toEqual([]);
    }
    expect([await arrived(ada!), await arrived(ben!)]).toEqual([[], []]);
  });

  it('is over with a no, also for the family that has already said yes', async () => {
    const { id, give, get } = await nodded(world, ada!, ben!);
    await sign(world, ada!);
    await sign(world, ben!, false);
    expect(await statusOf(id, ada!, ben!)).toBe('cancelled');
    expect(Object.keys(await creaturesOf(ada!))).toContain(give);
    expect(Object.keys(await creaturesOf(ben!))).toContain(get);
    // whoever lay there is free again
    await good(leave(ada!, (await good(offer(ada!, ben!, give))).id));
  });

  it('is over with the first no: at that moment the other family is not asked any more', async () => {
    const { id } = await nodded(world, ada!, ben!);
    const asked = [...(await questionsOf(world, ada!)), ...(await questionsOf(world, ben!))];
    const [mine, theirs] = asked.map(({ familyId }) => familyId);
    expect(await noticesOf(world, () => sign(world, ada!, false))).toEqual([
      { topic: 'approval', family: theirs },
      { topic: 'trade', players: [ada!.id, ben!.id] },
      { topic: 'approval', family: mine },
    ]);
    expect(await questionsOf(world, ben!)).toEqual([]);
    expect(await statusOf(id, ada!, ben!)).toBe('cancelled');
  });

  it('cannot even be written down half done, whatever the code above it does', async () => {
    const { id, get } = await shown(world, ada!, ben!);
    await good(nod(ada!, id, get));
    for (const change of [
      "status = 'waitingParent'",
      "status = 'done', ended_at = 1, from_day = '2027-03-10', to_day = '2027-03-10'",
      "status = 'done', ended_at = 1, to_nod = TRUE, from_day = '2027-03-10'",
      "status = 'cancelled'",
      "status = 'lost', ended_at = 1",
      'ended_at = 1',
      'to_offer = NULL',
      'to_id = from_id',
    ])
      await expect(world.db.query(`UPDATE trades SET ${change} WHERE id = $1`, [id]), change).rejects.toThrow(
        'violates check constraint',
      );
    await good(leave(ada!, id));
  });

  it('shows what is not over first, newest first, and for a week what became of the others', async () => {
    const { one, two } = await neighbours(world);
    const [mia, tom] = [one.kid, two.kid];
    const uids = await guests(world, mia, 'soxolo', 'fortling', 'soxolo');
    const ids: string[] = [];
    for (const uid of uids) {
      ids.push((await good(offer(mia, tom, uid))).id);
      world.clock.advance(1_000);
    }
    await good(leave(tom, ids[2]!));
    const order = async (phone: Phone) => (await phone.ok('GET /v1/trades')).map((trade) => [trade.id, trade.status]);
    const all = [
      [ids[1], 'open'],
      [ids[0], 'open'],
      [ids[2], 'cancelled'],
    ];
    expect([await order(mia), await order(tom)]).toEqual([all, all]);
    expect(await one.parent.ok('GET /v1/trades')).toEqual([]);
    world.clock.advance(7 * DAY);
    // the first one was taken back a moment later than a week ago, the others have just run out of time
    expect((await order(mia)).sort()).toEqual(
      [
        [ids[0], 'expired'],
        [ids[1], 'expired'],
      ].sort(),
    );
    world.clock.advance(7 * DAY);
    expect(await order(mia)).toEqual([]);
  });
});

describe('not possible', () => {
  let one: { parent: Phone; kid: Phone };
  let two: { parent: Phone; kid: Phone };
  let [ada, ben, uid, theirs]: [Phone, Phone, string, string] = [] as never;
  beforeAll(async () => {
    ({ one, two } = await neighbours(world));
    [ada, ben] = [one.kid, two.kid];
    [[uid], [theirs]] = [await guests(world, ada, 'soxolo'), await guests(world, ben, 'fortling')] as [
      [string],
      [string],
    ];
  });
  const begin = async (me = ada, other = ben, give = uid) => (await offer(me, other, give)).error;

  it('with oneself, with nobody and with strangers, who look the same', async () => {
    const stranger = await world.parent();
    expect(await begin(ada, ada)).toBe('invalid');
    expect(await begin(ada, { id: ada.id.toUpperCase() } as Phone)).toBe('invalid');
    const nobody = { id: 'b7c1f0de-3f4b-4c55-9d2a-0123456789ab' } as Phone;
    const [a, b] = [await offer(ada, stranger, uid), await offer(ada, nobody, uid)];
    expect(a).toMatchObject({ status: 404, error: 'notFound' });
    expect(a.body).toEqual(b.body);
    // the own grown-up can see the family of the friend neither
    expect(await begin(one.parent, two.kid)).toBe('notFound');
  });

  it('when the family has switched it off or allows it only at home', async () => {
    const brother = await world.kid(one.parent);
    await allow(one.parent, ada, 'family');
    expect(await begin()).toBe('forbidden');
    await good(leave(ada, (await good(offer(ada, brother, uid))).id));
    await allow(one.parent, ada, 'off');
    expect(await begin(ada, brother)).toBe('forbidden');
    await allow(one.parent, ada, 'approved');
  });

  it('when the other one may not or cannot, and nobody says why', async () => {
    const { id } = await good(offer(ada, ben, uid));
    await good(leave(ada, id));
    const answers = [];
    for (const trading of ['family', 'off'] as const) {
      await allow(two.parent, ben, trading);
      answers.push(await offer(ada, ben, uid));
    }
    await allow(two.parent, ben, 'approved');
    await world.db.query('UPDATE players SET suspended = TRUE WHERE id = $1', [ben.id]);
    answers.push(await offer(ada, ben, uid));
    await world.db.query('UPDATE players SET suspended = FALSE WHERE id = $1', [ben.id]);
    for (const { status, body } of answers) {
      expect(status).toBe(409);
      expect(body).toEqual(answers[0]!.body);
      expect(body).toMatchObject({ error: 'notReady' });
    }
  });

  it('with somebody who is not there or stays at home', async () => {
    for (const strange of ['nobody', theirs, '__proto__', 'constructor', 'toString'])
      expect(await begin(ada, ben, strange), strange).toBe('notFound');
    const [loved, helper, buddy, first] = await guests(world, ada, 'soxolo', 'soxolo', 'soxolo', 'soxolo');
    await ada.play(
      { type: 'creature.favourite', uid: loved!, on: true },
      { type: 'creature.team', uids: [helper!] },
      { type: 'creature.buddy', uid: buddy! },
    );
    await change(world, ada, first!, { bound: true });
    for (const home of [loved!, helper!, buddy!, first!]) expect(await begin(ada, ben, home)).toBe('forbidden');
    const { id } = await good(offer(ben, ada, theirs));
    for (const home of [loved!, helper!, buddy!, first!]) expect((await answer(ada, id, home)).error).toBe('forbidden');
    expect((await answer(ada, id, 'constructor')).error).toBe('notFound');
    await good(leave(ada, id));
  });

  it('with one that lies on another table, on whichever side', async () => {
    const mum = one.parent;
    const [hers] = await guests(world, mum, 'fortling');
    const { id } = await good(offer(ada, ben, uid));
    expect(await begin(ada, mum)).toBe('conflict');
    const { id: other } = await good(offer(mum, ada, hers!));
    expect((await answer(ada, other, uid)).error).toBe('conflict');
    await good(leave(ada, id));
    await good(answer(ada, other, uid));
    expect(await begin()).toBe('conflict');
    await good(leave(mum, other));
    await good(leave(ada, (await good(offer(ada, ben, uid))).id));
  });

  it('with more own offers than fit on the tables', async () => {
    const { tradesOpen } = BALANCE.limits;
    const many = await guests(world, ada, ...Array.from({ length: tradesOpen + 1 }, () => 'soxolo'));
    const ids: string[] = [];
    for (const one of many.slice(0, tradesOpen)) ids.push((await good(offer(ada, ben, one))).id);
    expect(await begin(ada, ben, many[tradesOpen])).toBe('busy');
    // others may still come with theirs
    const { id } = await good(offer(ben, ada, theirs));
    await good(answer(ada, id, many[tradesOpen]!));
    ids.push(id);
    for (const one of ids) await good(leave(ada, one));
  });

  it('out of turn', async () => {
    const { id } = await good(offer(ada, ben, uid));
    // whoever has begun can answer for the other one neither with the own nor with that one's
    for (const one of [uid, theirs]) expect((await answer(ada, id, one)).error).toBe('notFound');
    expect(await seen(id, ada, ben)).toMatchObject({ status: 'open', to: { offer: null } });
    expect((await nod(ada, id, theirs)).error).toBe('conflict');
    expect((await nod(ben, id, uid)).error).toBe('conflict');
    await good(answer(ben, id, theirs));
    for (const [me, wrong] of [
      [ada, uid],
      [ben, theirs],
      [ada, 'nobody'],
      [ada, '__proto__'],
    ] as const)
      expect((await nod(me, id, wrong)).error).toBe('conflict');
    await good(nod(ada, id, theirs));
    await good(nod(ben, id, uid));
    expect((await answer(ben, id, theirs)).error).toBe('conflict');
    const [another] = await guests(world, ben, 'soxolo');
    expect((await answer(ben, id, another!)).error).toBe('conflict');
    expect(await statusOf(id, ada, ben)).toBe('waitingParent');
    await good(leave(ada, id));
    for (const step of [answer(ben, id, theirs), nod(ada, id, uid)]) expect((await step).error).toBe('conflict');
  });

  it('for somebody who does not sit at the table', async () => {
    const { id } = await shown(world, ada, ben);
    const others = [one.parent, two.parent, await world.parent(), (await family(world)).kid];
    for (const phone of others) {
      const nobody = 'b7c1f0de-3f4b-4c55-9d2a-0123456789ab';
      for (const step of [
        (at: string) => answer(phone, at, uid),
        (at: string) => nod(phone, at, uid),
        (at: string) => leave(phone, at),
      ]) {
        const [there, nowhere] = [await step(id), await step(nobody)];
        expect(there).toMatchObject({ status: 404, error: 'notFound' });
        expect(there.body).toEqual(nowhere.body);
      }
      expect((await phone.ok('GET /v1/trades')).filter((trade) => trade.id === id)).toEqual([]);
    }
    expect(await statusOf(id, ada, ben)).toBe('answered');
    await good(leave(ada, id));
  });

  it('with rubbish', async () => {
    const proof = { needsProof: true };
    const good = { to: ben.id, giveUid: uid };
    for (const body of [
      {},
      null,
      [],
      { ...good, to: 'somebody' },
      { ...good, giveUid: '' },
      { ...good, giveUid: 'x'.repeat(41) },
      { ...good, giveUid: { uid } },
      { ...good, wants: 'nobody' },
      { ...good, wants: 'x'.repeat(81) },
      { ...good, wants: 'constructor' },
      { ...good, note: 'hello' },
      { ...good, status: 'done' },
    ])
      expect((await ada.send('POST', '/v1/trades', body, proof)).error, JSON.stringify(body)).toBe('invalid');
    for (const step of ['answer', 'confirm'])
      for (const body of [{}, { giveUid: '' }, { getUid: '' }, { giveUid: uid, getUid: uid }])
        expect((await ada.send('POST', `/v1/trades/${ada.id}/${step}`, body, proof)).error).toBe('invalid');
    expect((await ada.send('DELETE', '/v1/trades/1')).error).toBe('invalid');
    expect((await ada.send('POST', '/v1/trades/1/answer', { giveUid: uid }, proof)).error).toBe('invalid');
  });

  it('with the very same request again, not even with its proof', async () => {
    const { id, get } = await shown(world, ada, ben);
    const request = { params: { id }, body: { getUid: get }, nonce: 'c'.repeat(32), timestamp: world.clock.now() };
    expect((await ada.call('POST /v1/trades/:id/confirm', request)).status).toBe(200);
    // somebody else lies there for a moment, and both nods are gone
    const [other] = await guests(world, ben, 'soxolo');
    await good(answer(ben, id, other!));
    await good(answer(ben, id, get));
    expect((await ada.call('POST /v1/trades/:id/confirm', request)).error).toBe('replay');
    expect(await lights(id, ada, ben)).toEqual(['answered', false, false]);
    await good(leave(ada, id));
  });

  it('for a machine that never gets tired, while everybody can still look and leave', async () => {
    const strict = await startWorld({ env: { RATE_LIMIT_SCALE: '1' } });
    try {
      const { parent, kid } = await family(strict);
      const { id, give, get } = await shown(strict, kid, parent);
      // the whole family counts together
      for (let i = 0; i < 120; i++) {
        strict.clock.advance(1_000);
        expect((await nod(i % 2 ? kid : parent, id, 'nobody')).error).toBe('conflict');
      }
      expect(await nod(kid, id, get)).toMatchObject({ status: 429, error: 'slowDown' });
      expect(await nod(parent, id, give)).toMatchObject({ status: 429, error: 'slowDown' });
      expect(await statusOf(id, kid, parent)).toBe('answered');
      await good(leave(kid, id));
      strict.clock.advance(HOUR);
      expect((await nod(kid, id, get)).error).toBe('conflict');
    } finally {
      await strict.close();
    }
  });

  it('without the original app, but anybody can leave', async () => {
    const { id, give, get } = await shown(world, ada, ben);
    const params = { id };
    for (const step of [
      ada.call('POST /v1/trades', { body: { to: ben.id, giveUid: uid }, proof: null }),
      ben.call('POST /v1/trades/:id/answer', { params, body: { giveUid: get }, proof: null }),
      ben.call('POST /v1/trades/:id/confirm', { params, body: { getUid: give }, proof: null }),
    ])
      expect((await step).error).toBe('integrity');
    expect(await lights(id, ada, ben)).toEqual(['answered', false, false]);
    await good(leave(ada, id));
  });
});
