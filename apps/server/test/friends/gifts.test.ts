/** A picture and a treat from one bag into another one: once, only between people who know each other, never lost twice. */
import { DAY, EMOTES, HOUR } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findMismatches } from '../../src/cli/reconcile.ts';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { ask, befriend, confirmAddress, end, family, hand, noticesOf, sign } from './support.ts';

let world: World;
/** A treat that nobody owns at the beginning. */
let treat: string;
beforeAll(async () => {
  world = await startWorld();
  const bag = await bagOf(await world.parent());
  treat = [...world.services.live.content.itemById.values()].find((i) => i.kind === 'treat' && !bag[i.id])!.id;
});
afterAll(() => world?.close());

const bagOf = async (phone: Phone): Promise<Record<string, number>> => (await phone.ok('GET /v1/player')).state.bag;
const treats = async (phone: Phone): Promise<number> => (await bagOf(phone))[treat] ?? 0;
const give = (from: Phone, to: Phone | string, more: { item?: string; emote?: string } = {}) =>
  from.send(
    'POST',
    '/v1/gifts',
    { to: typeof to === 'string' ? to : to.id, emote: 'hug', ...more },
    { needsProof: true },
  );
const open = (me: Phone, id: string) => me.call('POST /v1/gifts/:id/open', { params: { id } });
const waiting = (me: Phone) => me.ok('GET /v1/gifts');
/** Two children of two families who are friends, each with some treats. */
async function pals(amount = 3): Promise<[Phone, Phone]> {
  const [one, two] = [await family(world), await family(world)];
  await befriend(world, one.kid, two.kid);
  if (amount) for (const { kid } of [one, two]) await hand(world, kid, [{ type: 'item', id: treat, qty: amount }]);
  return [one.kid, two.kid];
}

