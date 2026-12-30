/** Who may sit together, for how long, and what everybody hears about it. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { befriend, end as endFriendship, noticesOf } from '../friends/support.ts';
import type { Phone } from '../support/phone.ts';
import type { LineWorld, Talk } from './support.ts';
import { call, gone, holdQuestions, MINUTE, pass, SECOND, sitDown, startLineWorld } from './support.ts';

let world: LineWorld;
beforeAll(async () => {
  world = await startLineWorld();
});
afterAll(() => world?.close());

/** A grown-up and some children, each with an open line. */
async function home(kids: number): Promise<{ phones: Phone[]; talks: Talk[] }> {
  const parent = await world.parent();
  const phones = [parent];
  for (let i = 0; i < kids; i++) phones.push(await world.kid(parent));
  // that the family has grown may arrive later than the answer: nobody here should hear it in the middle of something else
  await noticesOf(world, async () => {});
  const talks: Talk[] = [];
  for (const phone of phones) talks.push(await call(world, phone));
  return { phones, talks };
}
const ids = (phones: Phone[]): string[] => phones.map((p) => p.id);
/** The last table that this phone has heard of. */
const seen = (talk: Talk): string[] | null => {
  const last = talk.heard.findLast((m) => m.t === 'party' || m.t === 'party.closed');
  return last?.t === 'party' ? last.members.map((m) => m.playerId) : null;
};
const tables = (): number => world.services.parties.size;
/** Gets up and waits for the answer. */
async function getUp(talk: Talk): Promise<void> {
  talk.say({ t: 'party.leave' });
  await talk.next('party.closed');
}
async function bye(...talks: Talk[]): Promise<void> {
  for (const talk of talks) await getUp(talk);
  await Promise.all(talks.map((t) => t.hangUp()));
}

