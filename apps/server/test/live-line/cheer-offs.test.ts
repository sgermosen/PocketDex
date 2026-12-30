/** A family cheers together: the match runs on the server, and everybody gets what belongs to them, once. */
import type { ServerMessage } from '@game/core';
import { goalMet, peekStage } from '@game/core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { Phone } from '../support/phone.ts';
import type { LineWorld, Talk } from './support.ts';
import {
  begin,
  call,
  gone,
  MINUTE,
  move,
  pass,
  playOut,
  prepare,
  quiet,
  SECOND,
  STAGE,
  sitDown,
  startLineWorld,
  stateOf,
  tick,
} from './support.ts';

let world: LineWorld;
beforeAll(async () => {
  world = await startLineWorld();
});
afterAll(() => world?.close());
/** Puts back what a test has broken on purpose, also when it fails: otherwise everybody after it fails, too. */
const mend: Array<() => void> = [];
afterEach(() => {
  for (const back of mend.splice(0)) back();
});

interface Player {
  phone: Phone;
  talk: Talk;
  uids: string[];
}

/** A family at one table. The grown-up is the host and has the Cheer-Off open. */
async function family(size: number, level = 10): Promise<Player[]> {
  const parent = await world.parent();
  const phones = [parent];
  for (let i = 1; i < size; i++) phones.push(await world.kid(parent));
  const uids: string[][] = [];
  for (const [i, phone] of phones.entries()) uids.push(await prepare(world, phone, { open: i === 0, level }));
  await quiet(world);
  const players: Player[] = [];
  for (const [i, phone] of phones.entries()) players.push({ phone, uids: uids[i]!, talk: await call(world, phone) });
  await sitDown(players[0]!.talk, ...players.slice(1).map((p) => p.talk));
  return players;
}
const hangUp = (players: Player[]) => Promise.all(players.map((p) => p.talk.hangUp()));

/** Has this player won the Cheer-Off of the stage? */
async function won(phone: Phone): Promise<boolean> {
  const state = await stateOf(world, phone);
  const realm = world.services.live.content.realmById.get(state.realm)!;
  const def = realm.stages.find((s) => s.id === STAGE)!;
  return goalMet(
    def,
    peekStage(state, realm, def),
    def.goals.findIndex((g) => g.kind === 'match'),
  );
}
const kinds = (messages: ServerMessage[]): string[] => messages.map((m) => m.t).filter((t) => t !== 'pong');