describe('a gift', () => {
  it('goes from one bag into the other, wrapped in between', async () => {
    const [ada, ben] = await pals();
    const heard = await noticesOf(world, async () => {
      expect(await give(ada, ben, { item: treat })).toMatchObject({ status: 200, body: { ok: true } });
    });
    expect(heard).toEqual([
      { topic: 'state', players: [ada.id] },
      { topic: 'gift', players: [ben.id] },
    ]);
    expect([await treats(ada), await treats(ben)]).toEqual([2, 3]);

    const [parcel] = await waiting(ben);
    expect(parcel).toEqual({
      id: expect.any(String),
      from: { playerId: ada.id, nickname: 'Brave Marmot' },
      emote: 'hug',
      grants: [{ type: 'item', id: treat, qty: 1 }],
      // noon, although it is nine o'clock: when another child plays is nobody's business
      createdAt: Date.UTC(2027, 2, 10, 12),
    });
    expect(world.clock.now()).not.toBe(parcel!.createdAt);
    expect(await waiting(ada)).toEqual([]);

    const opened = await open(ben, parcel!.id);
    expect(opened).toMatchObject({ status: 200, body: { state: { bag: { [treat]: 4 }, stats: { gifts: 1 } } } });
    expect(await waiting(ben)).toEqual([]);
    // a second touch, or a phone that missed the answer
    expect((await open(ben, parcel!.id)).body).toEqual(opened.body);
    expect([await treats(ada), await treats(ben)]).toEqual([2, 4]);
    expect(
      await world.db.query(
        "SELECT player_id, currency, delta FROM ledger WHERE reason = 'gift' AND player_id = ANY($1) ORDER BY delta",
        [[ada.id, ben.id]],
      ),
    ).toEqual([
      { player_id: ada.id, currency: `item:${treat}`, delta: -1 },
      { player_id: ben.id, currency: `item:${treat}`, delta: 1 },
    ]);
    expect((await findMismatches(world.db)).mismatches).toEqual([]);
  });

  it('may be only a picture, and costs nothing then', async () => {
    const [ada, ben] = await pals();
    const before = await ada.ok('GET /v1/player');
    for (const [i, emote] of EMOTES.entries()) {
      expect(await give(ada, ben, { emote })).toMatchObject({ status: 200 });
      world.clock.advance(DAY);
      expect((await waiting(ben)).map((g) => g.emote)).toEqual(EMOTES.slice(0, i + 1));
    }
    expect((await ada.ok('GET /v1/player')).state.bag).toEqual(before.state.bag);
    const [first] = await waiting(ben);
    expect(first!.grants).toEqual([]);
    expect(await open(ben, first!.id)).toMatchObject({ body: { state: { stats: { gifts: 1 } } } });
  });

  it('needs no friendship inside the family', async () => {
    const { parent, kid } = await family(world);
    const sibling = await world.kid(parent);
    await hand(world, parent, [{ type: 'item', id: treat, qty: 1 }]);
    expect(await give(parent, kid, { item: treat })).toMatchObject({ status: 200 });
    expect(await give(kid, sibling)).toMatchObject({ status: 200 });
    expect(await give(kid, parent)).toMatchObject({ status: 200 });
    expect((await waiting(kid)).map((g) => g.from.playerId)).toEqual([parent.id]);
  });

  it('is refused for strangers, and nobody learns who exists', async () => {
    const [one, two] = [await family(world), await family(world)];
    await hand(world, one.kid, [{ type: 'item', id: treat, qty: 1 }]);
    const stranger = await give(one.kid, two.kid, { item: treat });
    const nobody = await give(one.kid, '00000000-0000-4000-8000-00000000dead', { item: treat });
    expect(stranger).toMatchObject({ status: 404, error: 'notFound' });
    expect(stranger.body).toEqual(nobody.body);
    // half a friendship is none
    await ask(one.kid, two.kid);
    await sign(world, one.kid);
    expect(await give(one.kid, two.kid)).toMatchObject({ status: 404 });
    expect(await give(two.kid, one.kid)).toMatchObject({ status: 404 });
    expect(await treats(one.kid)).toBe(1);
    expect(await waiting(two.kid)).toEqual([]);
  });

  it('is refused when something about it is wrong', async () => {
    const [ada, ben] = await pals(1);
    const { itemById } = world.services.live.content;
    const noTreat = [...itemById.values()].find((i) => i.kind !== 'treat')!.id;
    await hand(world, ada, [{ type: 'item', id: noTreat, qty: 1 }]);
    const invalid = { status: 400, error: 'invalid' };
    expect(await give(ada, ada)).toMatchObject(invalid);
    for (const item of [noTreat, 'no-such-thing', '__proto__', 'constructor', '', 'x'.repeat(81)])
      expect(await give(ada, ben, { item }), item).toMatchObject(invalid);
    for (const emote of ['', 'HUG', 'come to my house', '<b>'])
      expect(await give(ada, ben, { emote }), emote).toMatchObject(invalid);
    const send = (body: object) => ada.send('POST', '/v1/gifts', body, { needsProof: true });
    for (const body of [
      {},
      { to: ben.id },
      { to: 'ben', emote: 'hug' },
      { to: ben.id, emote: 'hug', text: 'Where do you live?' },
      { to: ben.id, emote: 'hug', item: treat, qty: 100 },
      { to: [ben.id], emote: 'hug' },
      { to: ben.id, emote: 'hug', item: null },
    ])
      expect(await send(body), JSON.stringify(body)).toMatchObject(invalid);
    expect(await ada.call('POST /v1/gifts', { body: { to: ben.id, emote: 'hug' }, proof: null })).toMatchObject({
      status: 403,
      error: 'integrity',
    });
    expect(await waiting(ben)).toEqual([]);

    expect(await give(ada, ben.id.toUpperCase(), { item: treat })).toMatchObject({ status: 200 });
    world.clock.advance(DAY);
    expect(await give(ada, ben, { item: treat })).toMatchObject({ status: 409, error: 'notEnoughItems' });
    // the refused one does not count: a picture still goes
    expect(await give(ada, ben)).toMatchObject({ status: 200 });
  });

  it('cannot be given to somebody who is paused, and nobody hears why', async () => {
    const [ada, ben] = await pals();
    await world.db.query('UPDATE players SET suspended = TRUE WHERE id = $1', [ben.id]);
    const answer = await give(ada, ben, { item: treat });
    expect(answer).toMatchObject({ status: 409, error: 'notReady' });
    expect(JSON.stringify(answer.body)).not.toMatch(/paus|suspend/i);
    expect(await treats(ada)).toBe(3);
    // the other way round, the pause itself stops it
    expect(await give(ben, ada)).toMatchObject({ status: 403, error: 'suspended' });
  });

  it('is there for the receiver only', async () => {
    const [ada, ben] = await pals();
    await give(ada, ben, { item: treat });
    const [parcel] = await waiting(ben);
    const stranger = await world.parent();
    for (const phone of [ada, stranger])
      expect(await open(phone, parcel!.id)).toMatchObject({ status: 404, error: 'notFound' });
    expect((await open(stranger, parcel!.id)).body).toEqual(
      (await open(stranger, '00000000-0000-4000-8000-00000000dead')).body,
    );
    expect(await waiting(ben)).toHaveLength(1);
  });

  it('opens also when the game does not know its treat any more', async () => {
    const [ada, ben] = await pals();
    await give(ada, ben, { item: treat });
    const [parcel] = await waiting(ben);
    await world.db.query("UPDATE gifts SET grants = jsonb_set(grants, '{0,id}', '\"forgotten-cake\"') WHERE id = $1", [
      parcel!.id,
    ]);
    // and the list promises nothing that is not inside
    expect(await waiting(ben)).toMatchObject([{ id: parcel!.id, grants: [] }]);
    expect(await open(ben, parcel!.id)).toMatchObject({ status: 200, body: { state: { stats: { gifts: 1 } } } });
    expect(await waiting(ben)).toEqual([]);
  });
});