describe('a table', () => {
  it('has four chairs, a code of four signs and one host', async () => {
    const { phones, talks } = await home(4);
    const [a, b, c, d, e] = talks as [Talk, Talk, Talk, Talk, Talk];
    const code = await sitDown(a, b, c, d);
    expect(code).toMatch(/^[BCDFGHJKMNPQRSTVWXYZ2-9]{4}$/);
    for (const talk of [a, b, c, d]) expect(seen(talk)).toEqual(ids(phones.slice(0, 4)));
    const last = d.heard.findLast((m) => m.t === 'party');
    expect(last?.t === 'party' && last.members.map((m) => m.host)).toEqual([true, false, false, false]);
    e.say({ t: 'party.join', code });
    expect(await e.no()).toBe('full');
    // as a child types it
    b.say({ t: 'party.leave' });
    await b.next('party.closed');
    e.say({ t: 'party.join', code: ` ${code.slice(0, 2).toLowerCase()}-${code.slice(2).toLowerCase()}` });
    await e.next('party');
    expect(seen(e)).toEqual(ids([phones[0]!, phones[2]!, phones[3]!, phones[4]!]));
    const before = tables();
    await Promise.all([a, c, d, e].map(getUp));
    expect(tables()).toBe(before - 1);
    await Promise.all(talks.map((t) => t.hangUp()));
  }, 20_000);

  it('gives the last chair to one of two who come at the same moment', async () => {
    const { talks } = await home(4);
    const code = await sitDown(talks[0]!, talks[1]!, talks[2]!);
    const [d, e] = [talks[3]!, talks[4]!];
    for (const talk of [d, e]) talk.say({ t: 'party.join', code });
    await Promise.all([d.answered(world), e.answered(world)]);
    expect([d, e].map((t) => seen(t)?.length ?? 0).sort()).toEqual([0, 4]);
    expect([...d.heard, ...e.heard].filter((m) => m.t === 'error')).toMatchObject([{ code: 'full' }]);
    await bye(...talks);
  });

  it('makes whoever sits there longest the host when the host goes', async () => {
    const { phones, talks } = await home(2);
    const [a, b, c] = talks as [Talk, Talk, Talk];
    await sitDown(a, b, c);
    a.say({ t: 'party.leave' });
    await a.next('party.closed');
    const { members } = await c.next('party', (p) => p.members.length === 2);
    expect(members.map((m) => [m.playerId, m.host])).toEqual([
      [phones[1]!.id, true],
      [phones[2]!.id, false],
    ]);
    await bye(...talks);
  });

  it('is shared by all phones of one player', async () => {
    const { phones, talks } = await home(1);
    const [mum, kid] = talks as [Talk, Talk];
    const tablet = world.phone();
    tablet.session = await tablet.ok('POST /v1/auth/login', {
      body: {
        email: phones[0]!.email,
        password: phones[0]!.password,
        deviceId: tablet.deviceId,
        work: await tablet.work(),
      },
    });
    const second = await call(world, tablet);
    // both at the same moment: one table
    const before = tables();
    for (const talk of [mum, second]) talk.say({ t: 'party.create' });
    const codes = [(await mum.next('party')).code, (await second.next('party')).code];
    expect(codes[0]).toBe(codes[1]);
    expect(tables()).toBe(before + 1);
    kid.say({ t: 'party.join', code: codes[0]! });
    for (const talk of [mum, second, kid])
      expect((await talk.next('party', (p) => p.members.length === 2)).members).toHaveLength(2);
    kid.say({ t: 'emote', id: 'hug' });
    for (const talk of [mum, second, kid])
      expect(await talk.next('emote')).toEqual({ t: 'emote', from: phones[1]!.id, id: 'hug' });
    // one of them may go to sleep, or log out for good
    await mum.hangUp();
    for (let i = 0; i < 6; i++) {
      await pass(world, MINUTE);
      await second.answered(world);
    }
    expect(seen(second)).toHaveLength(1);
    const [here, child] = [await call(world, phones[0]!), await call(world, phones[1]!)];
    child.say({ t: 'party.join', code: codes[0]! });
    await child.next('party', (p) => p.members.length === 2);
    await here.answered(world);
    await tablet.ok('POST /v1/auth/logout');
    expect(await second.end()).toBe(1008);
    await here.answered(world);
    expect(seen(here)).toHaveLength(2);
    await Promise.all([kid.hangUp(), child.hangUp()]);
    await bye(here);
  });

  it('stays while another phone of the player has come back, whatever happens to the old one', async () => {
    const phone = await world.parent();
    const old = await call(world, phone);
    await sitDown(old);
    await old.hangUp();
    await gone(world, phone);
    const tablet = world.phone();
    tablet.session = await tablet.ok('POST /v1/auth/login', {
      body: { email: phone.email, password: phone.password, deviceId: tablet.deviceId, work: await tablet.work() },
    });
    const talk = await call(world, tablet);
    await talk.next('party');
    await phone.ok('POST /v1/auth/logout');
    await talk.answered(world);
    expect(seen(talk)).toEqual([phone.id]);
    await bye(talk);
  });

  it('is one table, also when two phones of a player lay it while the database is slow', async () => {
    const phone = await world.parent();
    const tablet = world.phone();
    tablet.session = await tablet.ok('POST /v1/auth/login', {
      body: { email: phone.email, password: phone.password, deviceId: tablet.deviceId, work: await tablet.work() },
    });
    const talks = [await call(world, phone), await call(world, tablet)];
    const { players } = world.services;
    const read = players.read.bind(players);
    let waiting = 0;
    let bothAreHere = (): void => {};
    const both = new Promise<void>((resolve) => {
      bothAreHere = resolve;
    });
    players.read = async (db, id) => {
      if (++waiting === 2) bothAreHere();
      await both;
      return read(db, id);
    };
    const before = tables();
    for (const talk of talks) talk.say({ t: 'party.create' });
    for (const talk of talks) await talk.next('party');
    players.read = read;
    for (const talk of talks) await talk.answered(world);
    expect(tables()).toBe(before + 1);
    expect(new Set(talks.flatMap((t) => t.heard.flatMap((m) => (m.t === 'party' ? [m.code] : [])))).size).toBe(1);
    await bye(...talks);
  });

  it('is gone when the last one gets up while somebody is on the way', async () => {
    const { phones, talks } = await home(1);
    const [mum, kid] = talks as [Talk, Talk];
    const code = await sitDown(mum);
    const { players } = world.services;
    const read = players.read.bind(players);
    players.read = async (db, id) => {
      players.read = read;
      expect(id).toBe(phones[1]!.id);
      await getUp(mum);
      return read(db, id);
    };
    kid.say({ t: 'party.join', code });
    expect(await kid.no()).toBe('code');
    expect(seen(kid)).toBeNull();
    await bye(...talks);
  });

  it('lets somebody move to another table, and only when that one says yes', async () => {
    const { phones, talks } = await home(2);
    const [a, b, c] = talks as [Talk, Talk, Talk];
    await sitDown(a, b);
    c.say({ t: 'party.create' });
    const { code } = await c.next('party');
    b.say({ t: 'party.join', code: 'BBBB' });
    expect(await b.no()).toBe('code');
    expect(seen(b)).toEqual(ids([phones[0]!, phones[1]!]));
    const since = b.mark();
    b.say({ t: 'party.join', code });
    await c.next('party', (p) => p.members.length === 2);
    await a.next('party', (p) => p.members.length === 1);
    await b.answered(world);
    expect(since().flatMap((m) => (m.t === 'party' || m.t === 'party.closed' ? [m.t] : []))).toEqual([
      'party.closed',
      'party',
    ]);
    expect(seen(b)).toEqual(ids([phones[2]!, phones[1]!]));
    await bye(...talks);
  });
});