describe('before it begins', () => {
  it('is chosen by the host, among those that are open', async () => {
    const players = await family(2);
    const [host, kid] = players as [Player, Player];
    kid.talk.say({ t: 'coop.open', stage: STAGE });
    expect(await kid.talk.no()).toBe('forbidden');
    for (const [stage, no] of [
      ['ch-99', 'notFound'],
      ['ch-01', 'notFound'],
      ['ch-09', 'notReady'],
    ] as const) {
      host.talk.say({ t: 'coop.open', stage });
      expect([stage, await host.talk.no()]).toEqual([stage, no]);
    }
    kid.talk.say({ t: 'coop.ready', uids: kid.uids });
    expect(await kid.talk.no()).toBe('notReady');
    host.talk.say({ t: 'coop.open', stage: STAGE });
    for (const { talk } of players)
      expect(await talk.next('coop.room')).toEqual({ t: 'coop.room', stage: STAGE, ready: [] });
    await hangUp(players);
  });

  it('waits until everybody is ready, with own friends', async () => {
    const players = await family(3);
    const [host, a, b] = players as [Player, Player, Player];
    host.talk.say({ t: 'coop.open', stage: STAGE });
    const first = a.uids[0]!;
    for (const uids of [['nobody'], [first, first], [...a.uids, 'one-more'], [host.uids[0]! + 'x'], ['__proto__']]) {
      a.talk.say({ t: 'coop.ready', uids });
      expect(await a.talk.no()).toBe('invalid');
    }
    host.talk.say({ t: 'coop.begin' });
    expect(await host.talk.no()).toBe('notReady');
    host.talk.say({ t: 'coop.ready', uids: host.uids });
    a.talk.say({ t: 'coop.ready', uids: [first] });
    await host.talk.next('coop.room', (r) => r.ready.length === 2);
    host.talk.say({ t: 'coop.begin' });
    expect(await host.talk.no()).toBe('notReady');
    a.talk.say({ t: 'coop.begin' });
    expect(await a.talk.no()).toBe('forbidden');
    // the host opens it once more: everybody chooses again
    host.talk.say({ t: 'coop.open', stage: STAGE });
    await host.talk.next('coop.room', (r) => r.ready.length === 0);
    host.talk.say({ t: 'coop.ready', uids: host.uids });
    a.talk.say({ t: 'coop.ready', uids: [first] });
    await host.talk.next('coop.room', (r) => r.ready.length === 2);
    // not ready any more
    a.talk.say({ t: 'coop.ready', uids: [] });
    expect((await host.talk.next('coop.room', (r) => r.ready.length === 1)).ready).toEqual([host.phone.id]);
    // somebody in a tunnel who was not ready stops nobody
    a.talk.say({ t: 'coop.ready', uids: [first] });
    await host.talk.next('coop.room', (r) => r.ready.length === 2);
    await b.talk.hangUp();
    await gone(world, b.phone);
    host.talk.say({ t: 'coop.begin' });
    const start = await host.talk.next('coop.start');
    expect(start.match.lanes.map((l) => [l.playerId, l.team.length])).toEqual([
      [host.phone.id, 3],
      [a.phone.id, 1],
    ]);
    expect([start.lane, (await a.talk.next('coop.start')).lane]).toEqual([0, 1]);
    // whoever comes back has no lane and hears only the table
    const back = await call(world, b.phone);
    await back.answered(world);
    expect(kinds(back.heard)).toEqual(['ready', 'party', 'notify']);
    for (const message of [
      { t: 'coop.open', stage: STAGE },
      { t: 'coop.ready', uids: host.uids },
      { t: 'coop.begin' },
    ] as const) {
      host.talk.say(message);
      expect(await host.talk.no()).toBe('notReady');
    }
    back.say({ t: 'coop.act', action: { lane: 0, do: 'cheer', timing: 1 } });
    expect(await back.no()).toBe('notReady');
    // gone before the end
    expect(
      await playOut([
        { talk: host.talk, start },
        { talk: a.talk, start: { ...start, lane: 1 } },
      ]),
    ).toBe(true);
    await back.answered(world);
    expect(kinds(back.heard).filter((k) => k.startsWith('coop'))).toEqual([]);
    await back.hangUp();
    await hangUp(players);
  });

  it('is not for one alone: for that there is the other one', async () => {
    const players = await family(2);
    const [host, kid] = players as [Player, Player];
    host.talk.say({ t: 'coop.open', stage: STAGE });
    await kid.talk.hangUp();
    await gone(world, kid.phone);
    host.talk.say({ t: 'coop.ready', uids: host.uids });
    host.talk.say({ t: 'coop.begin' });
    expect(await host.talk.no()).toBe('notReady');
    expect(host.talk.heard.some((m) => m.t === 'coop.start')).toBe(false);
    await host.talk.hangUp();
  });

  it('asks somebody again whose friend has moved out meanwhile', async () => {
    const players = await family(2);
    const [host, kid] = players as [Player, Player];
    host.talk.say({ t: 'coop.open', stage: STAGE });
    for (const p of players) p.talk.say({ t: 'coop.ready', uids: p.uids });
    for (const p of players) await p.talk.next('coop.room', (r) => r.ready.length === 2);
    const { players: book } = world.services;
    await world.db.tx(async (t) => {
      const row = await book.lockOne(t, kid.phone.id);
      delete row.state.creatures[kid.uids[0]!];
      row.changed = true;
      await book.save(t, row);
    });
    host.talk.say({ t: 'coop.begin' });
    expect((await kid.talk.next('coop.room', (r) => r.ready.length === 1)).ready).toEqual([host.phone.id]);
    expect(await host.talk.no()).toBe('notReady');
    await hangUp(players);
  });

  it('goes home with the host for whom it was open, and the new host chooses', async () => {
    const players = await family(3);
    const [host, a, b] = players as [Player, Player, Player];
    host.talk.say({ t: 'coop.open', stage: STAGE });
    for (const p of players) p.talk.say({ t: 'coop.ready', uids: p.uids });
    await a.talk.next('coop.room', (r) => r.ready.length === 3);
    await b.talk.next('coop.room', (r) => r.ready.length === 3);
    const since = b.talk.mark();
    host.talk.say({ t: 'party.leave' });
    await a.talk.next('party', (r) => r.members.length === 2);
    a.talk.say({ t: 'coop.begin' });
    expect(await a.talk.no()).toBe('notReady');
    // nobody goes on waiting for guests who do not come any more
    b.talk.say({ t: 'coop.ready', uids: b.uids });
    expect(await b.talk.no()).toBe('notReady');
    expect(kinds(since())).toEqual(['party', 'error']);
    await hangUp(players);
  });
});

