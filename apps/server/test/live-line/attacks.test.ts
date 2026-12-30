/** What the second pair of eyes tried: many things in the same moment, phones that lie, a stop in the middle. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { befriend } from '../friends/support.ts';
import type { LineWorld, Talk } from './support.ts';
import { begin, call, move, pass, prepare, SECOND, STAGE, secondPhone, sitDown, startLineWorld } from './support.ts';

let world: LineWorld;
beforeAll(async () => {
  world = await startLineWorld();
});
afterAll(() => world?.close());

/** Every question "may these two families meet?" waits until the test lets it go, in the order in which they come. */
function holdQuestions() {
  const { friends } = world.services;
  const real = friends.familiesMayMeet.bind(friends);
  const waiting: Array<() => void> = [];
  let asked = 0;
  friends.familiesMayMeet = async (one, two) => {
    const yes = await real(one, two);
    await new Promise<void>((go) => {
      waiting.push(go);
      asked++;
    });
    return yes;
  };
  return {
    /** Waits until so many questions have been asked in all. */
    asked: (count: number) => expect.poll(() => asked).toBe(count),
    /** Lets the oldest one go, or another one first. */
    answer: (at = 0) => waiting.splice(at, 1)[0]!(),
    end() {
      friends.familiesMayMeet = real;
      for (const go of waiting.splice(0)) go();
    },
  };
}

/** What the phone shows: the members of its table. */
const seen = (talk: Talk): string[] | null => {
  const last = talk.heard.findLast((m) => m.t === 'party' || m.t === 'party.closed');
  return last?.t === 'party' ? last.members.map((m) => m.playerId) : null;
};
const tables = (): number => world.services.parties.size;

describe('two phones of one player', () => {
  it('leave no empty chair behind when they run between two tables', async () => {
    const parent = await world.parent();
    const [kidA, kidB, late] = [await world.kid(parent), await world.kid(parent), await world.kid(parent)];
    const [one, two] = [await call(world, parent), await call(world, await secondPhone(world, parent))];
    const [a, b, c] = [await call(world, kidA), await call(world, kidB), await call(world, late)];
    const before = tables();
    const [codeA, codeB] = [await sitDown(a), await sitDown(b)];
    const questions = holdQuestions();
    // table A: this player, then a sister, then this player once more with the other phone
    one.say({ t: 'party.join', code: codeA });
    await questions.asked(1);
    c.say({ t: 'party.join', code: codeA });
    two.say({ t: 'party.join', code: codeA });
    await new Promise((resolve) => setTimeout(resolve, 100));
    questions.answer();
    await one.next('party');
    await questions.asked(2);
    // the sister is still on her way, and the first phone goes over to table B
    one.say({ t: 'party.join', code: codeB });
    await questions.asked(3);
    questions.end();
    const talks = [one, two, a, b, c];
    for (let twice = 0; twice < 2; twice++) for (const talk of talks) await talk.answered(world);

    // whichever phone was the last one: everybody tells the same story, and nobody sits there twice
    const mine = seen(one);
    expect(seen(two)).toEqual(mine);
    const chairs = [seen(a), seen(b)].flatMap((ids) => ids!.filter((id) => id === parent.id));
    expect(chairs).toHaveLength(mine ? 1 : 0);
    expect(world.services.parties.needs(parent.id)).toBe(mine !== null);
    for (const talk of talks) talk.say({ t: 'party.leave' });
    for (const talk of talks) await talk.answered(world);
    expect(tables()).toBe(before);
    await Promise.all(talks.map((t) => t.hangUp()));
  });
});

describe('somebody who has gone over to another table', () => {
  it('hears nothing more of the Cheer-Off that began there', async () => {
    const parent = await world.parent();
    const [kid, sister, other] = [await world.kid(parent), await world.kid(parent), await world.kid(parent)];
    const phones = [parent, kid, sister];
    const players = [];
    for (const [i, phone] of phones.entries())
      players.push({ uids: await prepare(world, phone, { open: i === 0 }), talk: await call(world, phone) });
    const [host, mover, third] = players.map((p) => p.talk) as [Talk, Talk, Talk];
    const next = await call(world, other);
    await sitDown(host, mover, third);
    const code = await sitDown(next);
    host.say({ t: 'coop.open', stage: STAGE });
    for (const { talk, uids } of players) talk.say({ t: 'coop.ready', uids });
    await host.next('coop.room', (r) => r.ready.length === 3);

    const questions = holdQuestions();
    mover.say({ t: 'party.join', code });
    await questions.asked(1);
    // the Cheer-Off is about to begin, and exactly then the other table says yes
    const { players: book } = world.services;
    const read = book.read.bind(book);
    book.read = async (db, id) => {
      const row = await read(db, id);
      if (id === kid.id) {
        book.read = read;
        questions.end();
        await mover.next('party', (p) => p.members[0]!.playerId === other.id);
      }
      return row;
    };
    const since = mover.mark();
    host.say({ t: 'coop.begin' });
    const start = await host.next('coop.start');
    await third.next('coop.start');
    await host.answered(world);
    await mover.answered(world);
    expect(since().flatMap((m) => (m.t.startsWith('coop') ? [m.t] : []))).toEqual([]);
    expect(seen(mover)).toEqual([other.id, kid.id]);
    // the others play on without that lane
    const update = await move(host, start);
    expect(update!.match.lanes.map((l) => l.phase === 'out')).toEqual([false, true, false]);
    await Promise.all([host, mover, third, next].map((t) => t.hangUp()));
  });
});

