/**
 * A child walks for hours or weeks without network. In the meantime the server does something for the same player, or it
 * cannot follow the phone in one place. Neither may cost more than that one thing: everybody else whom the child has met
 * is still there afterwards.
 */
import { describe, expect, it } from 'vitest';
import type { Command, Grant, PlayerState } from '../src/index.ts';
import { DAY, execute, HOUR, targetOf } from '../src/index.ts';
import { Play } from './support/play.ts';
import { toy } from './support/toy-content.ts';

const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
type Tape = Play['tape'];

/** A family with an account whose first globe is free, so that legends come too. */
function family(id = 'kid'): Play {
  const p = new Play({ id, guest: false, now: '2026-10-14T09:00:00Z' });
  const days = [13, 14, 15, 16].map((day, seed): [string, number] => [`2026-10-${day}`, seed]);
  p.run({ type: 'sys.seeds', seeds: Object.fromEntries(days) });
  p.run({ type: 'starter.choose', speciesId: 'cozy' });
  p.friend('play', { level: 2 });
  p.set((s) => {
    const meadow = toy.realmById.get('meadow')!;
    Object.assign(s.realms['meadow']!, { stage: meadow.stages.length, cleared: true, clearedAt: p.now });
    for (const stage of meadow.stages)
      s.realms['meadow']!.stages[stage.id] = {
        goals: stage.goals.map(targetOf),
        bonus: (stage.bonus ?? []).map(targetOf),
        cleared: true,
        stars: 3,
        bonusClaimed: true,
      };
  });
  p.tick();
  p.tape.length = 0;
  return p;
}

/** A whole afternoon: walks, and helps everybody who comes along. Now and then two of them right after another. */
function afternoon(p: Play, pieces = 24): void {
  p.run({ type: 'outing.start', together: true });
  for (let i = 0; i < pieces; i++) {
    p.walk(110);
    p.set((s) => void (s.light.current = 10));
    if (i % 3 === 0) continue;
    for (const { id } of p.state.personal) {
      p.run({ type: 'purify.start', from: { kind: 'personal', id }, mode: 'steps' });
      p.wait(5000).soothe();
    }
  }
  p.run({ type: 'outing.end' });
}

/** What the server says to the tape of a phone. Commands that a rule refuses there are left out, like in real life. */
function replay(state: PlayerState, tape: Tape, unheard: (cmd: Command, i: number) => boolean = () => false) {
  let server = copy(state);
  const refused: string[] = [];
  tape.forEach(({ cmd, ctx }, i) => {
    if (unheard(cmd, i)) return;
    // the lantern was filled by hand on the phone
    if (cmd.type === 'purify.start') server = { ...server, light: { ...server.light, current: 10 } };
    const result = execute(server, cmd, { ...ctx, content: toy });
    if (result.ok) server = result.state;
    else refused.push(`${cmd.type}: ${result.message}`);
  });
  return { server, refused };
}

const newFriends = (before: PlayerState, after: PlayerState) =>
  Object.values(after.creatures).filter(({ uid }) => !before.creatures[uid]);
/** Friends of the phone who are somebody else, or nobody, on the server. */
const missing = (friends: ReturnType<typeof newFriends>, server: PlayerState): string[] =>
  friends.filter(({ uid, speciesId }) => server.creatures[uid]?.speciesId !== speciesId).map((c) => c.speciesId);