describe('a Cheer-Off', () => {
  it.each([2, 4])('is won by %i phones, and everybody is thanked once', async (size) => {
    const players = await family(size);
    const before = await Promise.all(players.map((p) => stateOf(world, p.phone)));
    const starts = await begin(players[0]!.talk, players);
    expect(starts.map((s) => s.lane)).toEqual(players.map((_, i) => i));
    // nobody plays in the lane of somebody else, whatever a phone says
    const forged = players[1]!.talk;
    forged.say({ t: 'coop.act', action: { lane: 0, do: 'cheer', timing: 0.5 } });
    expect((await players[0]!.talk.next('coop.update')).events[0]).toMatchObject({ type: 'hit', lane: 1 });
    for (const p of players.slice(1)) await p.talk.next('coop.update');
    const marks = players.map((p) => p.talk.mark());

    expect(await playOut(players.map((p, i) => ({ talk: p.talk, start: starts[i]! })))).toBe(true);
    for (const p of players) await p.talk.next('notify', (n) => n.topic === 'state');
    await world.settled();
    for (const heard of marks) {
      const story = kinds(heard());
      expect(story.filter((k) => k === 'coop.end')).toHaveLength(1);
      expect(story.slice(-3)).toEqual(['coop.update', 'coop.end', 'notify']);
      const last = heard().findLast((m) => m.t === 'coop.update');
      expect(last?.t === 'coop.update' && last.events.at(-1)).toEqual({ type: 'end', won: true });
    }
    for (const [i, p] of players.entries()) {
      const after = await stateOf(world, p.phone);
      expect(after.stats.together).toBe(before[i]!.stats.together + 1);
      expect(after.stats.matchesWon).toBe(before[i]!.stats.matchesWon + (i ? 0 : 1));
      expect(after.wallet.buttons).toBeGreaterThan(before[i]!.wallet.buttons);
      expect(await won(p.phone)).toBe(i === 0);
    }
    // the same guests come again, although this stage is over
    const again = await begin(players[0]!.talk, players);
    expect(again[0]!.match.status).toBe('running');
    await hangUp(players);
  });

  it('can be lost, and nothing is written then', async () => {
    const players = await family(2, 1);
    for (const p of players) p.uids = p.uids.slice(0, 1);
    const before = await Promise.all(players.map((p) => stateOf(world, p.phone)));
    const starts = await begin(players[0]!.talk, players);
    // friends who only eat and hug badly
    const asleep = players.map((p, i) => ({ talk: p.talk, start: starts[i]! }));
    expect(await playOut(asleep, -1)).toBe(false);
    await world.settled();
    expect(await Promise.all(players.map((p) => stateOf(world, p.phone)))).toEqual(before);
    // everybody has to be ready again
    players[0]!.talk.say({ t: 'coop.begin' });
    expect(await players[0]!.talk.no()).toBe('notReady');
    await hangUp(players);
  });

  it('is written down as soon as the database is back, and once', async () => {
    const players = await family(2);
    const { db } = world;
    const { players: book } = world.services;
    const before = await Promise.all(players.map((p) => stateOf(world, p.phone)));
    const starts = await begin(players[0]!.talk, players);
    const save = book.save.bind(book);
    mend.push(() => {
      book.save = save;
    });
    let tries = 0;
    book.save = async () => {
      tries++;
      throw new Error('the connection is gone');
    };
    expect(await playOut(players.map((p, i) => ({ talk: p.talk, start: starts[i]! })))).toBe(true);
    await expect.poll(() => tries).toBe(1);
    await pass(world, 3 * SECOND, SECOND);
    expect(tries).toBe(4);
    expect(await won(players[0]!.phone)).toBe(false);
    book.save = save;
    // now it is written, but the answer of the database gets lost
    const tx = db.tx.bind(db);
    mend.push(() => {
      db.tx = tx;
    });
    let written = 0;
    db.tx = async (work) => {
      const result = await tx(work);
      if (written++ === 0) throw new Error('the connection broke after the commit');
      return result;
    };
    await pass(world, 5 * SECOND, SECOND);
    db.tx = tx;
    expect(written).toBe(1);
    for (const [i, p] of players.entries())
      expect((await stateOf(world, p.phone)).stats.together).toBe(before[i]!.stats.together + 1);
    expect(await won(players[0]!.phone)).toBe(true);
    await hangUp(players);
  });

  it('is written once by a slow database, and given up after a minute without any', async () => {
    const players = await family(2);
    const [host] = players as [Player, Player];
    const { players: book } = world.services;
    const save = book.save.bind(book);
    mend.push(() => {
      book.save = save;
    });
    const together = async () => (await stateOf(world, host.phone)).stats.together;
    const before = await together();
    const win = async (): Promise<void> => {
      const starts = await begin(host.talk, players);
      expect(await playOut(players.map((p, i) => ({ talk: p.talk, start: starts[i]! })))).toBe(true);
    };
    book.save = async (...args) => {
      await new Promise((resolve) => setTimeout(resolve, 100));
      return save(...args);
    };
    await win();
    for (let i = 0; i < 5; i++) tick(world.services);
    await world.settled();
    expect(await together()).toBe(before + 1);

    let tries = 0;
    book.save = async () => {
      tries++;
      throw new Error('the database is away');
    };
    await win();
    await world.settled();
    await pass(world, MINUTE, 20 * SECOND);
    for (const p of players) await p.talk.answered(world);
    expect(tries).toBe(4);
    book.save = save;
    await pass(world, 5 * SECOND, SECOND);
    expect(await together()).toBe(before + 1);
    await hangUp(players);
  });

  it('is easier when the host has tried alone before', async () => {
    const players = await family(2);
    const [host] = players as [Player, Player];
    const patience = async (): Promise<number> => {
      const [start] = await begin(host.talk, players);
      for (const p of players) p.talk.say({ t: 'party.leave' });
      for (const p of players) await p.talk.next('party.closed');
      await sitDown(host.talk, players[1]!.talk);
      return start!.match.foes[0]!.courageMax;
    };
    const first = await patience();
    await world.db.query("UPDATE players SET state = jsonb_set(state, ARRAY['flags', $2::TEXT], '3') WHERE id = $1", [
      host.phone.id,
      `match:${STAGE}`,
    ]);
    expect(await patience()).toBeLessThan(first);
    await hangUp(players);
  });

  it('goes on when somebody leaves, without having it harder', async () => {
    const players = await family(3);
    const [host, a, b] = players as [Player, Player, Player];
    const starts = await begin(host.talk, players);
    await move(host.talk, starts[0]!);
    const before = (await b.talk.next('coop.update')).match;
    host.talk.say({ t: 'party.leave' });
    const update = await b.talk.next('coop.update');
    expect(update.match.lanes.map((l) => l.phase === 'out')).toEqual([true, false, false]);
    expect(update.match.foes[1]!.courageMax).toBeLessThan(before.foes[1]!.courageMax);
    await a.talk.next('coop.update', (u) => u.match.log === update.match.log);
    // whoever comes back sits there and plays the next one
    await host.talk.next('party.closed');
    const { code } = b.talk.heard.findLast((m) => m.t === 'party') as { code: string };
    host.talk.say({ t: 'party.join', code });
    await host.talk.next('party');
    const since = host.talk.mark();
    host.talk.say({ t: 'coop.act', action: { lane: 0, do: 'cheer', timing: 1 } });
    expect(await host.talk.no()).toBe('notReady');

    const together = (await stateOf(world, host.phone)).stats.together;
    const rest = [
      { talk: a.talk, start: starts[1]! },
      { talk: b.talk, start: starts[2]! },
    ];
    expect(await playOut(rest)).toBe(true);
    for (const p of [a, b]) await p.talk.next('notify', (n) => n.topic === 'state');
    await host.talk.answered(world);
    expect(kinds(since())).toEqual(['error']);
    // who went home early has not won
    expect((await stateOf(world, host.phone)).stats.together).toBe(together);
    expect(await won(host.phone)).toBe(false);
    await hangUp(players);
  });

  it('is over when everybody who played has left', async () => {
    const players = await family(3);
    const [host, a, b] = players as [Player, Player, Player];
    await b.talk.hangUp();
    await gone(world, b.phone);
    await begin(host.talk, [host, a]);
    const back = await call(world, b.phone);
    for (const p of [host, a]) p.talk.say({ t: 'party.leave' });
    await back.next('party', (p) => p.members.length === 1);
    await back.answered(world);
    expect(kinds(back.heard).filter((k) => k.startsWith('coop'))).toEqual([]);
    // the chair is not blocked by a match that nobody plays
    back.say({ t: 'coop.begin' });
    expect(await back.no()).toBe('notReady');
    await Promise.all([back.hangUp(), host.talk.hangUp(), a.talk.hangUp()]);
  });

  it('tells a phone that comes back exactly how it stands', async () => {
    const players = await family(2);
    const [host, kid] = players as [Player, Player];
    host.talk.say({ t: 'coop.open', stage: STAGE });
    kid.talk.say({ t: 'coop.ready', uids: kid.uids });
    await kid.talk.next('coop.room', (r) => r.ready.length === 1);

    // an open Cheer-Off: still ready
    await kid.talk.hangUp();
    await gone(world, kid.phone);
    kid.talk = await call(world, kid.phone);
    expect(await kid.talk.next('coop.room')).toMatchObject({ stage: STAGE, ready: [kid.phone.id] });

    // the match goes on while the phone is in a tunnel
    const [start] = await begin(host.talk, players);
    await kid.talk.hangUp();
    await gone(world, kid.phone);
    await move(host.talk, start!);
    const now = await move(host.talk, start!);
    kid.talk = await call(world, kid.phone);
    await kid.talk.answered(world);
    expect(kinds(kid.talk.heard)).toEqual(['ready', 'party', 'coop.start', 'notify']);
    expect(kid.talk.heard.find((m) => m.t === 'coop.start')).toEqual({
      t: 'coop.start',
      stage: STAGE,
      match: now!.match,
      lane: 1,
    });

    // it ends while the phone is away: only the table is left, and the thanks have come
    await kid.talk.hangUp();
    await gone(world, kid.phone);
    const together = (await stateOf(world, kid.phone)).stats.together;
    // the friends of the host rest at some time or win alone; the server plays for whoever sleeps
    for (let i = 0; i < 400 && !host.talk.heard.some((m) => m.t === 'coop.end'); i++) {
      if (!(await move(host.talk, start!))) await pass(world, SECOND);
    }
    const end = await host.talk.next('coop.end');
    expect(end.won).toBe(true);
    await host.talk.next('notify', (n) => n.topic === 'state');
    kid.talk = await call(world, kid.phone);
    await kid.talk.answered(world);
    expect(kinds(kid.talk.heard)).toEqual(['ready', 'party', 'notify']);
    expect((await stateOf(world, kid.phone)).stats.together).toBe(together + 1);
    await hangUp(players);
  });

  it('is not held up by somebody who sleeps', async () => {
    const players = await family(2, 1);
    const [host, kid] = players as [Player, Player];
    host.uids = host.uids.slice(0, 1);
    const [start] = await begin(host.talk, [host, kid]);
    // the only friend of the host gets tired
    let { match } = start!;
    for (let next = await move(host.talk, start!, 0, -1); next; next = await move(host.talk, start!, 0, -1))
      match = next.match;
    expect([match.status, match.lanes[0]!.phase]).toEqual(['running', 'out']);
    await kid.talk.next('coop.update', (u) => u.match.log === match.log);
    const quiet = kid.talk.mark();
    await pass(world, 59 * SECOND);
    await kid.talk.answered(world);
    await host.talk.answered(world);
    expect(kinds(quiet())).toEqual([]);
    // now one move every two seconds
    await pass(world, 11 * SECOND, SECOND);
    await kid.talk.answered(world);
    const moves = quiet().filter((m) => m.t === 'coop.update');
    expect(moves).toHaveLength(6);
    expect(moves.every((m) => m.t === 'coop.update' && m.events.every((e) => !('lane' in e) || e.lane === 1))).toBe(
      true,
    );
    // nobody hears why
    expect(kinds(quiet()).every((k) => k === 'coop.update')).toBe(true);
    // the child is back and plays on alone
    expect(await move(kid.talk, { ...start!, lane: 1 })).not.toBeNull();
    const awake = kid.talk.mark();
    await pass(world, 30 * SECOND, 2 * SECOND);
    await kid.talk.answered(world);
    expect(kinds(awake())).toEqual([]);
    await hangUp(players);
  });

  it('waits as long as people like while nobody is held up', async () => {
    const players = await family(2);
    const [host, kid] = players as [Player, Player];
    await begin(host.talk, players);
    const quiet = kid.talk.mark();
    const wait = async (talks: Talk[]): Promise<void> => {
      for (let i = 0; i < 4; i++) {
        await pass(world, MINUTE);
        for (const talk of talks) await talk.answered(world);
      }
    };
    // both can still cheer, and both look out of the window
    await wait([host.talk, kid.talk]);
    expect(kinds(quiet())).toEqual([]);
    // the host goes home: the child is alone, and nobody waits for it
    host.talk.say({ t: 'party.leave' });
    await kid.talk.next('coop.update');
    const alone = kid.talk.mark();
    await wait([host.talk, kid.talk]);
    expect(kinds(alone())).toEqual([]);
    await hangUp(players);
  });

  it('takes the friends of somebody along who stays in the tunnel for too long', async () => {
    const players = await family(3);
    const [host, a, b] = players as [Player, Player, Player];
    await begin(host.talk, players);
    await b.talk.hangUp();
    await gone(world, b.phone);
    for (let i = 0; i < 3; i++) {
      await Promise.all([host.talk.answered(world), a.talk.answered(world)]);
      await pass(world, MINUTE);
    }
    const { match } = await host.talk.next('coop.update', (u) => u.match.lanes[2]!.phase === 'out');
    expect(match.lanes.map((l) => l.phase === 'out')).toEqual([false, false, true]);
    await hangUp(players);
  });
});
