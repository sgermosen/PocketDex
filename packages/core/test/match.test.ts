import { describe, expect, it } from 'vitest';
import type { Match, MatchAction, MatchEvent, MatchSetup } from '../src/index.ts';
import {
  autoAction,
  BALANCE,
  createMatch,
  ELEMENTS,
  familySetup,
  GameError,
  leaveLane,
  legalActions,
  playMatch,
  Rng,
  replayMatch,
  ringTiming,
  soloSetup,
  strengthOf,
  suggestTeam,
  timingGrade,
} from '../src/index.ts';
import { Play } from './support/play.ts';
import { toy } from './support/toy-content.ts';

const B = BALANCE.match;
const side = (speciesId: string, level = 5, hearts = 1) => ({ uid: `${speciesId}-${level}`, speciesId, level, hearts });
const setupOf = (
  teams: string[][],
  foes: string[],
  more: { level?: number; foeLevel?: number; tough?: number; seed?: number } = {},
): MatchSetup => ({
  seed: more.seed ?? 1,
  lanes: teams.map((team, i) => ({
    playerId: `p${i}`,
    name: `P${i}`,
    snacks: B.snacks,
    team: team.map((s, k) => ({ ...side(s, more.level ?? 5), uid: `${i}-${k}` })),
  })),
  foes: foes.map((speciesId) => ({
    speciesId,
    level: more.foeLevel ?? 5,
    ...(more.tough ? { toughness: more.tough } : {}),
  })),
});

interface Played {
  match: Match;
  actions: MatchAction[];
  events: MatchEvent[];
}
/** Plays on to the end, or only some moves; every lane takes its turn. */
const playOn = (from: Match, skill: number, moves = Number.POSITIVE_INFINITY): Played => {
  let match = from;
  const actions: MatchAction[] = [];
  const events: MatchEvent[] = [];
  for (let turn = 0; match.status === 'running' && turn < moves; turn++) {
    const lane = [...match.lanes.keys()]
      .map((i) => (i + turn) % match.lanes.length)
      .find((i) => match.lanes[i]!.phase !== 'out')!;
    const action = autoAction(match, lane, skill)!;
    const step = playMatch(match, action)!;
    actions.push(action);
    events.push(...step.events);
    match = step.match;
  }
  return { match, actions, events };
};
const playOut = (setup: MatchSetup, skill: number): Played => playOn(createMatch(setup, toy), skill);
const cheer: MatchAction = { lane: 0, do: 'cheer', timing: 0.5 };
const [, , matchStage, guardianStage] = toy.realmById.get('meadow')!.stages;

