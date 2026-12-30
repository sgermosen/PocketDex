/** Whom to take along, a whole family against the same guests, and what happens when somebody goes home. */
import { describe, expect, it } from 'vitest';
import type { Match, MatchAction } from '../src/index.ts';
import {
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
  soloSetup,
  strengthOf,
  suggestTeam,
} from '../src/index.ts';
import { playOn, playOut, setupOf } from './support/matches.ts';
import { Play } from './support/play.ts';
import { toy } from './support/toy-content.ts';

const B = BALANCE.match;
const cheer: MatchAction = { lane: 0, do: 'cheer', timing: 0.5 };
const [, , matchStage, guardianStage] = toy.realmById.get('meadow')!.stages;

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
  /** Somebody who brings all of these friends. */
  const player = (id: string, friends = ['cozy', 'zap', 'tune']) => {
    const p = new Play({ id });
    const uids = friends.map((friend) => p.friend(friend, { level: 5 }));
    return { state: p.state, uids };
  };
  const table = (seats: number) => NAMES.slice(0, seats).map((id) => player(id));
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
        // in the middle of a game the numbers are uneven, and courage stays a whole number all the same
        for (const { courage, courageMax } of match.foes) expect([courage % 1, courageMax % 1]).toEqual([0, 0]);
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
    const nothingHappens = (match: Match, lane: number): void => {
      const before = JSON.stringify(match);
      const step = leaveLane(match, lane);
      expect(step.events).toEqual([]);
      // not only an equal one: the server compares, and tells everybody about a match that is another one
      expect(step.match).toBe(match);
      expect(JSON.stringify(match)).toBe(before);
    };
    const running = leaveLane(createMatch(familySetup(table(3), def!, 1), toy), 1).match;
    for (const lane of [1, 3, -1, 0.5, Number.NaN]) nothingHappens(running, lane);
    const { match: won } = playOut(familySetup(table(2), def!, 1), 0.9);
    expect(won.status).toBe('won');
    nothingHappens(won, 0);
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
