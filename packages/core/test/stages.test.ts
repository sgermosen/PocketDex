import { describe, expect, it } from 'vitest';
import type { Command } from '../src/index.ts';
import {
  albumFull,
  BALANCE,
  DAY,
  execute,
  matchOpen,
  matchSeed,
  maxLove,
  peekStage,
  realmShare,
} from '../src/index.ts';
import { cheerOff, only, Play } from './support/play.ts';
import { toy, toyRaw, toyWith } from './support/toy-content.ts';

const meadow = toy.realmById.get('meadow')!;
const [, clearStage, matchStage] = meadow.stages;

/** On a walk, with this stage of the meadow open and nobody passing by. */
const at = (stage: number, id = 'player'): Play => {
  const p = new Play({ id }).outside();
  p.set((s) => {
    const realm = s.realms['meadow']!;
    realm.stage = stage;
    for (const def of meadow.stages.slice(0, stage)) {
      realm.stages[def.id] = {
        goals: def.goals.map(() => 9999),
        bonus: [],
        cleared: true,
        stars: 1,
        bonusClaimed: false,
      };
    }
    s.nextWalkBy = 1e9;
    s.nextWell = 1e9;
    s.light.current = 10;
  });
  return p;
};
const progress = (p: Play, id: string) => p.state.realms['meadow']!.stages[id]!;

describe('a stage of the map', () => {
  it('is cleared by its goals, gives its reward and opens the next one', () => {
    const p = at(0);
    const events = p.walk(200);
    expect(only(events, 'stage.cleared')).toEqual([
      { type: 'stage.cleared', stage: 'm-walk', realm: 'meadow', grants: [{ type: 'buttons', amount: 5 }] },
    ]);
    expect(only(events, 'stage.star')).toEqual([{ type: 'stage.star', stage: 'm-walk', stars: 1 }]);
    expect(only(events, 'wallet').filter((e) => e.reason === 'stage:m-walk')).toHaveLength(1);
    expect(p.state.realms['meadow']).toMatchObject({ stage: 1, cleared: false });
    p.walk(400);
    expect(p.events('stage.cleared')).toHaveLength(1);
  });

  it('keeps its bonus goals open for later: one star each, and one present for all three', () => {
    const p = at(0);
    expect(p.refused({ type: 'stage.bonus', stage: 'm-walk' })).toBe('notReady');
    p.walk(200);
    p.help('play');
    expect(progress(p, 'm-walk').stars).toBe(2);
    expect(p.refused({ type: 'stage.bonus', stage: 'm-walk' })).toBe('notReady');
    p.set((s) => void (s.nextWell = 1));
    p.walk(10);
    p.run({ type: 'well.open', at: { kind: 'walkby' } });
    expect(progress(p, 'm-walk').stars).toBe(3);
    const { thread } = p.state.wallet;
    p.run({ type: 'stage.bonus', stage: 'm-walk' });
    expect(p.state.wallet.thread).toBe(thread + 77);
    expect(p.refused({ type: 'stage.bonus', stage: 'm-walk' })).toBe('alreadyClaimed');
    expect(p.refused({ type: 'stage.bonus', stage: 'nowhere' })).toBe('notFound');
    expect(p.refused({ type: 'stage.bonus', stage: 'h-walk' })).toBe('notReady');
  });

  it('counts from the moment it opens, not before', () => {
    const p = at(0);
    p.help('play');
    p.help('zap');
    p.walk(200);
    expect(p.state.realms['meadow']!.stage).toBe(1);
    expect(peekStage(p.state, meadow, clearStage!).goals).toEqual([0]);
    p.help('tune');
    expect(progress(p, 'm-clear').goals).toEqual([1]);
    expect(p.state.realms['harbor']!.stages).toEqual({});
  });

  it('shows how far a globe is', () => {
    expect([0, 1, 3].map((stage) => realmShare(at(stage).state, meadow))).toEqual([0, 0.25, 0.75]);
    expect(realmShare(new Play().state, toy.realmById.get('harbor')!)).toBe(0);
  });
});