describe('a Cheer-Off', () => {
  it('gives the same result for the same moves, on every machine', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const rng = new Rng(seed);
      const three = (): string[] => [rng.pick(ELEMENTS), rng.pick(ELEMENTS), rng.pick(ELEMENTS)];
      const setup = setupOf(seed % 3 ? [three()] : [three(), three()], three(), { seed });
      const played = playOut(setup, rng.next());
      expect(replayMatch(setup, played.actions, toy)).toEqual(played.match);
      expect(replayMatch(JSON.parse(JSON.stringify(setup)), JSON.parse(JSON.stringify(played.actions)), toy)).toEqual(
        played.match,
      );
    }
  });

  it('never changes the match that was handed in', () => {
    const match = createMatch(setupOf([['cozy']], ['frost']), toy);
    const before = JSON.stringify(match);
    playMatch(match, cheer);
    expect(JSON.stringify(match)).toBe(before);
  });

  it('has clear turns: a move, then a hug against the gust', () => {
    let match = createMatch(setupOf([['cozy', 'play']], ['tune', 'zap']), toy);
    expect(legalActions(match, 0)).toEqual(['cheer', 'swap']);
    match = playMatch(match, cheer)!.match;
    expect(match.lanes[0]).toMatchObject({ phase: 'guard', incoming: { move: 'puff', element: 'tune' } });
    expect(legalActions(match, 0)).toEqual(['guard']);
    expect(playMatch(match, cheer)).toBeNull();
    match = playMatch(match, { lane: 0, do: 'guard', timing: 1 })!.match;
    expect(match.lanes[0]).toMatchObject({ phase: 'choose', incoming: null });
    expect(legalActions(match, 0)).toContain('snack');
  });

  it('every third gust is a strong one, and can be seen coming', () => {
    let match = createMatch(setupOf([['cozy', 'play']], ['tune'], { tough: 9, level: 30, foeLevel: 1 }), toy);
    const moves: string[] = [];
    while (moves.length < 7) {
      match = playMatch(match, cheer)!.match;
      moves.push(match.lanes[0]!.incoming!.move);
      match = playMatch(match, { lane: 0, do: 'guard', timing: 1 })!.match;
    }
    expect(moves).toEqual(['puff', 'puff', 'whirl', 'puff', 'puff', 'whirl', 'puff']);
  });

  it('a guardian sits there longer and blows harder, for one child as for four', () => {
    const foe = (tough?: number, lanes = 1) =>
      createMatch(
        setupOf(
          Array.from({ length: lanes }, () => ['cozy']),
          ['tune'],
          tough ? { tough } : {},
        ),
        toy,
      ).foes[0]!;
    expect(foe(2).courage / foe().courage).toBeCloseTo(2, 1);
    expect(foe(2).glow).toBeGreaterThan(foe().glow * 1.2);
    expect(foe(2).glow).toBeLessThan(foe().glow * 2);
    expect(foe(2, 4).glow).toBe(foe(2).glow);
    expect(foe(2).zip).toBe(foe().zip);
  });

  it('ends some day, even when nobody can move the other side', () => {
    let match = createMatch(setupOf([['cozy']], ['tune'], { level: 30, foeLevel: 1, tough: 1 }), toy);
    const calmRock = { ...match.foes[0]!, courage: 1e9, courageMax: 1e9, glow: 0 };
    match = { ...match, foes: [calmRock] };
    let cheers = 0;
    for (; match.status === 'running'; cheers++) {
      match = playMatch(match, { lane: 0, do: 'cheer', timing: 0 })!.match;
      if (match.lanes[0]!.incoming) match = playMatch(match, { lane: 0, do: 'guard', timing: 1 })!.match;
    }
    expect(match.status).toBe('lost');
    expect(cheers).toBe(B.maxTurns);
    expect(legalActions(match, 0)).toEqual([]);
  });

  it('a livelier friend swaps in without a gust', () => {
    const swap: MatchAction = { lane: 0, do: 'swap', to: 1 };
    const quick = createMatch(setupOf([['cozy', 'play']], ['tune'], { foeLevel: 1 }), toy);
    expect(playMatch(quick, swap)!.match.lanes[0]).toMatchObject({ active: 1, phase: 'choose' });
    const slow = createMatch(setupOf([['cozy', 'play']], ['tune'], { foeLevel: 20 }), toy);
    expect(playMatch(slow, swap)!.match.lanes[0]).toMatchObject({ active: 1, phase: 'guard' });
  });

  it('refuses moves that make no sense', () => {
    const match = createMatch(setupOf([['cozy', 'play']], ['tune']), toy);
    for (const bad of [
      { lane: 1, do: 'cheer', timing: 1 },
      { lane: -1, do: 'cheer', timing: 1 },
      { lane: Number.NaN, do: 'cheer', timing: 1 },
      { lane: 0, do: 'special', timing: 1 },
      { lane: 0, do: 'snack' },
      { lane: 0, do: 'guard', timing: 1 },
      { lane: 0, do: 'swap', to: 0 },
      { lane: 0, do: 'swap', to: 7 },
      { lane: 0, do: 'win' },
    ] as MatchAction[])
      expect(playMatch(match, bad), JSON.stringify(bad)).toBeNull();
    const strange = playMatch(match, { lane: 0, do: 'cheer', timing: Number.NaN })!;
    expect(strange.events[0]).toMatchObject({ grade: 'miss' });
    expect(strange.match.foes[0]!.courage).toBeGreaterThan(0);
  });

  it('rewards good timing, soft spots and close friends', () => {
    const amount = (by: string, target: string, timing: number, hearts = 0) => {
      const setup = setupOf([[by]], [target]);
      setup.lanes[0]!.team[0]!.hearts = hearts;
      const e = playMatch(createMatch(setup, toy), { lane: 0, do: 'cheer', timing })!.events[0]!;
      return e.type === 'hit' ? e.amount : 0;
    };
    const usual = amount('zap', 'cozy', 0);
    expect(amount('zap', 'cozy', 1) / usual).toBeCloseTo(1 + B.timingBonus, 1);
    expect(amount('sweet', 'cozy', 0) / usual).toBeCloseTo(B.soft, 1);
    expect(amount('splash', 'cozy', 0) / usual).toBeCloseTo(B.prickly, 1);
    expect(amount('zap', 'cozy', 0, 5)).toBeGreaterThan(usual);
    // a tap beyond the best is still only the best
    expect(amount('zap', 'cozy', 1000)).toBe(amount('zap', 'cozy', 1));
    expect([0, 0.3, 0.65, 0.9].map(timingGrade)).toEqual(['miss', 'nice', 'great', 'perfect']);
  });

  it('nobody is ever beaten: whoever has no courage left sits down, and the next friend steps in', () => {
    const { events, match } = playOut(
      setupOf([['cozy', 'zap', 'play']], ['tune', 'dream', 'sweet'], { foeLevel: 14 }),
      0,
    );
    expect(match.status).toBe('lost');
    expect(events.filter((e) => e.type === 'rest' && e.who === 'team')).toHaveLength(3);
    expect(events.at(-1)).toEqual({ type: 'end', won: false });
    expect(match.lanes[0]!.team.every((f) => f.courage === 0 && f.resting)).toBe(true);
  });

  it('comes to an end, even when nobody can win', () => {
    const { match, actions } = playOut(setupOf([['cozy']], ['cozy'], { level: 30, foeLevel: 1, tough: 100_000 }), 1);
    expect(match.status).toBe('lost');
    expect(actions.length).toBeLessThanOrEqual(B.maxActions);
  });

  it('copes with an empty side', () => {
    expect(createMatch(setupOf([[]], ['cozy']), toy).status).toBe('lost');
    expect(createMatch(setupOf([['cozy']], []), toy).status).toBe('won');
    expect(createMatch(setupOf([[], ['cozy']], ['cozy']), toy).status).toBe('running');
    expect(autoAction(createMatch(setupOf([[]], ['cozy']), toy), 0)).toBeNull();
    expect(() => createMatch(setupOf([['nobody']], ['cozy']), toy)).toThrow('Unknown Brumigo');
  });

  it('a family cheers together: more patient foes, and one of them is enough to win', () => {
    const alone = createMatch(setupOf([['cozy']], ['tune']), toy);
    const two = createMatch(setupOf([['cozy'], ['play']], ['tune']), toy);
    expect(two.foes[0]!.courage / alone.foes[0]!.courage).toBeCloseTo(1 + B.laneToughness, 1);
    let match = two;
    match.lanes[0]!.phase = 'out';
    match = playMatch(match, { lane: 1, do: 'cheer', timing: 1 })!.match;
    expect(match.status).toBe('running');
    expect(legalActions(match, 0)).toEqual([]);
  });

  it('takes the team of the player with its hearts, but not the names that a child has invented', () => {
    const p = new Play();
    p.run({ type: 'starter.choose', speciesId: 'cozy' });
    p.run({ type: 'creature.rename', uid: p.state.team[0]!, nickname: 'Bob' });
    const setup = soloSetup(p.state, toy.realmById.get('meadow')!.stages[2]!.match!, 'm-match');
    expect(setup.lanes[0]!.team).toEqual([{ uid: p.state.team[0], speciesId: 'cozy', level: 3, hearts: 1 }]);
    expect(JSON.stringify(createMatch(setup, toy))).not.toContain('Bob');
  });
});