describe('how many', () => {
  it('one a day for each person and five in all, in the day of the one who gives', async () => {
    const parent = await world.parent();
    const ada = await world.kid(parent);
    const home = [parent];
    for (let i = 0; i < 5; i++) home.push(await world.kid(parent));
    expect(await give(ada, home[0]!)).toMatchObject({ status: 200 });
    expect(await give(ada, home[0]!)).toMatchObject({ status: 409, error: 'dailyCap' });
    for (const other of home.slice(1, 5)) expect(await give(ada, other)).toMatchObject({ status: 200 });
    expect(await give(ada, home[5]!)).toMatchObject({ status: 409, error: 'dailyCap' });
    // opening them makes no room for more
    for (const other of home.slice(0, 5)) for (const { id } of await waiting(other)) await open(other, id);
    expect(await give(ada, home[5]!)).toMatchObject({ status: 409, error: 'dailyCap' });
    expect(await give(home[1]!, home[5]!)).toMatchObject({ status: 200 });
    world.clock.advance(DAY);
    expect(await give(ada, home[5]!)).toMatchObject({ status: 200 });
    expect(await give(ada, home[0]!)).toMatchObject({ status: 200 });
  });

  it('is not more for somebody who flies around the world', async () => {
    const { parent, kid } = await family(world);
    const at = async (tz: number) => {
      const { rev } = await kid.ok('GET /v1/player');
      await kid.sync(rev, kid.queue([{ type: 'tick', activeMs: 0 }], world.clock.now(), tz));
    };
    world.clock.set(Date.UTC(2027, 4, 5, 12));
    await at(13 * 60); // the 6th, one hour after midnight
    expect(await give(kid, parent)).toMatchObject({ status: 200 });
    for (const tz of [0, -11 * 60]) {
      world.clock.advance(60_000);
      await at(tz); // the 5th again
      expect(await give(kid, parent)).toMatchObject({ status: 409, error: 'dailyCap' });
    }
    world.clock.advance(2 * DAY);
    await at(0);
    expect(await give(kid, parent)).toMatchObject({ status: 200 });
  });

  it('stops a machine', async () => {
    const strict = await startWorld({ env: { RATE_LIMIT_SCALE: '1' } });
    try {
      const { parent, kid } = await family(strict);
      expect(await give(kid, parent)).toMatchObject({ status: 200 });
      for (let i = 0; i < 59; i++) {
        strict.clock.advance(1_000);
        expect(await give(i % 2 ? kid : parent, kid)).toMatchObject({ status: i % 2 ? 400 : i ? 409 : 200 });
      }
      expect(await give(kid, parent)).toMatchObject({ status: 429, error: 'slowDown' });
      strict.clock.advance(HOUR);
      expect(await give(kid, parent)).toMatchObject({ status: 409 });
    } finally {
      await strict.close();
    }
  });
});