describe('what the server does in the meantime', () => {
  const grant = (...grants: Grant[]) => ({ type: 'sys.grant' as const, grants, reason: 'support' });
  const next = (s: PlayerState, others = 0): Command => ({
    type: 'sys.family',
    number: s.quests.familyNumber + 1,
    week: '2026-W43',
    others,
  });
  const cases: Record<string, (s: PlayerState) => Command> = {
    'a gift': () => grant({ type: 'item', id: 'apple', qty: 1 }, { type: 'buttons', amount: 5 }),
    'a seed as an apology': () => grant({ type: 'seed', speciesId: 'comet', meters: 900 }),
    'a new friend': () => grant({ type: 'creature', speciesId: 'comet' }),
    'a visitor who waits': () => grant({ type: 'meet', speciesId: 'comet' }),
    'a level': () => grant({ type: 'xp', amount: 5000 }),
    'the seeds of the next days': () => ({ type: 'sys.seeds', seeds: { '2026-10-17': 4, '2026-10-18': 5 } }),
    'a full jar of the family': (s) => ({ ...next(s, 1e6), number: s.quests.familyNumber, week: s.quests.familyWeek }),
    'the next jar, and a legend for the last one': (s) => next(s),
    'a trade that was approved': (s) => ({
      type: 'sys.trade',
      giveUid: Object.values(s.creatures).find((c) => c.speciesId === 'play')!.uid,
      receive: { ...s.creatures[s.buddy!]!, uid: 'x', speciesId: 'kite', origin: 'wild' },
    }),
    'a pass that was paid': () => ({ type: 'sys.purchase', offer: 'pass', orderId: 'order-1' }),
    'a family Cheer-Off': () => ({ type: 'sys.match', stage: 'm-1' }),
    'new rules of a grown-up': () => ({ type: 'safety.update', patch: { radiusM: 300 } }),
  };

  it.each(Object.entries(cases))('%s leaves every friend of the walk where it is', (_name, make) => {
    const phone = family();
    const before = phone.state;
    // hours before the phone comes back, and once more in the middle of what it has to tell
    const news = make(before);
    const at = { tz: 0, content: toy, parent: true, confirmed: true, now: phone.now + 5 * HOUR };
    phone.wait(HOUR);
    afternoon(phone);
    const friends = newFriends(before, phone.state);
    expect(friends.length).toBeGreaterThan(12);

    const first = execute(before, news, at);
    if (!first.ok) throw new Error(first.message);
    const { server, refused } = replay(first.state, phone.tape);
    expect(refused).toEqual([]);
    expect(missing(friends, server)).toEqual([]);

    // some of it was told already when the news came
    const half = Math.floor(phone.tape.length / 2);
    const told = replay(before, phone.tape.slice(0, half));
    const second = execute(told.server, make(told.server), at);
    if (!second.ok) throw new Error(second.message);
    const rest = replay(second.state, phone.tape.slice(half));
    expect(rest.refused).toEqual([]);
    expect(missing(friends, rest.server)).toEqual([]);
  });

  it('never gives two things the same name', () => {
    let { state } = family();
    const at = { tz: 0, content: toy, parent: true, now: Date.parse('2026-10-14T12:00:00Z') };
    const all: Grant[] = [
      { type: 'seed', speciesId: 'comet', meters: 900 },
      { type: 'creature', speciesId: 'comet' },
      { type: 'meet', speciesId: 'comet' },
    ];
    for (let i = 0; i < 20; i++) {
      const result = execute(state, grant(...all, ...all), at);
      if (!result.ok) throw new Error(result.message);
      state = result.state;
    }
    const names = [...state.seedBox.map((x) => x.id.slice(1)), ...state.personal.map((x) => x.id.slice(1))];
    names.push(...Object.keys(state.creatures).map((uid) => uid.split('-')[0]!));
    expect(names).toHaveLength(2 + 20 * 6);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('a command that the server cannot follow', () => {
  const start = family('kid-7');
  const before = start.state;
  start.wait(HOUR);
  afternoon(start, 12);
  start.wait(DAY);
  const [nextDay, tomorrow] = [start.now, start.tape.length];
  afternoon(start, 12);
  const { tape } = start;
  const friends = newFriends(before, start.state);

  it('is told as it was, when nothing is lost', () => {
    const { server, refused } = replay(before, tape);
    expect(refused).toEqual([]);
    expect(missing(friends, server)).toEqual([]);
    expect(friends.length).toBeGreaterThan(15);
  });

  it('costs one friend at most, whichever one it is', () => {
    const steps = tape.flatMap(({ cmd }, i) => (cmd.type.startsWith('purify.') ? [i] : []));
    expect(steps.length).toBeGreaterThan(60);
    for (const lost of steps) {
      const { server } = replay(before, tape, (_, i) => i === lost);
      expect(missing(friends, server).length, `${lost} ${tape[lost]!.cmd.type}`).toBeLessThanOrEqual(1);
    }
  });

  it('costs one day at most when it was the walk itself', () => {
    const { server, refused } = replay(before, tape, (cmd, i) => i < tomorrow && cmd.type === 'outing.start');
    expect(refused.length).toBeGreaterThan(20);
    const others = friends.filter((c) => c.metAt >= nextDay);
    expect(others.length).toBeGreaterThan(6);
    expect(missing(others, server)).toEqual([]);
  });
});