describe('an update that asks for less than before', () => {
  const harder = toyWith(
    {},
    {
      realms: toyRaw.realms.map((r) => ({
        ...r,
        stages: r.stages.map((s) =>
          s.id === 'm-walk'
            ? { ...s, goals: [{ kind: 'walk', meters: 400 }], bonus: [{ kind: 'purify', count: 3 }, s.bonus![1]!] }
            : s,
        ),
      })),
    },
  );
  const before = (meters: number): Play => {
    const p = at(0);
    p.content = harder;
    p.walk(meters);
    p.help('play');
    p.help('zap');
    return p;
  };

  it('opens the next stage with the next sign of life, because nothing would move its goal again', () => {
    const p = before(250);
    expect(progress(p, 'm-walk')).toMatchObject({ goals: [250], bonus: [2, 0], cleared: false });
    p.content = toy;
    const events = p.run({ type: 'tick', activeMs: 0 });
    expect(only(events, 'stage.cleared')).toHaveLength(1);
    expect(progress(p, 'm-walk')).toMatchObject({ cleared: true, stars: 2 });
    expect(p.state.realms['meadow']!.stage).toBe(1);
    expect(p.run({ type: 'tick', activeMs: 0 })).toEqual([]);
  });

  it('gives a missing star on the next day', () => {
    const p = before(400);
    expect(progress(p, 'm-walk')).toMatchObject({ cleared: true, stars: 1 });
    p.content = toy;
    p.toNextDay();
    expect(only(p.run({ type: 'tick', activeMs: 0 }), 'stage.star')).toEqual([
      { type: 'stage.star', stage: 'm-walk', stars: 2 },
    ]);
  });
});

describe('a Cheer-Off', () => {
  const ready = (level = 9): Play => {
    const p = at(2);
    const uids = ['bloom', 'tide', 'splash'].flatMap((id) =>
      toy.speciesById.has(id) ? [p.friend(id, { level })] : [],
    );
    p.run({ type: 'creature.team', uids });
    p.walk(100);
    return p;
  };

  it('waits for the other goals of its stage', () => {
    const p = at(2);
    const cmd = cheerOff(p, 'm-match');
    expect(p.refused(cmd)).toBe('notReady');
    p.walk(100);
    expect(matchOpen(p.state, matchStage!, progress(p, 'm-match'))).toBe(true);
  });

  it('is won with the same rules on the phone and on the server, and makes friends closer', () => {
    const p = ready();
    const love = Object.values(p.state.creatures)
      .filter((c) => p.state.team.includes(c.uid))
      .map((c) => c.love);
    const events = p.run(cheerOff(p, 'm-match'));
    expect(only(events, 'match.result')).toEqual([{ type: 'match.result', stage: 'm-match', won: true }]);
    expect(only(events, 'stage.cleared')).toHaveLength(1);
    expect(p.state.stats.matchesWon).toBe(1);
    const after = Object.values(p.state.creatures)
      .filter((c) => p.state.team.includes(c.uid))
      .map((c) => c.love);
    expect(after).toEqual(love.map((n) => n + BALANCE.creature.loveMatch));
  });

  it('may be lost as often as it takes, and nothing is taken away', () => {
    const p = ready();
    const { wallet, bag, xp, creatures } = p.state;
    for (let i = 0; i < 3; i++) {
      const giveUp = {
        type: 'match.finish',
        stage: 'm-match',
        seed: matchSeed(p.state, 'm-match'),
        actions: [],
      } as const;
      expect(only(p.run({ ...giveUp, actions: [] }), 'match.result')).toEqual([
        { type: 'match.result', stage: 'm-match', won: false },
      ]);
    }
    expect(p.state).toMatchObject({ wallet, bag, xp, creatures });
    expect(only(p.run(cheerOff(p, 'm-match')), 'match.result')[0]!.won).toBe(true);
  });

  it('cannot be claimed without playing it', () => {
    const p = ready();
    const played = cheerOff(p, 'm-match');
    expect(p.refused({ ...played, stage: 'm-guardian' })).toBe('notReady');
    expect(p.refused({ ...played, stage: 'nowhere' })).toBe('notReady');
    // a seed of one's own choice would allow to look for a lucky one
    expect(p.refused({ ...played, seed: played.seed + 1 })).toBe('invalid');
    expect(p.refused({ ...played, actions: Array(BALANCE.match.maxActions + 1).fill(played.actions[0]) })).toBe(
      'invalid',
    );
    expect(p.refused({ ...played, actions: [null as never] })).toBe('invalid');
    p.run({ ...played, actions: played.actions.slice(0, 1) });
    expect(p.state.stats.matchesWon).toBe(0);
    // the same recording does not fit the next try
    expect(p.refused(played)).toBe('invalid');
    p.run({ type: 'creature.team', uids: [] });
    expect(p.refused(cheerOff(p, 'm-match'))).toBe('invalid');
  });

  it('is over when it is won', () => {
    const p = at(2);
    p.run({ type: 'creature.team', uids: [p.friend('cozy', { level: 9 })] });
    p.set((s) => {
      s.realms['meadow']!.stages['m-match'] = {
        goals: [100, 1],
        bonus: [],
        cleared: false,
        stars: 0,
        bonusClaimed: false,
      };
    });
    expect(matchOpen(p.state, matchStage!, progress(p, 'm-match'))).toBe(false);
    expect(p.refused(cheerOff(p, 'm-match'))).toBe('notReady');
  });
});