describe('trying again', () => {
  const guardian = toy.realmById.get('meadow')!.stages.find((s) => s.match?.guardian)!;
  const after = (tries: number) => {
    const p = new Play();
    p.set((s) => void (s.flags[`match:${guardian.id}`] = tries));
    return createMatch(soloSetup(p.state, guardian.match!, guardian.id), toy).foes.map((f) => f.courage);
  };

  it('gets a little easier every time, but never too easy', () => {
    const totals = [0, 1, 2, 3, 4, 5, 50].map((n) => after(n).reduce((sum, x) => sum + x, 0));
    for (let i = 1; i < 6; i++) expect(totals[i]).toBeLessThan(totals[i - 1]!);
    expect(totals[6]).toBe(totals[5]);
    expect(totals[6]! / totals[0]!).toBeCloseTo(B.easiest, 1);
  });

  it('nobody has to train before the next try: a team that is far too small gets through one day', () => {
    // three friends of level 24 against the last guardian of the game
    const three = ['cozy', 'tune', 'frost'];
    const wins = (tries: number): number => {
      const tough = Math.max(B.easiest, 1 - tries * B.easierPerTry);
      let won = 0;
      for (let seed = 0; seed < 60; seed++) {
        const setup = setupOf([three], ['zap', 'play'], { level: 24, foeLevel: 31, seed });
        setup.foes = setup.foes.map((f, i) => ({ ...f, toughness: (i ? 2 : 1) * tough }));
        if (playOut(setup, 0.45).match.status === 'won') won++;
      }
      return won / 60;
    };
    expect(wins(0)).toBeLessThan(0.5);
    expect(wins(5)).toBeGreaterThan(wins(0) + 0.3);
  });
});