describe('a tunnel', () => {
  it('leaves no chair behind for somebody who hangs up while sitting down', async () => {
    const { phones, talks } = await home(1);
    const [mum, kid] = talks as [Talk, Talk];
    const code = await sitDown(mum);
    const { friends, players } = world.services;
    const mayMeet = friends.familiesMayMeet.bind(friends);
    friends.familiesMayMeet = async (one, two) => {
      friends.familiesMayMeet = mayMeet;
      await kid.hangUp();
      await gone(world, phones[1]!);
      return mayMeet(one, two);
    };
    kid.say({ t: 'party.join', code });
    await gone(world, phones[1]!);
    await mum.answered(world);
    expect(seen(mum)).toHaveLength(1);
    expect(world.services.parties.needs(phones[1]!.id)).toBe(false);

    // the same for whoever lays the table
    const back = await call(world, phones[1]!);
    const read = players.read.bind(players);
    players.read = async (db, id) => {
      players.read = read;
      await back.hangUp();
      await gone(world, phones[1]!);
      return read(db, id);
    };
    const before = tables();
    back.say({ t: 'party.create' });
    await gone(world, phones[1]!);
    await mum.answered(world);
    expect(tables()).toBe(before);
    await bye(mum);
  });

  it('keeps the chair for three minutes', async () => {
    const { phones, talks } = await home(1);
    const [a, b] = talks as [Talk, Talk];
    await sitDown(a, b);
    const since = a.mark();
    await b.hangUp();
    await gone(world, phones[1]!);
    for (let i = 0; i < 2; i++) {
      await pass(world, MINUTE);
      await a.answered(world);
    }
    const back = await call(world, phones[1]!);
    expect((await back.next('party')).members).toHaveLength(2);
    // nobody has heard that somebody was missing
    expect(since().filter((m) => m.t !== 'pong')).toEqual([]);

    await back.hangUp();
    await gone(world, phones[1]!);
    for (let i = 0; i < 3; i++) {
      await a.answered(world);
      expect(seen(a)).toHaveLength(2);
      await pass(world, MINUTE);
    }
    await a.next('party', (p) => p.members.length === 1);
    const late = await call(world, phones[1]!);
    await late.answered(world);
    expect(seen(late)).toBeNull();
    await bye(a, late);
  });

  it('tells first where somebody sits, and then what happens there', async () => {
    const { phones, talks } = await home(2);
    const [mum, kid, late] = talks as [Talk, Talk, Talk];
    const code = await sitDown(mum, kid);
    await kid.hangUp();
    await gone(world, phones[1]!);
    const questions = holdQuestions(world);
    // the table is busy with somebody else while this phone comes back and its mother waves
    late.say({ t: 'party.join', code });
    await questions.asked(1);
    const back = await call(world, phones[1]!);
    mum.say({ t: 'emote', id: 'hi' });
    await mum.next('emote');
    // nor does a present jump the queue
    const { notices } = world.services;
    await noticesOf(world, () => notices.send(world.db, { topic: 'gift', players: [phones[1]!.id] }));
    // the lines answer a notice a moment after it has come
    await new Promise((resolve) => setImmediate(resolve));
    questions.end();
    await back.next('party', (p) => p.members.length === 3);
    await back.answered(world);
    expect(back.heard.flatMap((m) => (m.t === 'notify' ? [m.topic] : m.t === 'pong' ? [] : [m.t]))).toEqual([
      'ready',
      'party',
      'state',
      'gift',
    ]);
    await bye(mum, back, late);
  });

  it('frees the chair at once when somebody logs out there', async () => {
    const { phones, talks } = await home(1);
    const [a, b] = talks as [Talk, Talk];
    await sitDown(a, b);
    await b.hangUp();
    await gone(world, phones[1]!);
    await phones[1]!.ok('POST /v1/auth/logout');
    expect((await a.next('party', (p) => p.members.length === 1)).members[0]!.playerId).toBe(phones[0]!.id);
    await bye(a);
  });
});

