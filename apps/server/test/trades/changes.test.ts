/** What happens to a trade when something changes between looking, nodding and the yes of a grown-up. */
import type { Command } from '@game/core';
import { BALANCE, DAY, HOUR } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Play } from '../../../../packages/core/test/support/play.ts';
import { befriend, end, family, noticesOf, questionsOf, sign } from '../friends/support.ts';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import type { Shown } from './support.ts';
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
let one: { parent: Phone; kid: Phone };
let two: { parent: Phone; kid: Phone };
let [ada, ben]: [Phone, Phone] = [] as never;
beforeAll(async () => {
  world = await startWorld();
  ({ one, two } = await neighbours(world));
  [ada, ben] = [one.kid, two.kid];
});
afterAll(() => world?.close());

/** Both families say yes. */
const agree = async (): Promise<void> => {
  await sign(world, ada);
  await sign(world, ben);
};
const suspend = (phone: Phone, on: boolean) =>
  world.db.query('UPDATE players SET suspended = $2 WHERE id = $1', [phone.id, on]);
/** Nobody has moved, and nobody is asked any more. */
async function nothingHappened({ id, give, get }: Shown): Promise<void> {
  expect(await statusOf(id, ada, ben)).toBe('cancelled');
  const everybody = [await creaturesOf(ada), await creaturesOf(ben)];
  expect(everybody.flatMap((all) => Object.values(all)).filter(({ origin }) => origin === 'trade')).toEqual([]);
  const [adas, bens] = everybody;
  if (adas![give]) expect(adas![give]!.speciesId).toMatch(/^so/);
  if (bens![get]) expect(bens![get]!.speciesId).toBe('fortling');
  expect([await questionsOf(world, ada), await questionsOf(world, ben)]).toEqual([[], []]);
}

describe('before the last grown-up says yes', () => {
  /** What can happen on the phone of the child that began, who does not think of the trade at all. */
  const normal: Array<[what: string, happens: (table: Shown) => Promise<unknown>]> = [
    ['it goes into the team', ({ give }) => ada.play({ type: 'creature.team', uids: [give] })],
    ['it becomes the buddy', ({ give }) => ada.play({ type: 'creature.buddy', uid: give })],
    ['it becomes a favourite', ({ give }) => ada.play({ type: 'creature.favourite', uid: give, on: true })],
    ['it moves out', ({ give }) => ada.play({ type: 'creature.release', uids: [give] })],
    ['it has a Glow-Up', ({ give }) => change(world, ada, give, { speciesId: 'sockrates' })],
    ['a grown-up switches trades off', () => allow(one.parent, ada, 'off')],
    ['a grown-up allows them only at home', () => allow(two.parent, ben, 'family')],
    ['the support team pauses a child', () => suspend(ben, true)],
    ['the friendship ends', () => end(ada, ben)],
  ];
  it.each(normal)('%s: nobody moves, and it is no error for anybody', async (_, happens) => {
    const table = await nodded(world, ada, ben);
    await sign(world, ada);
    await happens(table);
    await sign(world, ben);
    // only at the moment of the yes: afterwards we want to look
    await suspend(ben, false);
    await nothingHappened(table);
    // no signal: this is no attack
    expect(await world.db.query('SELECT 1 FROM signals')).toEqual([]);
    await ada.play({ type: 'creature.team', uids: [] }, { type: 'creature.buddy', uid: null });
    for (const { parent, kid } of [one, two]) await allow(parent, kid, 'approved');
    if (!(await world.services.friends.related(world.db, ada.id, ben.id))) await befriend(world, ada, ben);
  });

  it('it learns something: a level more is still the one that was shown', async () => {
    const { id, give } = await nodded(world, ada, ben);
    await change(world, ada, give, { level: 4, love: 700, nickname: 'Pippa' });
    await agree();
    expect(await statusOf(id, ada, ben)).toBe('done');
    const moved = Object.values(await creaturesOf(ben)).filter(({ origin }) => origin === 'trade');
    expect(moved).toMatchObject([{ speciesId: 'soxolo', level: 4 }]);
  });

  it('the child is out without network: whoever it has met comes home with it, and only the traded one is gone', async () => {
    const { one, two } = await neighbours(world);
    const { kid } = one;
    const { content } = world.services.live;
    await kid.play({ type: 'starter.choose', speciesId: content.starters[0]! });
    const { give } = await nodded(world, kid, two.kid);
    const { rev, state } = await kid.ok('GET /v1/player');

    const walk = new Play({ content, now: world.clock.now() });
    walk.state = state;
    // this phone has heard nothing, so the one who is about to move comes along
    walk.run({ type: 'creature.buddy', uid: give });
    walk.run({ type: 'outing.start', together: true });
    for (let i = 0; i < 20; i++) {
      walk.walk(110);
      for (const { id } of walk.state.personal) {
        const hello: Command = { type: 'purify.start', from: { kind: 'personal', id }, mode: 'steps' };
        // the lantern can be empty
        if (walk.refused(hello) !== 'accepted') continue;
        walk.run(hello);
        walk.wait(5000).soothe();
      }
    }
    walk.run({ type: 'outing.end' });
    const met = Object.values(walk.state.creatures).filter(({ uid }) => !state.creatures[uid]);
    expect(met.length).toBeGreaterThan(3);

    // at home the grown-ups say yes, in the middle of the walk
    world.clock.advance(Math.round((walk.now - world.clock.now()) / 2));
    await sign(world, kid);
    await sign(world, two.kid);
    expect(await creaturesOf(kid)).not.toHaveProperty([give]);

    world.clock.set(walk.now);
    const queue = walk.tape.flatMap(({ cmd, ctx }) => kid.queue([cmd], ctx.now, ctx.tz));
    const { body } = await kid.sync(rev, queue);
    expect(body.results.flatMap(({ error }, i) => (error ? [queue[i]!.cmd.type] : []))).toEqual(['creature.buddy']);
    const home = (await kid.ok('GET /v1/player')).state;
    expect(met.filter(({ uid, speciesId }) => home.creatures[uid]?.speciesId !== speciesId)).toEqual([]);
    expect(home.creatures).not.toHaveProperty([give]);
    expect(Object.values(home.creatures).filter(({ origin }) => origin === 'trade')).toMatchObject([
      { speciesId: 'fortling' },
    ]);
    expect(home.stats.meters).toBe(walk.state.stats.meters);
  });
});