describe('the tap on the closing ring', () => {
  const { lateMs, fullMs, zeroMs } = B.ring;
  const { little, classic, explorer } = BALANCE.purify.helper;
  const rooms = [little, classic, explorer].map((helper) => helper.tolerance);

  it('has full marks around the right moment, which is a little late, like every screen and finger', () => {
    for (const room of rooms) {
      for (const offMs of [lateMs, lateMs + fullMs * room, lateMs - fullMs * room]) {
        expect(ringTiming(offMs, room)).toBe(1);
      }
      expect(ringTiming(lateMs + fullMs * room + 10, room)).toBeLessThan(1);
      expect(timingGrade(ringTiming(0, room))).toBe('perfect');
    }
  });

  it('counts early and late taps alike, less with every moment, down to nothing', () => {
    for (const room of rooms) {
      let before = 1;
      for (let away = 0; away < zeroMs * room; away += 5) {
        const marks = ringTiming(lateMs + away, room);
        expect(ringTiming(lateMs - away, room)).toBe(marks);
        expect(marks).toBeLessThanOrEqual(before);
        expect(marks).toBeGreaterThanOrEqual(0);
        // it travels in the command
        expect(marks).toBe(Number(marks.toFixed(2)));
        before = marks;
      }
      expect(ringTiming(lateMs + ((fullMs + zeroMs) / 2) * room, room)).toBeCloseTo(0.5, 2);
      for (const away of [zeroMs * room, 1000, 60_000]) {
        expect(ringTiming(lateMs + away, room)).toBe(0);
        expect(ringTiming(lateMs - away, room)).toBe(0);
      }
    }
  });

  it('gives the youngest more room than explorers', () => {
    for (let away = fullMs + 5; away < zeroMs * little.tolerance; away += 5) {
      const [young, usual, old] = rooms.map((room) => ringTiming(lateMs - away, room)) as [number, number, number];
      expect(young).toBeGreaterThan(usual);
      expect(usual).toBeGreaterThanOrEqual(old);
    }
    expect(ringTiming(lateMs + 200, classic.tolerance)).toBeGreaterThan(ringTiming(lateMs + 200, explorer.tolerance));
    expect(ringTiming(lateMs + 200)).toBe(ringTiming(lateMs + 200, classic.tolerance));
  });

  it('turns nonsense into a miss', () => {
    for (const offMs of [Number.NaN, Infinity, -Infinity, 1e308, -1e308]) expect(ringTiming(offMs)).toBe(0);
    for (const room of [Number.NaN, Infinity, 0]) expect(ringTiming(lateMs, room)).toBe(0);
  });
});

