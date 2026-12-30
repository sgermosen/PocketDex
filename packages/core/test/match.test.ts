import { describe, expect, it } from 'vitest';
import type { MatchAction } from '../src/index.ts';
import {
  autoAction,
  BALANCE,
  createMatch,
  ELEMENTS,
  legalActions,
  playMatch,
  Rng,
  replayMatch,
  ringTiming,
  soloSetup,
  timingGrade,
} from '../src/index.ts';
import { playOut, setupOf } from './support/matches.ts';
import { Play } from './support/play.ts';
import { toy, toyWith } from './support/toy-content.ts';

const B = BALANCE.match;
const cheer: MatchAction = { lane: 0, do: 'cheer', timing: 0.5 };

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

  it('only knows the chart: a soft spot of its own helps in a meeting and never here', () => {
    const wishes = toyWith(
      {},
      { species: toy.species.map((s) => ({ ...s, softSpot: { needs: 'cozy', because: 'It is cold.' } })) },
    );
    const setup = setupOf([['cozy', 'play', 'zap']], ['splash', 'tune', 'zap'], { seed: 7 });
    const played = playOut(setup, 0.6);
    expect(createMatch(setup, wishes)).toEqual(createMatch(setup, toy));
    expect(replayMatch(setup, played.actions, wishes)).toEqual(played.match);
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
    const totals = [0, 1, 2, 3, 4, 50].map((n) => after(n).reduce((sum, x) => sum + x, 0));
    for (let i = 1; i < 5; i++) expect(totals[i]).toBeLessThan(totals[i - 1]!);
    expect(totals[5]).toBe(totals[4]);
    expect(totals[5]! / totals[0]!).toBeCloseTo(B.easiest, 1);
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