describe('before the second nod', () => {
  it('nobody asks a grown-up about something that cannot happen any more', async () => {
    const { id, give, get } = await shown(world, ada, ben);
    await good(nod(ada, id, get));
    await ada.play({ type: 'creature.team', uids: [give] });
    await world.settled();
    world.mails.length = 0;
    const heard = await noticesOf(world, async () => {
      // the reply is the trade as it is now, and no error
      expect((await good(nod(ben, id, give))).status).toBe('cancelled');
    });
    expect(heard).toEqual([{ topic: 'trade', players: [ada.id, ben.id] }]);
    await world.settled();
    expect(world.mails).toEqual([]);
    expect([await questionsOf(world, ada), await questionsOf(world, ben)]).toEqual([[], []]);
    // the same nod again gets the same answer
    expect((await good(nod(ben, id, give))).status).toBe('cancelled');
    await ada.play({ type: 'creature.team', uids: [] });
  });

  it('two grown-ups see at once that it was not possible', async () => {
    const [mia, tom] = [await world.parent(), await world.parent()];
    await befriend(world, mia, tom);
    const { id, give, get } = await shown(world, mia, tom);
    await good(nod(mia, id, get));
    await change(world, tom, get, { speciesId: 'sockrates' });
    expect((await good(nod(tom, id, give))).status).toBe('cancelled');
    expect(Object.keys(await creaturesOf(mia))).toContain(give);
    expect(Object.keys(await creaturesOf(tom))).toContain(get);
  });

  it('a uid never becomes somebody else on the same table, not even by a detour', async () => {
    const [[give], [get, detour]] = [
      await guests(world, ada, 'soxolo'),
      await guests(world, ben, 'soxolo', 'fortling'),
    ];
    const { id } = await good(offer(ada, ben, give!));
    await good(answer(ben, id, get!));
    // Ada looks at the small one and is about to nod. In the meantime it has a Glow-Up and lies down again
    await change(world, ben, get!, { speciesId: 'sockrates' });
    expect((await answer(ben, id, get!)).error).toBe('conflict');
    await good(answer(ben, id, detour!));
    expect((await answer(ben, id, get!)).error).toBe('conflict');
    expect((await nod(ada, id, get!)).error).toBe('conflict');
    await good(leave(ben, id));
    // on a new table everybody sees who it is now
    const { id: fresh } = await good(offer(ada, ben, give!));
    expect((await good(answer(ben, fresh, get!))).to.offer!.speciesId).toBe('sockrates');
    await good(leave(ben, fresh));
  });

  it('the first one may change its mind and take the second one back', async () => {
    const [[give], [get, other]] = [await guests(world, ada, 'soxolo'), await guests(world, ben, 'fortling', 'soxolo')];
    const { id } = await good(offer(ada, ben, give!));
    for (const uid of [get!, other!, get!]) expect((await good(answer(ben, id, uid))).to.offer!.uid).toBe(uid);
    expect((await good(nod(ada, id, get!))).from.confirmed).toBe(true);
    await good(leave(ben, id));
  });
});