describe('the advice of Wick', () => {
  /** The only guest here is cozy: it needs something sweet or cool, grumbles at water, and makes ice melt. */
  const { match } = matchStage!;
  const strengthIn = (p: Play, uid: string): number => {
    const friend = p.state.creatures[uid]!;
    return strengthOf(toy.speciesById.get(friend.speciesId)!, friend);
  };

  it('prefers a friend that the guest needs over a stronger one that makes it grumble', () => {
    const p = new Play();
    const wet = p.friend('splash', { level: 8 });
    const plain = p.friend('zap', { level: 5 });
    const needed = p.friend('sweet', { level: 5 });
    expect(strengthIn(p, wet)).toBeGreaterThan(strengthIn(p, needed));
    expect(suggestTeam(p.state, match!, toy)).toEqual([needed, plain, wet]);
  });

  it('thinks of the answer of the guest too', () => {
    const p = new Play();
    const [plain, melts, needed] = ['zap', 'frost', 'sweet'].map((id) => p.friend(id));
    expect(suggestTeam(p.state, match!, toy)).toEqual([needed, melts, plain]);
  });

  it('takes the stronger one of two that fit alike', () => {
    const p = new Play();
    const small = p.friend('sweet', { level: 2 });
    const close = p.friend('sweet', { level: 2, love: 900 });
    const big = p.friend('sweet', { level: 6 });
    expect(suggestTeam(p.state, match!, toy)).toEqual([big, close, small]);
  });

  it('never names more than three, or somebody who is not there', () => {
    const p = new Play();
    expect(suggestTeam(p.state, match!, toy)).toEqual([]);
    const uids = ['zap', 'play', 'tune', 'frost', 'sweet', 'bloom'].map((id) => p.friend(id));
    // an app that is older than the server may own somebody whom it does not know yet
    p.set((s) => {
      s.creatures['later'] = { ...s.creatures[uids[0]!]!, uid: 'later', speciesId: 'from-tomorrow', level: 30 };
    });
    const team = suggestTeam(p.state, match!, toy);
    expect(team).toHaveLength(BALANCE.creature.teamSize);
    expect(new Set(team).size).toBe(team.length);
    for (const uid of team) expect(uids).toContain(uid);
    expect(createMatch(familySetup([{ state: p.state, uids: team }], match!, 1), toy).status).toBe('running');
  });
});