describe('at the same moment', () => {
  it('a gift that is opened twenty times gives once', async () => {
    const [ada, ben] = await pals();
    for (let round = 0; round < 4; round++) {
      const before = await treats(ben);
      await give(ada, ben, { item: treat });
      const [parcel] = await waiting(ben);
      const answers = await Promise.all(Array.from({ length: 20 }, () => open(ben, parcel!.id)));
      expect(answers.every((a) => a.status === 200)).toBe(true);
      expect(await treats(ben)).toBe(before + 1);
      await hand(world, ada, [{ type: 'item', id: treat, qty: 1 }]);
      world.clock.advance(DAY);
    }
    expect((await ben.ok('GET /v1/player')).state.stats.gifts).toBe(4);
  });

  it('the last treat goes to one of two people', async () => {
    const { parent, kid } = await family(world);
    const sibling = await world.kid(parent);
    for (let round = 0; round < 8; round++) {
      await hand(world, kid, [{ type: 'item', id: treat, qty: 1 }]);
      const both = await Promise.all([give(kid, parent, { item: treat }), give(kid, sibling, { item: treat })]);
      expect(both.map((r) => r.error ?? 'sent').sort()).toEqual(['notEnoughItems', 'sent']);
      expect(await treats(kid)).toBe(0);
      world.clock.advance(DAY);
    }
    expect((await waiting(parent)).length + (await waiting(sibling)).length).toBe(8);
  });

  it('the same gift leaves once', async () => {
    const [ada, ben] = await pals(20);
    for (let round = 0; round < 5; round++) {
      const answers = await Promise.all(Array.from({ length: 6 }, () => give(ada, ben, { item: treat })));
      expect(answers.map((r) => r.error ?? 'sent').sort()).toEqual([...Array(5).fill('dailyCap'), 'sent']);
      expect(await treats(ada)).toBe(20 - round - 1);
      world.clock.advance(DAY);
    }
    expect(await waiting(ben)).toHaveLength(5);
  });

  it('six people get five gifts', async () => {
    const parent = await world.parent();
    const ada = await world.kid(parent);
    const others = [parent];
    for (let i = 0; i < 5; i++) others.push(await world.kid(parent));
    const answers = await Promise.all(others.map((o) => give(ada, o)));
    expect(answers.map((r) => r.error ?? 'sent').sort()).toEqual(['dailyCap', ...Array(5).fill('sent')]);
  });
});