describe('time', () => {
  it('a trade that nobody has touched for a week has gone to sleep', async () => {
    const { tradeDays } = BALANCE.limits;
    const { id, give, get } = await shown(world, ada, ben);
    world.clock.advance(tradeDays * DAY - 1);
    expect(await statusOf(id, ada, ben)).toBe('answered');
    world.clock.advance(1);
    expect(await statusOf(id, ada, ben)).toBe('expired');
    for (const step of [answer(ben, id, get), nod(ada, id, get)]) expect((await step).error).toBe('conflict');
    // leaving it is fine and changes nothing
    await good(leave(ada, id));
    expect(await statusOf(id, ada, ben)).toBe('expired');
    // both are free for another table, and the same one for the same friend is a new table, too
    await good(leave(ben, (await good(offer(ben, ada, get))).id));
    const again = await good(offer(ada, ben, give));
    expect([again.id === id, again.status]).toEqual([false, 'open']);
    await good(leave(ada, again.id));
  });

  it('tables that have gone to sleep take no room from new ones', async () => {
    const { tradeDays, tradesOpen } = BALANCE.limits;
    const many = await guests(world, ada, ...Array.from({ length: tradesOpen + 1 }, () => 'soxolo'));
    for (const uid of many.slice(0, tradesOpen)) await good(offer(ada, ben, uid));
    const another = many[tradesOpen]!;
    expect((await offer(ada, ben, another)).error).toBe('busy');
    world.clock.advance(tradeDays * DAY);
    await good(leave(ada, (await good(offer(ada, ben, another))).id));
  });

  it('grown-ups have a week of their own, counted from the second nod', async () => {
    const { tradeDays } = BALANCE.limits;
    const { id, give, get } = await shown(world, ada, ben);
    world.clock.advance(tradeDays * DAY - HOUR);
    await good(nod(ada, id, get));
    await good(nod(ben, id, give));
    world.clock.advance(tradeDays * DAY - HOUR);
    await sign(world, ada);
    const [question] = await questionsOf(world, ben);
    expect(await two.parent.ok('GET /v1/approvals')).toHaveLength(1);
    world.clock.advance(HOUR);
    expect(await statusOf(id, ada, ben)).toBe('expired');
    expect(await two.parent.ok('GET /v1/approvals')).toEqual([]);
    expect((await two.parent.ok('GET /v1/me')).pendingApprovals).toBe(0);
    const late = await two.parent.call('POST /v1/approvals/:id', {
      params: { id: question!.id },
      body: { approve: true },
    });
    expect(late.error).toBe('notFound');
    expect(Object.keys(await creaturesOf(ada))).toContain(give);
    expect(Object.keys(await creaturesOf(ben))).toContain(get);
  });
});