describe('a family at one table', () => {
  const { match: def } = guardianStage!;
  const NAMES = ['mum', 'dad', 'big', 'small', 'aunt'];
  /** Somebody with three friends. */
  const player = (id: string, friends = ['cozy', 'zap', 'tune'], level = 5) => {
    const p = new Play({ id });
    const uids = friends.map((friend) => p.friend(friend, { level }));
    return { state: p.state, uids };
  };
  const table = (seats: number, level?: number) => NAMES.slice(0, seats).map((id) => player(id, undefined, level));
  const guests = (match: Match): number[] => match.foes.map((foe) => foe.courage);

  it('gives everybody a lane, in the order of the chairs, with names from the word lists only', () => {
    const p = new Play({ id: 'mum' });
    const close = p.friend('zap', { level: 4, love: 400 });
    const named = p.friend('play');
    p.run({ type: 'creature.rename', uid: named, nickname: 'Zebra123' });
    const dad = player('dad', ['tune']);
    const setup = familySetup([{ state: p.state, uids: [named, close] }, dad], def!, 77);
    expect(setup.seed).toBe(77);
    expect(setup.lanes).toMatchObject([
      { playerId: 'mum', name: p.state.profile.nickname, snacks: B.snacks },
      { playerId: 'dad', name: dad.state.profile.nickname, snacks: B.snacks },
    ]);
    expect(setup.lanes[0]!.team).toEqual([
      { uid: named, speciesId: 'play', level: 1, hearts: 0 },
      { uid: close, speciesId: 'zap', level: 4, hearts: 2 },
    ]);
    const match = createMatch(setup, toy);
    expect(match.lanes.map((lane) => [lane.playerId, lane.phase])).toEqual([
      ['mum', 'choose'],
      ['dad', 'choose'],
    ]);
    expect(JSON.stringify([setup, match])).not.toContain('Zebra');
  });

  it('meets the same guests as one player alone, who remember how often the host has tried', () => {
    const p = new Play();
    p.run({ type: 'creature.team', uids: [p.friend('zap')] });
    for (const tries of [0, 1, 3, 50]) {
      p.set((s) => void (s.flags[`match:${guardianStage!.id}`] = tries));
      const alone = soloSetup(p.state, def!, guardianStage!.id);
      expect(familySetup([{ state: p.state, uids: p.state.team }], def!, alone.seed, tries)).toEqual(alone);
    }
    p.set((s) => void (s.flags = {}));
    expect(familySetup([{ state: p.state, uids: p.state.team }], def!, 1).foes).toEqual(
      soloSetup(p.state, def!, guardianStage!.id).foes,
    );
  });

  it('refuses a table that cannot be', () => {
    const mum = player('mum', ['cozy', 'zap', 'tune', 'play']);
    const dad = player('dad');
    const three = mum.uids.slice(0, 3);
    const bringing = (uids: readonly string[]) => [{ state: mum.state, uids }];
    const wrong: Array<[why: string, players: Parameters<typeof familySetup>[0]]> = [
      ['nobody', []],
      ['five', table(5)],
      ['one player on two chairs', [dad, dad]],
      ['no friend', bringing([])],
      ['no friend on the second chair', [dad, ...bringing([])]],
      ['four friends', bringing(mum.uids)],
      ['the same friend twice', bringing([three[0]!, three[1]!, three[0]!])],
      ['a friend of somebody else', bringing([three[0]!, dad.uids[1]!])],
      ['somebody who has left', bringing(['gone'])],
      ['a word that every object knows', bringing(['constructor'])],
      ['the family of every object', bringing(['__proto__'])],
    ];
    for (const [why, players] of wrong) {
      let error: unknown;
      try {
        familySetup(players, def!, 1);
      } catch (e) {
        error = e;
      }
      expect(error, why).toBeInstanceOf(GameError);
      expect((error as GameError).code, why).toBe('invalid');
    }
    expect(familySetup(bringing(three), def!, 1).lanes).toHaveLength(1);
    expect(familySetup(table(4), def!, 1).lanes).toHaveLength(B.maxLanes);
  });

  it('plays to the end with two, three and four lanes, the same way every time', () => {
    for (const seats of [2, 3, 4]) {
      for (let seed = 1; seed <= 12; seed++) {
        const setup = familySetup(table(seats), def!, seed);
        const played = playOut(setup, 0.6);
        expect(played.match.status).toBe('won');
        expect(new Set(played.actions.map((action) => action.lane)).size).toBe(seats);
        expect(replayMatch(setup, played.actions, toy)).toEqual(played.match);
      }
    }
  });

  it('goes on when somebody goes home, and can still win', () => {
    for (const seats of [2, 3, 4]) {
      for (let gone = 0; gone < seats; gone++) {
        const middle = playOn(createMatch(familySetup(table(seats), def!, gone), toy), 0.5, seats * 2).match;
        const before = JSON.stringify(middle);
        const { match, events } = leaveLane(middle, gone);
        expect(JSON.stringify(middle)).toBe(before);
        expect(events).toEqual([]);
        expect(match).toMatchObject({ status: 'running', foe: middle.foe, log: middle.log + 1 });
        expect(match.lanes[gone]).toEqual({ ...middle.lanes[gone]!, phase: 'out', incoming: null });
        expect(legalActions(match, gone)).toEqual([]);
        expect(match.lanes.filter((_, i) => i !== gone)).toEqual(middle.lanes.filter((_, i) => i !== gone));
        expect(playOn(match, 0.7).match.status).toBe('won');
      }
    }
  });

  it('takes the gust away from somebody who leaves in the middle of a hug', () => {
    const { match } = playMatch(createMatch(familySetup(table(2), def!, 1), toy), cheer)!;
    expect(match.lanes[0]).toMatchObject({ phase: 'guard', incoming: { move: 'puff' } });
    expect(leaveLane(match, 0).match.lanes[0]).toMatchObject({ phase: 'out', incoming: null });
  });

  it('has guests as patient as if that player had never come', () => {
    for (const seats of [2, 3, 4]) {
      const players = table(seats);
      const full = createMatch(familySetup(players, def!, 1), toy);
      const fewer = createMatch(familySetup(players.slice(1), def!, 1), toy);
      const { match } = leaveLane(full, 0);
      for (const [i, foe] of match.foes.entries()) {
        expect(Math.abs(foe.courage - fewer.foes[i]!.courage)).toBeLessThanOrEqual(1);
        expect(foe.courageMax).toBe(foe.courage);
        expect(Number.isInteger(foe.courage)).toBe(true);
        expect(foe).toMatchObject({ glow: full.foes[i]!.glow, zip: full.foes[i]!.zip });
      }
    }
    // one after the other goes home: whoever stays has the same guests as somebody who came alone
    const alone = createMatch(familySetup(table(1), def!, 1), toy);
    const four = createMatch(familySetup(table(4), def!, 1), toy);
    const last = [1, 2, 3].reduce((match, lane) => leaveLane(match, lane).match, four);
    for (const [i, courage] of guests(last).entries()) {
      expect(Math.abs(courage - guests(alone)[i]!)).toBeLessThanOrEqual(2);
    }
  });

  it('keeps the ribbon of a tired guest where it was, and leaves a resting one alone', () => {
    let match = createMatch(familySetup(table(3), def!, 1), toy);
    while (match.foe === 0) match = playOn(match, 0.8, 1).match;
    match = playOn(match, 0.8, 4).match;
    const [resting, tired] = match.foes;
    expect(resting).toMatchObject({ resting: true, courage: 0 });
    const after = leaveLane(match, 2).match.foes;
    expect(after[0]).toEqual(resting);
    expect(tired!.courage).toBeLessThan(tired!.courageMax);
    expect(after[1]!.courage / after[1]!.courageMax).toBeCloseTo(tired!.courage / tired!.courageMax, 1);
    // nobody is moved by a chair alone
    const nearlyThere = { ...match, foes: [resting!, { ...tired!, courage: 1 }] };
    expect(leaveLane(nearlyThere, 2).match.foes[1]).toMatchObject({ courage: 1, resting: false });
  });

  it('is over when the last one goes home, or when only tired teams are left', () => {
    const two = createMatch(familySetup(table(2), def!, 1), toy);
    const one = leaveLane(two, 0).match;
    const nobody = leaveLane(one, 1);
    expect(nobody.events).toEqual([{ type: 'end', won: false }]);
    expect(nobody.match).toMatchObject({ status: 'lost', lanes: [{ phase: 'out' }, { phase: 'out', incoming: null }] });
    expect(guests(nobody.match)).toEqual(guests(one));
    expect(leaveLane(nobody.match, 1)).toEqual({ match: nobody.match, events: [] });

    const tired = { ...two, lanes: two.lanes.map((lane, i) => (i ? lane : { ...lane, phase: 'out' as const })) };
    expect(leaveLane(tired, 1).events).toEqual([{ type: 'end', won: false }]);
  });

  it('does not care who leaves an empty chair, or a table that has already won', () => {
    const running = leaveLane(createMatch(familySetup(table(3), def!, 1), toy), 1).match;
    for (const lane of [1, 3, -1, 0.5, Number.NaN]) {
      expect(leaveLane(running, lane)).toEqual({ match: running, events: [] });
    }
    const { match: won } = playOut(familySetup(table(2), def!, 1), 0.9);
    expect(won.status).toBe('won');
    expect(leaveLane(won, 0)).toEqual({ match: won, events: [] });
  });

  it('is not harder for the others than without the one who left', () => {
    const games = 150;
    for (const seats of [2, 3, 4]) {
      let left = 0;
      let neverCame = 0;
      for (let seed = 0; seed < games; seed++) {
        const rng = new Rng(seed * 31 + seats);
        const three = (): string[] => [rng.pick(ELEMENTS), rng.pick(ELEMENTS), rng.pick(ELEMENTS)];
        const setup = setupOf(Array.from({ length: seats }, three), three(), { seed, tough: 1.5 });
        const gone = seed % seats;
        const middle = playOn(createMatch(setup, toy), 0.5, seats * 6).match;
        if (playOn(leaveLane(middle, gone).match, 0.5).match.status === 'won') left++;
        const without = { ...setup, lanes: setup.lanes.filter((_, i) => i !== gone) };
        if (playOut(without, 0.5).match.status === 'won') neverCame++;
      }
      // so few games need room for luck. Nothing is proven when nearly everybody wins, or nobody
      expect(left, `${seats} chairs`).toBeGreaterThanOrEqual(neverCame - games * 0.1);
      expect(left).toBeGreaterThan(games * 0.2);
      expect(neverCame).toBeLessThan(games * 0.8);
    }
  });
});