describe('a team that has changed while the Cheer-Off was open', () => {
  /** Three small friends in front of the guardian. The buddy among them is one step before its first heart. */
  const nearly = (id = 'player'): Play => {
    const p = at(3, id);
    const love = BALANCE.creature.hearts[0] - 1;
    const uids = ['zap', 'tune', 'play'].map((friend) => p.friend(friend, { love }));
    p.run({ type: 'creature.team', uids });
    p.run({ type: 'creature.buddy', uid: uids[0]! });
    return p;
  };
  const loved = (p: Play, love: number): Play =>
    p.set((s) => {
      for (const uid of s.team) s.creatures[uid]!.love = love;
    });
  /** What the rules say about it, without doing it. */
  const wins = (p: Play, cmd: Command): boolean => {
    const r = execute(p.state, cmd, p.ctx);
    return r.ok && only(r.events, 'match.result')[0]!.won;
  };

  it('still has won what it has won on the screen, although a walk has given somebody a heart', () => {
    const answers = Array.from({ length: 40 }, (_, n) => {
      const p = nearly(`child-${n}`);
      const played = cheerOff(p, 'm-guardian', 0.3);
      const onTheScreen = wins(p, played);
      expect(only(p.walk(100), 'love')).toMatchObject([{ hearts: 1, heartUp: true }]);
      const { hearts: _forgotten, ...withoutHearts } = played;
      return { onTheScreen, withItsHearts: wins(p, played), asItIsNow: wins(p, withoutHearts) };
    });
    for (const { onTheScreen, withItsHearts } of answers) expect(withItsHearts).toBe(onTheScreen);
    // a stronger friend lets a guest rest one cheer earlier, and then the recorded moves do not fit any more
    expect(answers).toContainEqual({ onTheScreen: true, withItsHearts: true, asItIsNow: false });
    expect(answers).toContainEqual({ onTheScreen: false, withItsHearts: false, asItIsNow: false });
  });

  it('still has won when somebody new has sat down on a free chair', () => {
    const p = nearly();
    const [first, second, third] = p.state.team as [string, string, string];
    p.run({ type: 'creature.team', uids: [first, second] });
    const played = cheerOff(p, 'm-guardian', 0.9);
    expect(wins(p, played)).toBe(true);
    // two grown-ups have just nodded to a trade
    p.run({ type: 'sys.trade', giveUid: third, receive: { ...p.state.creatures[third]!, speciesId: 'comet' } });
    expect(p.state.team).toHaveLength(3);
    expect(wins(p, played)).toBe(true);
  });

  it('gains nothing from hearts that it does not have', () => {
    const p = loved(nearly(), maxLove());
    const dreamt = cheerOff(p, 'm-guardian', 0.3);
    expect(dreamt.hearts).toEqual([5, 5, 5]);
    expect(wins(p, dreamt)).toBe(true);
    loved(p, 0);
    expect(wins(p, dreamt)).toBe(false);
    const honest = cheerOff(p, 'm-guardian', 0.95);
    expect(p.run({ ...honest, hearts: [5, 5, 5] })).toEqual(loved(nearly(), 0).run(honest));
  });

  it('is refused with too many, negative and broken hearts, or none at all', () => {
    const p = nearly();
    const played = cheerOff(p, 'm-guardian');
    const strange: unknown[] = [
      [0, 0, 0, 0],
      [0, 0, -1],
      [0, 0, 6],
      [0, 0.5, 0],
      [0, Number.NaN, 0],
      [Number.POSITIVE_INFINITY, 0, 0],
      [0, 0, '0'],
      [0, 0, null],
      [0, 0, [0]],
      Array(3),
      [],
      '000',
      { length: 3 },
      {},
      null,
      0,
      true,
    ];
    for (const hearts of strange) {
      expect(p.refused({ ...played, hearts: hearts as number[] }), JSON.stringify(hearts)).toBe('invalid');
    }
    expect(p.refused(played)).toBe('accepted');
  });
});