describe('who may sit together', () => {
  it('are families in which every two know each other', async () => {
    const [a, b, c] = [await home(0), await home(0), await home(0)];
    const [ta, tb, tc] = [a.talks[0]!, b.talks[0]!, c.talks[0]!];
    const [pa, pb, pc] = [a.phones[0]!, b.phones[0]!, c.phones[0]!];
    const code = await sitDown(ta);
    // a stranger hears nothing about who sits there
    tc.say({ t: 'party.join', code });
    expect(await tc.no()).toBe('forbidden');
    expect(seen(tc)).toBeNull();
    await befriend(world, pa, pb);
    await befriend(world, pa, pc);
    tb.say({ t: 'party.join', code });
    await tb.next('party');
    // the host knows c, but b does not
    tc.say({ t: 'party.join', code });
    expect(await tc.no()).toBe('forbidden');
    await befriend(world, pb, pc);
    tc.say({ t: 'party.join', code });
    await tc.next('party');
    expect(seen(ta)).toHaveLength(3);

    // a friendship ends at the table: whoever sat down later goes, and nobody is told why
    await endFriendship(pb, pc);
    await tc.next('party.closed');
    await tc.answered(world);
    await ta.next('party', (p) => p.members.length === 2);
    expect(seen(ta)).toEqual([pa.id, pb.id]);
    expect(seen(tc)).toBeNull();
    expect(tc.heard.filter((m) => m.t === 'error')).toHaveLength(2);
    await bye(ta, tb, tc);
  }, 20_000);

  it('are the families, also when the two friends themselves are not there', async () => {
    const [a, b] = [await home(1), await home(1)];
    await befriend(world, a.phones[0]!, b.phones[0]!);
    await sitDown(a.talks[1]!, b.talks[1]!);
    await endFriendship(a.phones[0]!, b.phones[0]!);
    await b.talks[1]!.next('party.closed');
    expect((await a.talks[1]!.next('party', (p) => p.members.length === 1)).members).toHaveLength(1);
    await bye(...a.talks, ...b.talks);
  });

  it('does not let two strangers in who come at the same moment', async () => {
    const [a, b, c] = [await home(0), await home(0), await home(0)];
    await befriend(world, a.phones[0]!, b.phones[0]!);
    await befriend(world, a.phones[0]!, c.phones[0]!);
    const code = await sitDown(a.talks[0]!);
    const { friends } = world.services;
    const real = friends.familiesMayMeet.bind(friends);
    friends.familiesMayMeet = async (one, two) => {
      const yes = await real(one, two);
      // the other one asks as well before this one sits
      await new Promise((resolve) => setTimeout(resolve, 100));
      return yes;
    };
    const both = [b.talks[0]!, c.talks[0]!];
    for (const talk of both) talk.say({ t: 'party.join', code });
    for (const talk of both) await talk.answered(world);
    friends.familiesMayMeet = real;
    expect(seen(a.talks[0]!)).toHaveLength(2);
    expect(both.map((t) => seen(t)?.length ?? 0).sort()).toEqual([0, 2]);
    expect(both.flatMap((t) => t.heard.filter((m) => m.t === 'error'))).toMatchObject([{ code: 'forbidden' }]);
    await bye(...a.talks, ...both);
  });

  it('are not opened to a whole family by somebody whom the support has paused', async () => {
    const [a, b] = [await home(1), await home(1)];
    const [ours, theirs] = [a.talks[1]!, b.talks[1]!];
    const stranger = b.phones[0]!;
    await befriend(world, a.phones[1]!, stranger);
    const code = await sitDown(ours, theirs);
    const pause = (suspended: boolean) =>
      world.db.query('UPDATE players SET suspended = $2 WHERE id = $1', [stranger.id, suspended]);
    await pause(true);
    await world.services.notices.send(world.db, { ended: { player: stranger.id } });
    // the other player of that family goes at once and does not come back with the same code
    await theirs.next('party.closed');
    expect((await ours.next('party', (p) => p.members.length === 1)).members[0]!.playerId).toBe(a.phones[1]!.id);
    theirs.say({ t: 'party.join', code });
    expect(await theirs.no()).toBe('forbidden');
    // nothing is lost when it was a mistake
    await pause(false);
    theirs.say({ t: 'party.join', code });
    expect((await theirs.next('party')).members).toHaveLength(2);
    await bye(ours, theirs);
    await a.talks[0]!.hangUp();
  });

  it('see the invented name and the figure of everybody there, and not how far somebody has come', async () => {
    const [a, b] = [await home(1), await home(1)];
    await befriend(world, a.phones[0]!, b.phones[0]!);
    // these two are no friends themselves: only their grown-ups are
    const [kid, other] = [a.phones[1]!, b.phones[1]!];
    const { players } = world.services;
    await world.db.tx(async (t) => {
      const row = await players.lockOne(t, kid.id);
      row.state.level = 7;
      row.changed = true;
      await players.save(t, row);
    });
    await sitDown(a.talks[1]!, b.talks[1]!);
    const table = b.talks[1]!.heard.findLast((m) => m.t === 'party');
    const { nickname, avatar } = (await kid.ok('GET /v1/me')).me;
    expect(table?.t === 'party' && table.members).toEqual([
      { playerId: kid.id, nickname, avatar, host: true },
      { playerId: other.id, nickname: expect.any(String), avatar: expect.any(Object), host: false },
    ]);
    await bye(...a.talks, ...b.talks);
  });

  it('forgets a friendship that a child has taken along', async () => {
    const [a, b] = [await home(1), await home(0)];
    const [mum, kid] = a.phones as [Phone, Phone];
    await befriend(world, kid, b.phones[0]!);
    await sitDown(a.talks[0]!, b.talks[0]!);
    await mum.ok('DELETE /v1/family/players/:id', { params: { id: kid.id }, body: { password: mum.password } });
    await b.talks[0]!.next('party.closed');
    expect((await a.talks[0]!.next('party', (p) => p.members.length === 1)).members[0]!.playerId).toBe(mum.id);
    await bye(a.talks[0]!, b.talks[0]!);
  });

  it('clears the chairs of a player or a family that is gone, also from the tunnel', async () => {
    const [a, b] = [await home(0), await home(2)];
    await befriend(world, a.phones[0]!, b.phones[0]!);
    const [host] = a.talks as [Talk];
    await sitDown(host, ...b.talks);
    await b.talks[1]!.hangUp();
    await gone(world, b.phones[1]!);
    const { notices } = world.services;
    await notices.send(world.db, { ended: { player: b.phones[2]!.id } });
    expect((await host.next('party', (p) => p.members.length === 3)).members.map((m) => m.playerId)).toEqual(
      ids([a.phones[0]!, b.phones[0]!, b.phones[1]!]),
    );
    expect(await b.talks[2]!.end()).toBe(1008);
    const familyId = (await b.phones[0]!.ok('GET /v1/me')).family.id;
    await world.db.tx((t) => world.services.farewell.eraseFamily(t, familyId));
    await host.next('party', (p) => p.members.length === 1);
    expect(await b.talks[0]!.end()).toBe(1008);
    await bye(host);
  });

  it('notices a friendship that ends while somebody sits down', async () => {
    const [a, b] = [await home(0), await home(0)];
    await befriend(world, a.phones[0]!, b.phones[0]!);
    const code = await sitDown(a.talks[0]!);
    const { friends } = world.services;
    const real = friends.familiesMayMeet.bind(friends);
    friends.familiesMayMeet = async (one, two) => {
      const yes = await real(one, two);
      friends.familiesMayMeet = real;
      await endFriendship(a.phones[0]!, b.phones[0]!);
      return yes;
    };
    b.talks[0]!.say({ t: 'party.join', code });
    // sits down, because the answer was yes, and gets up again when the news arrives
    await b.talks[0]!.next('party');
    await b.talks[0]!.next('party.closed');
    await b.talks[0]!.answered(world);
    expect(seen(b.talks[0]!)).toBeNull();
    expect(seen(a.talks[0]!)).toHaveLength(1);
    await bye(...a.talks, ...b.talks);
  });

  it('asks again when the database did not answer about the friendship', async () => {
    const [a, b] = [await home(0), await home(0)];
    await befriend(world, a.phones[0]!, b.phones[0]!);
    await sitDown(a.talks[0]!, b.talks[0]!);
    const { friends } = world.services;
    const real = friends.familiesMayMeet.bind(friends);
    let asked = 0;
    friends.familiesMayMeet = async () => {
      asked++;
      throw new Error('the database is away');
    };
    await endFriendship(a.phones[0]!, b.phones[0]!);
    await expect.poll(() => asked).toBe(1);
    await world.settled();
    expect(seen(b.talks[0]!)).toHaveLength(2);
    friends.familiesMayMeet = real;
    await pass(world, SECOND);
    await b.talks[0]!.next('party.closed');
    await bye(...a.talks, ...b.talks);
  });
});