describe('balance', () => {
  /** Share of matches won with random teams, and moves per match. */
  const odds = (skill: number, more: { level?: number; foeLevel?: number; tough?: number } = {}) => {
    const rng = new Rng(99);
    const three = (): string[] => [rng.pick(ELEMENTS), rng.pick(ELEMENTS), rng.pick(ELEMENTS)];
    let won = 0;
    let moves = 0;
    const games = 150;
    for (let seed = 0; seed < games; seed++) {
      const { match, actions } = playOut(setupOf([three()], three(), { ...more, seed }), skill);
      if (match.status === 'won') won++;
      moves += actions.length;
    }
    return { won: won / games, moves: moves / games };
  };

  it('a child with a little rhythm wins against equals, in a minute or two', () => {
    const child = odds(0.5);
    expect(child.won).toBeGreaterThan(0.9);
    expect(child.moves).toBeGreaterThan(8);
    expect(child.moves).toBeLessThan(26);
    expect(odds(0.3).won).toBeGreaterThan(0.75);
  });

  it('nobody needs quick fingers: big buttons do a little better than an average child', () => {
    expect(timingGrade(B.steadyTiming)).toBe('great');
    for (const more of [{}, { foeLevel: 8 }, { tough: 2 }]) {
      expect(odds(B.steadyTiming, more).won).toBeGreaterThanOrEqual(odds(0.5, more).won);
    }
    expect(odds(1, { tough: 2 }).won).toBeGreaterThan(odds(B.steadyTiming, { tough: 2 }).won);
  });

  it('there is something to get better at, and something to grow for', () => {
    expect(odds(0).won).toBeLessThan(0.65);
    expect(odds(0.5, { foeLevel: 10 }).won).toBeLessThan(0.75);
    expect(odds(0.5, { foeLevel: 10, level: 9 }).won).toBeGreaterThan(odds(0.5, { foeLevel: 10 }).won + 0.15);
    expect(odds(0.95, { foeLevel: 8 }).won).toBeGreaterThan(0.95);
  });

  it('no element is the best one', () => {
    const rng = new Rng(7);
    const wins = ELEMENTS.map((mine) => {
      let won = 0;
      for (let seed = 0; seed < 96; seed++) {
        const foes = [ELEMENTS[seed % 12]!, rng.pick(ELEMENTS)];
        if (playOut(setupOf([[mine, mine]], foes, { seed }), 0.35).match.status === 'won') won++;
      }
      return won / 96;
    });
    expect(Math.max(...wins) - Math.min(...wins)).toBeLessThan(0.25);
  });
});