describe('the guardian', () => {
  /** The guardian has been cheered up and stands there. */
  const cheered = (): Play => {
    const p = at(3);
    p.run({ type: 'creature.team', uids: ['cozy', 'zap'].map((id) => p.friend(id, { level: 9, love: 900 })) });
    p.run(cheerOff(p, 'm-guardian', 0.95));
    return p;
  };
  const guardian = (p: Play) => p.state.personal.find((x) => x.stageId === 'm-guardian');
  const greet = (p: Play) =>
    p.run({ type: 'purify.start', from: { kind: 'personal', id: guardian(p)!.id }, mode: 'steps' });

  it('comes when the Cheer-Off is won, with half of its Mist, and costs no Light', () => {
    const p = cheered();
    expect(guardian(p)).toMatchObject({
      speciesId: 'meadow-guardian',
      kind: 'stage',
      mistShare: BALANCE.purify.guardianMist,
    });
    p.set((s) => void (s.light.current = 0));
    greet(p);
    expect(p.state.encounter!.mist).toBe(Math.round(p.state.encounter!.mistMax * BALANCE.purify.guardianMist));
  });

  it('waits as long as it takes, whether nobody comes or it wandered off', () => {
    const p = cheered();
    p.run({ type: 'outing.end' });
    p.wait(100 * DAY).tick();
    p.outside();
    greet(p);
    p.run({ type: 'purify.leave' });
    expect(guardian(p)).toBeDefined();
    greet(p);
    p.run({ type: 'purify.feeling', guess: p.state.encounter!.feelings[0]! });
    p.set((s) => {
      s.encounter!.mist = 5000;
      s.encounter!.round = s.encounter!.rounds;
    });
    p.run({ type: 'purify.round', charm: p.state.encounter!.charms[0]!, score: 0 });
    expect(p.events('slipped').at(-1)).toEqual({ type: 'slipped', speciesId: 'meadow-guardian', trailMeters: 0 });
    expect(guardian(p)).toMatchObject({ kind: 'stage', stageId: 'm-guardian' });
    // nobody can farm it while it waits
    expect(p.refused(cheerOff(p, 'm-guardian'))).toBe('notReady');
  });

  it('can be cheered up again when it got lost, so that nobody is ever stuck', () => {
    const p = cheered();
    p.set((s) => void (s.personal = []));
    p.run(cheerOff(p, 'm-guardian', 0.95));
    expect(guardian(p)).toBeDefined();
  });

  it('sets the globe free, opens the next one and remembers the day', () => {
    const p = cheered();
    greet(p);
    p.soothe();
    expect(p.events('realm.cleared')).toEqual([{ type: 'realm.cleared', realm: 'meadow', next: 'harbor' }]);
    expect(p.state.realms['meadow']).toMatchObject({ cleared: true, stage: 4, clearedAt: p.now });
    expect(p.state.realms['harbor']).toMatchObject({ unlocked: true, stage: 0 });
    p.run({ type: 'realm.select', realm: 'harbor' });
    p.walk(300);
    expect(p.state.realms['harbor']).toMatchObject({ stage: 1, cleared: true });
    expect(p.events('realm.cleared').at(-1)).toEqual({ type: 'realm.cleared', realm: 'harbor' });
  });

  it('is freed for its own globe, also when another one stands on the shelf', () => {
    const p = cheered();
    p.set((s) => {
      s.realms['harbor']!.unlocked = true;
      s.realm = 'harbor';
    });
    greet(p);
    p.soothe();
    expect(p.state.realms['meadow']!.cleared).toBe(true);
  });
});