describe('a few trades a day', () => {
  const { tradesPerDay } = BALANCE.limits;

  it('count for whoever acts, on both sides, until the next local day', async () => {
    const { parent, kid } = await family(world);
    // the evening in Mexico is tomorrow in UTC
    const evening = Date.UTC(2027, 5, 11, 3, 0);
    world.clock.set(Math.max(world.clock.now(), evening));
    const queue = kid.queue([{ type: 'tick', activeMs: 0 }], world.clock.now(), -360);
    await kid.ok('POST /v1/player/sync', { body: { rev: (await kid.ok('GET /v1/player')).rev, commands: queue } });
    const early = await shown(world, parent, kid);
    for (let i = 0; i < tradesPerDay; i++) {
      // now this way round, now the other
      const table = i % 2 ? await nodded(world, kid, parent) : await nodded(world, parent, kid);
      await sign(world, kid);
      expect(await statusOf(table.id, kid, parent)).toBe('done');
    }
    const [[mine], [hers]] = [await guests(world, kid, 'soxolo'), await guests(world, parent, 'fortling')];
    expect((await offer(kid, parent, mine!)).error).toBe('dailyCap');
    expect((await offer(parent, kid, hers!)).error).toBe('dailyCap');
    // also at a table that was there before
    expect((await answer(kid, early.id, mine!)).error).toBe('dailyCap');
    expect((await nod(kid, early.id, early.give)).error).toBe('dailyCap');
    expect((await nod(parent, early.id, early.get)).error).toBe('dailyCap');
    expect(await seen(early.id, kid, parent)).toMatchObject({ from: { confirmed: false }, to: { confirmed: false } });
    // midnight in UTC changes nothing for the child, but its mother lives by another clock
    world.clock.advance(2 * HOUR);
    expect((await offer(kid, parent, mine!)).error).toBe('dailyCap');
    world.clock.advance(2 * HOUR);
    expect((await good(nod(kid, early.id, early.give))).to.confirmed).toBe(true);
    await good(leave(kid, (await good(offer(kid, parent, mine!))).id));
  });

  it('count for somebody who has never played, or not today', async () => {
    const [mia, tom] = [await world.parent(), await world.parent()];
    await befriend(world, mia, tom);
    for (let i = 0; i < tradesPerDay; i++) await nodded(world, mia, tom);
    const [uid] = await guests(world, mia, 'soxolo');
    expect((await offer(mia, tom, uid!)).error).toBe('dailyCap');
    world.clock.advance(DAY);
    await good(leave(mia, (await good(offer(mia, tom, uid!))).id));
  });

  it('nobody nods on many tables first and lets the others finish them', async () => {
    const mia = await world.parent();
    const friends = [];
    for (let i = 0; i < 2; i++) {
      const friend = await world.parent();
      await befriend(world, mia, friend);
      friends.push(friend);
    }
    const [tom, eva] = friends as [Phone, Phone];
    const last = await shown(world, eva, mia);
    await good(nod(mia, last.id, last.give));
    for (let i = 0; i < tradesPerDay; i++) await nodded(world, tom, mia);
    // Eva has traded nothing today, and hears only that it is not possible
    expect(await nod(eva, last.id, last.get)).toMatchObject({ status: 409, error: 'notReady' });
    expect(await statusOf(last.id, mia, eva)).toBe('answered');
    world.clock.advance(DAY);
    expect((await good(nod(eva, last.id, last.get))).status).toBe('done');
  });

  it('are not asked when a grown-up says yes: that may be the next morning', async () => {
    const { parent, kid } = await family(world);
    const waiting = await nodded(world, kid, parent);
    const [question] = await questionsOf(world, kid);
    const aunt = await world.parent({ familyCode: (await parent.ok('POST /v1/family/invite')).code });
    for (let i = 0; i < tradesPerDay; i++) {
      const { id } = await nodded(world, kid, aunt);
      const [newest] = (await questionsOf(world, kid)).filter((q) => q.id !== question!.id);
      await parent.ok('POST /v1/approvals/:id', { params: { id: newest!.id }, body: { approve: true } });
      expect(await statusOf(id, kid, aunt)).toBe('done');
    }
    await parent.ok('POST /v1/approvals/:id', { params: { id: question!.id }, body: { approve: true } });
    expect(await statusOf(waiting.id, kid, parent)).toBe('done');
  });
});