describe('after the end of a friendship', () => {
  it('nothing arrives, also nothing that was on its way', async () => {
    const [ada, ben] = await pals();
    await give(ada, ben, { item: treat });
    await give(ben, ada, { item: treat });
    const [parcel] = await waiting(ben);
    await end(ada, ben);
    for (const phone of [ada, ben]) expect(await waiting(phone)).toEqual([]);
    expect(await open(ben, parcel!.id)).toMatchObject({ status: 404, error: 'notFound' });
    expect(await give(ada, ben)).toMatchObject({ status: 404 });
    expect(await give(ben, ada)).toMatchObject({ status: 404 });
    expect([await treats(ada), await treats(ben)]).toEqual([2, 2]);
  });

  it('what was opened before stays', async () => {
    const [ada, ben] = await pals();
    await give(ada, ben, { item: treat });
    const [parcel] = await waiting(ben);
    await open(ben, parcel!.id);
    await end(ben, ada);
    expect(await treats(ben)).toBe(4);
    expect(await open(ben, parcel!.id)).toMatchObject({ status: 200 });
    expect(await treats(ben)).toBe(4);
  });

  it('holds also when it ends in the middle of giving and opening', async () => {
    const [ada, ben] = await pals(0);
    for (let round = 0; round < 10; round++) {
      await hand(world, ada, [{ type: 'item', id: treat, qty: 1 }]);
      const [had, held] = [await treats(ada), await treats(ben)];
      if (round % 2) await give(ada, ben, { item: treat });
      const [parcel] = await waiting(ben);
      const [step] = await Promise.all([
        parcel ? open(ben, parcel.id) : give(ada, ben, { item: treat }),
        end(round % 3 ? ada : ben, round % 3 ? ben : ada),
      ]);
      expect([200, 404]).toContain(step.status);
      expect(await waiting(ben)).toEqual([]);
      // it was given or it was not, and it arrived or it did not: there is never one more
      if (parcel) expect(await treats(ben)).toBe(held + (step.status === 200 ? 1 : 0));
      else expect(await treats(ada)).toBe(had - (step.status === 200 ? 1 : 0));
      await befriend(world, ada, ben);
      world.clock.advance(DAY);
    }
    expect((await findMismatches(world.db)).mismatches).toEqual([]);
  });
});

it('no word that a child or a grown-up has typed reaches the other family', async () => {
  const one = await family(world);
  await confirmAddress(world, one.parent);
  await one.parent.ok('PATCH /v1/family', { body: { name: 'Quagga456' } });
  const two = await family(world);
  await hand(world, one.kid, [
    { type: 'creature', speciesId: 'soxolo' },
    { type: 'item', id: treat, qty: 1 },
  ]);
  const { state } = await one.kid.ok('GET /v1/player');
  const pet = Object.values(state.creatures).find((c) => c.speciesId === 'soxolo')!;
  const named = await one.kid.play({ type: 'creature.rename', uid: pet.uid, nickname: 'Zebra123' });
  expect(named.results).toMatchObject([{ ok: true }]);
  expect(JSON.stringify(named.state)).toContain('Zebra123');

  world.mails.length = 0;
  const heard: unknown[] = [];
  heard.push((await ask(one.kid, two.kid)).body);
  await sign(world, one.kid);
  heard.push(
    await two.kid.ok('GET /v1/friends'),
    await two.kid.call('POST /v1/friends/:id/accept', { params: { id: one.kid.id } }),
  );
  heard.push(await two.parent.ok('GET /v1/approvals'));
  await sign(world, two.kid);
  await give(one.kid, two.kid, { item: treat });
  heard.push(
    await two.kid.ok('GET /v1/friends'),
    await two.parent.ok('GET /v1/friends', { query: { player: two.kid.id } }),
  );
  heard.push(await two.kid.ok('GET /v1/gifts'));
  heard.push(await two.parent.ok('GET /v1/account/export'));
  await end(one.kid, two.kid);
  await world.settled();
  expect(JSON.stringify(heard)).toContain(one.kid.id);
  for (const word of ['Zebra123', 'Quagga456', one.parent.email]) {
    expect(JSON.stringify(heard)).not.toContain(word);
    expect(JSON.stringify(world.mails.filter((m) => m.to !== one.parent.email))).not.toContain(word);
    expect(world.log.join('')).not.toContain(word);
  }
});