describe('a Cheer-Off of the family', () => {
  it('counts for the stage of the player', () => {
    const p = at(2);
    p.walk(100);
    const { together } = p.state.stats;
    const events = p.run({ type: 'sys.match', stage: 'm-match' });
    expect(only(events, 'stage.cleared')).toHaveLength(1);
    expect(only(events, 'together')).toEqual([{ type: 'together', what: 'match' }]);
    expect(p.state.stats).toMatchObject({ together: together + 1, matchesWon: 1 });
  });

  it('thanks a helper who is somewhere else, five times a day', () => {
    const p = at(0);
    const thanks = Array.from({ length: BALANCE.limits.togetherPerDay + 2 }, () =>
      only(p.run({ type: 'sys.match', stage: 'm-match' }), 'wallet')
        .filter((e) => e.reason === 'helped')
        .map((e) => e.amount),
    );
    expect(thanks).toEqual([...Array(BALANCE.limits.togetherPerDay).fill([BALANCE.reward.helpedButtons]), [], []]);
    expect(p.state.realms['meadow']!.stage).toBe(0);
  });
});

describe('the globe shelf', () => {
  it('opens only what is awake', () => {
    const p = at(0);
    expect(p.refused({ type: 'realm.select', realm: 'harbor' })).toBe('locked');
    expect(p.refused({ type: 'realm.select', realm: 'atlantis' })).toBe('notFound');
    expect(p.refused({ type: 'realm.select', realm: '__proto__' })).toBe('notFound');
    p.run({ type: 'realm.introSeen', realm: 'meadow' });
    expect(p.state.realms['meadow']!.introSeen).toBe(true);
    p.set((s) => void (s.realms['harbor']!.unlocked = true));
    p.meet('play');
    expect(p.refused({ type: 'realm.select', realm: 'harbor' })).toBe('busy');
    p.run({ type: 'purify.leave' });
    p.run({ type: 'realm.select', realm: 'harbor' });
    expect(only(p.run({ type: 'realm.select', realm: 'harbor' }), 'realm.selected')).toEqual([]);
  });
});

describe('a full album', () => {
  it('never locks a goal that asks for new friends', () => {
    const find = {
      id: 'm-find',
      title: 'Find',
      kind: 'walk',
      goals: [{ kind: 'discover', count: 3 }],
      rewards: [],
    } as const;
    const realms = toyRaw.realms.map((r) =>
      r.id === 'meadow' ? { ...r, stages: [{ ...find, goals: [...find.goals], rewards: [] }] } : r,
    );
    const content = toyWith({}, { realms });
    const p = new Play({ content }).outside();
    for (const s of content.species) if (s.realm === 'meadow' && s.rarity !== 'legendary') p.friend(s.id);
    expect(albumFull(p.state, content, 'meadow')).toBe(true);
    p.walk(10);
    expect(p.state.realms['meadow']!.cleared).toBe(true);

    // the first friend is a new page as well; meeting somebody again is not
    const half = new Play({ content }).outside();
    for (const [friend, pages] of [
      ['play', 2],
      ['play', 2],
      ['zap', 3],
    ] as const) {
      half.help(friend);
      expect(half.state.realms['meadow']!.stages['m-find']!.goals).toEqual([pages]);
    }
  });
});