describe('somebody on the way to a chair', () => {
  it('does not sit down at a table that everybody has left meanwhile', async () => {
    const parent = await world.parent();
    const phones = [parent, await world.kid(parent), await world.kid(parent)];
    const talks = await Promise.all(phones.map((phone) => call(world, phone)));
    const [mum, sister, late] = talks as [Talk, Talk, Talk];
    const before = tables();
    const [old, next] = [await sitDown(mum), await sitDown(sister)];
    const questions = holdQuestions();
    late.say({ t: 'party.join', code: old });
    await questions.asked(1);
    mum.say({ t: 'party.join', code: next });
    await questions.asked(2);
    questions.answer(1);
    await mum.next('party', (p) => p.members.length === 2);
    questions.end();
    expect(await late.no()).toBe('code');
    expect(seen(late)).toBeNull();
    expect(world.services.parties.needs(phones[2]!.id)).toBe(false);
    expect(tables()).toBe(before + 1);
    await Promise.all(talks.map((t) => t.hangUp()));
  });
});

describe('a friendship that a child has taken along', () => {
  it('is noticed while somebody of its family is on the way to the chair', async () => {
    // both families at the table know the third one, one of them only through the child
    const [a, b, c] = [await world.parent(), await world.parent(), await world.parent()];
    const kid = await world.kid(c);
    await befriend(world, a, b);
    await befriend(world, a, kid);
    await befriend(world, b, c);
    const [ta, tb, tc] = [await call(world, a), await call(world, b), await call(world, c)];
    const code = await sitDown(ta, tb);
    const questions = holdQuestions();
    tc.say({ t: 'party.join', code });
    await questions.asked(1);
    questions.answer();
    await questions.asked(2);
    await c.ok('DELETE /v1/family/players/:id', { params: { id: kid.id }, body: { password: c.password } });
    await tc.next('notify', (n) => n.topic === 'family');
    questions.end();
    await tc.next('party.closed', () => seen(tc) === null && tc.heard.some((m) => m.t === 'party'));
    await ta.answered(world);
    expect(seen(ta)).toEqual([a.id, b.id]);
    await Promise.all([ta, tb, tc].map((t) => t.hangUp()));
  });
});

describe('a Cheer-Off', () => {
  it('begins once when the host presses twice on two phones', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    const uids = [await prepare(world, parent, { open: true }), await prepare(world, kid)];
    const [host, tablet] = [await call(world, parent), await call(world, await secondPhone(world, parent))];
    const child = await call(world, kid);
    await sitDown(host, child);
    host.say({ t: 'coop.open', stage: STAGE });
    host.say({ t: 'coop.ready', uids: uids[0]! });
    child.say({ t: 'coop.ready', uids: uids[1]! });
    await tablet.next('coop.room', (r) => r.ready.length === 2);
    for (const talk of [host, host, tablet, tablet]) talk.say({ t: 'coop.begin' });
    for (const talk of [host, tablet, child]) await talk.answered(world);
    const starts = child.heard.flatMap((m) => (m.t === 'coop.start' ? [m.match.seed] : []));
    expect(starts).toHaveLength(1);
    // the same touch on both phones is one move, not two
    const seedOf = (talk: Talk) => talk.heard.flatMap((m) => (m.t === 'coop.start' ? [m.match.seed] : []));
    expect([seedOf(host), seedOf(tablet)]).toEqual([starts, starts]);
    for (const talk of [host, tablet]) talk.say({ t: 'coop.act', action: { lane: 0, do: 'cheer', timing: 0.5 } });
    for (const talk of [host, tablet, child]) await talk.answered(world);
    expect(child.heard.filter((m) => m.t === 'coop.update')).toHaveLength(1);
    await Promise.all([host, tablet, child].map((t) => t.hangUp()));
  });

  it('is not held up by two who have put their phones away', async () => {
    const parent = await world.parent();
    const phones = [parent, await world.kid(parent), await world.kid(parent)];
    const players = [];
    for (const [i, phone] of phones.entries()) {
      const uids = await prepare(world, phone, { open: i === 0, level: i ? 10 : 1 });
      players.push({ uids: i ? uids : uids.slice(0, 1), talk: await call(world, phone) });
    }
    const [host, a, b] = players.map((p) => p.talk) as [Talk, Talk, Talk];
    await sitDown(host, a, b);
    const [start] = await begin(host, players);
    // the only friend of the host rests, the two others look out of the window
    while (await move(host, start!, 0, -1));
    const since = host.mark();
    const quiet = async (): Promise<void> => {
      for (const talk of [host, a, b]) await talk.answered(world);
    };
    await pass(world, 59 * SECOND);
    await quiet();
    expect(since().filter((m) => m.t === 'coop.update')).toEqual([]);
    for (let i = 0; i < 200 && !since().some((m) => m.t === 'coop.end'); i++) {
      await pass(world, 2 * SECOND);
      if (i % 10 === 0) await quiet();
    }
    const updates = since().flatMap((m) => (m.t === 'coop.update' ? [m] : []));
    // both of them got help, one after the other
    const lanes = new Set(updates.flatMap((u) => u.events.flatMap((e) => ('lane' in e ? [e.lane] : []))));
    expect([...lanes].sort()).toEqual([1, 2]);
    expect(since().find((m) => m.t === 'coop.end')).toMatchObject({ won: true });
    await Promise.all([host, a, b].map((t) => t.hangUp()));
  });
});