describe('limits', () => {
  it('stop somebody who tries out codes, and swallow too many picture messages', async () => {
    const strict = await startLineWorld({ env: { RATE_LIMIT_SCALE: '1' } });
    try {
      const phone = await strict.parent();
      const guesser = await call(strict, phone);
      const answers: string[] = [];
      for (let i = 0; i < 100; i++) {
        // slowly enough for the line itself
        if (i % 30 === 29) strict.clock.advance(10 * SECOND);
        guesser.say({ t: 'party.join', code: 'BBBB' });
        answers.push(await guesser.no());
      }
      expect(answers.filter((code) => code === 'code')).toHaveLength(20);
      expect(answers.slice(20).every((code) => code === 'slowDown')).toBe(true);

      strict.clock.advance(MINUTE);
      guesser.say({ t: 'party.create' });
      await guesser.next('party');
      for (let i = 0; i < 15; i++) guesser.say({ t: 'emote', id: 'laugh' });
      await guesser.answered(strict);
      expect(guesser.heard.filter((m) => m.t === 'emote')).toHaveLength(10);
      expect(guesser.heard.filter((m) => m.t === 'error')).toHaveLength(100);
      for (let i = 0; i < 31; i++) {
        if (i % 10 === 0) strict.clock.advance(10 * SECOND);
        guesser.say({ t: 'party.leave' });
        guesser.say({ t: 'party.create' });
        await guesser.next('party.closed');
        if (i < 29) await guesser.next('party');
      }
      expect(await guesser.no()).toBe('slowDown');
    } finally {
      await strict.close();
    }
  });
});
