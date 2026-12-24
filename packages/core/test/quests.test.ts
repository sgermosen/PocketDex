import { describe, expect, it } from 'vitest';
import type { Objective, QuestDef, QuestState } from '../src/index.ts';
import { AGE_BANDS, BALANCE, DAY, execute, familyBoard, familyNews, familyQuest, fitObjective, questDone, targetOf, walkQuests } from '../src/index.ts';
import { possibleOn } from '../src/quest-fit.ts';
import { only, Play } from './support/play.ts';
import { toy, toyRaw, toyWith } from './support/toy-content.ts';

const quest = (id: string, tier: QuestDef['tier'], objective: Objective): QuestDef => ({
  id,
  tier,
  title: id,
  text: 'A quest.',
  objective,
  rewards: [{ type: 'buttons', amount: 5 }],
});

describe('quests for the next walk', () => {
  const walks = toyWith({}, { quests: ['a', 'b', 'c', 'd', 'e'].map((id) => quest(id, 'walk', { kind: 'walk', meters: 500 })) });

  it('are different for everybody and change from walk to walk', () => {
    const board = (id: string, page: number) => {
      const p = new Play({ id, content: walks }).set((s) => void (s.quests.page = page));
      return walkQuests(walks, p.state, '2026-10-14').map((q) => q.id);
    };
    expect(board('a', 3)).toEqual(board('a', 3));
    expect(new Set(Array.from({ length: 30 }, (_, i) => board(`p${i}`, 0)[0])).size).toBe(5);
    expect(new Set(Array.from({ length: 30 }, (_, page) => board('a', page)[0])).size).toBe(5);
  });

  it('wait until they are done, however long that takes', () => {
    const p = new Play({ content: walks }).outside();
    const [mine] = p.state.quests.walk;
    p.walk(150);
    for (let i = 0; i < 5; i++) {
      p.run({ type: 'outing.end' });
      p.wait(9 * DAY).outside();
      expect(p.state.quests.walk).toEqual([{ ...mine, progress: 150 }]);
    }
  });

  it('make room for a fresh one with the next walk, and not with the next day', () => {
    const p = new Play({ content: walks }).outside();
    const [mine] = p.state.quests.walk;
    p.walk(1000);
    p.run({ type: 'quest.claim', id: mine!.id });
    p.run({ type: 'outing.end' });
    p.toNextDay().tick();
    expect(p.state.quests.walk).toMatchObject([{ id: mine!.id, claimed: true }]);
    p.outside();
    expect(p.state.quests.walk).toMatchObject([{ progress: 0, claimed: false }]);
    expect(p.state.quests.walk[0]!.id).not.toBe(mine!.id);
  });

  it('pay the same for one walk a week as for one a day', () => {
    const earned = (days: number) => {
      const p = new Play({ content: walks });
      for (let i = 0; i < 6; i++) {
        p.outside();
        p.walk(1000);
        p.run({ type: 'outing.end' });
        p.wait(days * DAY);
      }
      return p.events('wallet').reduce((sum, e) => sum + (e.reason.startsWith('quest:') || e.reason === 'buttonCard' ? e.amount : 0), 0);
    };
    expect(earned(7)).toBe(earned(1));
    expect(earned(1)).toBeGreaterThan(0);
  });

  it('can be swapped a few times, but not when they are done', () => {
    const p = new Play({ content: walks }).outside();
    const seen = [p.state.quests.walk[0]!.id];
    for (let i = 0; i < BALANCE.limits.questSwapsPerDay; i++) {
      p.run({ type: 'quest.swap', id: seen.at(-1)! });
      seen.push(p.state.quests.walk[0]!.id);
      expect(seen.at(-1)).not.toBe(seen.at(-2));
    }
    expect(p.refused({ type: 'quest.swap', id: seen.at(-1)! })).toBe('dailyCap');
    p.toNextDay().outside();
    expect(p.refused({ type: 'quest.swap', id: 'nothing' })).toBe('notFound');
    expect(p.refused({ type: 'quest.swap', id: p.state.quests.family[0]?.id ?? 'family-walk' })).toBe('notFound');
    p.walk(1000);
    expect(p.refused({ type: 'quest.swap', id: seen.at(-1)! })).toBe('alreadyClaimed');
  });

  it('an untouched one that cannot be done here makes room, a started one does not', () => {
    const harbor = quest('harbor-one', 'purify', { kind: 'purify', count: 2, realm: 'harbor' });
    const easy = quest('easy', 'purify', { kind: 'purify', count: 1 });
    const content = toyWith({}, { quests: [harbor, easy] });
    const next = (progress: number) => {
      const p = new Play({ content }).set((s) => void (s.quests = { ...s.quests, page: 1, walk: [{ id: 'harbor-one', objective: harbor.objective, progress, claimed: false }] }));
      return p.outside().state.quests.walk.map((q) => q.id);
    };
    expect(next(0)).toEqual(['easy']);
    expect(next(1)).toEqual(['harbor-one']);
  });

  it('fit the legs: rounded to 50 m, longer for longer legs', () => {
    const meters = AGE_BANDS.map((age) => targetOf(fitObjective({ kind: 'walk', meters: 1000 }, age)));
    expect(meters).toEqual([500, 800, 1000, 1200]);
    expect(targetOf(fitObjective({ kind: 'walk', meters: 10 }, 'little'))).toBe(50);
    expect(fitObjective({ kind: 'well', count: 2 }, 'little')).toEqual({ kind: 'well', count: 2 });
  });

  it('never ask for something that cannot be done today', () => {
    const p = new Play();
    p.run({ type: 'starter.choose', speciesId: 'cozy' });
    const ok = (o: Objective) => possibleOn(toy, p.state, '2026-10-14')(o);
    expect(ok({ kind: 'purify', count: 1 })).toBe(true);
    // harbor friends do not live in the meadow, legends do not come yet
    expect(ok({ kind: 'purify', count: 1, realm: 'harbor' })).toBe(false);
    expect(ok({ kind: 'purify', count: 1, rarity: 'legendary' })).toBe(false);
    expect(ok({ kind: 'purify', count: 1, element: 'zap' })).toBe(false);
    expect(ok({ kind: 'purify', count: 30 })).toBe(false);
    expect(ok({ kind: 'levelup', count: 1 })).toBe(true);
    expect(ok({ kind: 'levelup', count: 40 })).toBe(false);
    expect(ok({ kind: 'hatch', count: 1 })).toBe(false);
    expect(possibleOn(toy, p.has('seed-small').state, '2026-10-14')({ kind: 'hatch', count: 1 })).toBe(true);
    expect(ok({ kind: 'feed', count: 3 })).toBe(true);
    expect(ok({ kind: 'feed', count: 4 })).toBe(false);
    expect(ok({ kind: 'glowup', count: 1 })).toBe(false);
    expect(ok({ kind: 'match', count: 1 })).toBe(false);
    // the edge of an 800 m globe is too far for the youngest, not for everybody
    expect(ok({ kind: 'purify', count: 1, ring: 2 })).toBe(true);
    const little = new Play({ profile: { ageBand: 'little' } });
    little.set((s) => void (s.safety.radiusM = 2000));
    expect(possibleOn(toy, little.state, '2026-10-14')({ kind: 'purify', count: 1, ring: 2 })).toBe(false);
  });

  it('choose the possible ones, and any when there is no other', () => {
    const impossible = quest('zz-far', 'purify', { kind: 'purify', count: 1, realm: 'harbor' });
    const easy = quest('easy', 'purify', { kind: 'purify', count: 1 });
    const boards = (quests: QuestDef[]) => {
      const content = toyWith({}, { quests });
      return new Set(Array.from({ length: 20 }, (_, i) => walkQuests(content, new Play({ content, id: `p${i}` }).state, '2026-10-14')[0]?.id));
    };
    expect(boards([impossible, easy])).toEqual(new Set(['easy']));
    expect(boards([impossible])).toEqual(new Set(['zz-far']));
    expect(boards([])).toEqual(new Set([undefined]));
  });
});

describe('collecting', () => {
  it('works once, when the quest is done', () => {
    const p = new Play().outside();
    expect(p.refused({ type: 'quest.claim', id: 'clear' })).toBe('notReady');
    expect(p.refused({ type: 'quest.claim', id: 'nothing' })).toBe('notFound');
    p.help('play');
    const { buttons } = p.state.wallet;
    p.run({ type: 'quest.claim', id: 'clear' });
    expect(p.state.wallet.buttons - buttons).toBe(11);
    expect(p.refused({ type: 'quest.claim', id: 'clear' })).toBe('alreadyClaimed');
  });

  it('every third one of one\'s own fills the button card, whenever it comes', () => {
    const p = new Play().has('apple', 9).outside(true);
    const bonus = () => p.events('quest.claimed').filter((e) => e.bonus).map((e) => e.id);
    p.walk(800);
    p.help('play');
    p.run({ type: 'quest.claim', id: 'walk' });
    // the one for two is an extra and gives no stitch
    p.run({ type: 'quest.claim', id: 'two' });
    p.run({ type: 'quest.claim', id: 'clear' });
    expect(p.state.quests.stitches).toBe(2);
    expect(bonus()).toEqual([]);
    p.run({ type: 'outing.end' });
    p.wait(20 * DAY).outside(true);
    expect(p.state.quests.stitches).toBe(2);
    p.run({ type: 'creature.feed', uid: p.state.buddy!, item: 'apple' });
    p.run({ type: 'quest.claim', id: 'feed' });
    expect(bonus()).toEqual(['feed']);
    expect(p.state.quests.stitches).toBe(0);
    const { buttons, thread } = BALANCE.reward.buttonCard;
    expect(p.events('wallet').filter((e) => e.reason === 'buttonCard').map((e) => e.amount)).toEqual([buttons, thread]);
  });

  it('moves every goal that cares, tells about it, and stops at the target', () => {
    const p = new Play().outside();
    const progress = only(p.walk(5000), 'quest.progress').filter((e) => e.id === 'walk');
    expect(progress.at(-1)).toEqual({ type: 'quest.progress', id: 'walk', progress: 800, target: 800 });
    expect(p.events('quest.done').filter((e) => e.id === 'walk')).toHaveLength(1);
  });
});

describe('the family quest', () => {
  it('is the same for every family member, and all of them get their turn', () => {
    const content = toyWith({}, { quests: ['a', 'b', 'c', 'd'].map((id) => quest(id, 'family', { kind: 'well', count: 5 })) });
    expect([0, 1, 2, 3, 4].map((n) => familyQuest(content, n)!.id)).toEqual(['a', 'b', 'c', 'd', 'a']);
    expect(familyBoard(content, 6)).toEqual(familyBoard(content, 2));
    expect(familyBoard(toyWith({}, { quests: [] }), 0)).toEqual([]);
  });

  it('adds up what everybody did', () => {
    const p = new Play().outside();
    p.walk(500);
    p.family(1499);
    expect(p.refused({ type: 'quest.claim', id: 'family-walk' })).toBe('notReady');
    p.family(1500.7);
    expect(p.events('quest.done').map((e) => e.id)).toEqual(['family-walk']);
    expect(p.state.quests.family[0]!.others).toBe(1500);
    const news = { type: 'sys.family', number: 0, week: '2026-W42' } as const;
    expect(p.refused({ ...news, others: Number.NaN })).toBe('invalid');
    expect(p.refused({ ...news, number: 0.5, others: 1 })).toBe('invalid');
    p.family(-9);
    expect(p.state.quests.family[0]!.others).toBe(0);
  });

  it('waits over the weeks until it is done, and then the next one comes on Monday', () => {
    const p = new Play().outside();
    p.walk(700);
    p.run({ type: 'outing.end' });
    p.wait(21 * DAY).tick();
    expect(p.state.quests).toMatchObject({ familyNumber: 0, family: [{ id: 'family-walk', progress: 700 }] });
    p.outside();
    p.walk(1300);
    p.run({ type: 'quest.claim', id: 'family-walk' });
    p.run({ type: 'outing.end' });
    p.wait(DAY).tick();
    expect(p.state.quests.familyNumber).toBe(0);
    p.wait(7 * DAY).tick();
    expect(p.state.quests).toMatchObject({ familyNumber: 1, family: [{ progress: 0, claimed: false }] });
  });

  describe('of several phones', () => {
    /** The server: plays for everybody what familyNews() says. */
    const tell = (family: Play[]): void => {
      familyNews(family.map((p) => p.state)).forEach((news, i) => news && family[i]!.run(news));
    };
    const pair = () => ['mum', 'kid'].map((id) => new Play({ id, guest: false }));
    const walked = (p: Play, meters: number): void => {
      p.outside();
      p.walk(meters);
      p.run({ type: 'outing.end' });
    };

    it('counts everybody, and says nothing twice', () => {
      const family = pair();
      const [mum, kid] = family as [Play, Play];
      walked(mum, 900);
      walked(kid, 600);
      tell(family);
      expect(family.map((p) => p.state.quests.family[0]!.others)).toEqual([600, 900]);
      expect(familyNews(family.map((p) => p.state))).toEqual([null, null]);
      walked(kid, 600);
      tell(family);
      expect(family.map((p) => questDone(p.state.quests.family[0]!))).toEqual([true, true]);
      expect(familyNews([])).toEqual([]);
    });

    it('moves on together, once a week, whoever opens the game first', () => {
      const family = pair();
      const [mum, kid] = family as [Play, Play];
      walked(mum, 2000);
      kid.tick();
      tell(family);
      for (const p of family) p.wait(7 * DAY);
      walked(mum, 2000);
      expect(mum.state.quests).toMatchObject({ familyNumber: 1, familyWeek: '2026-W43' });
      tell(family);
      // the child has slept so far; what was done is handed over, and it does not skip a quest
      expect(kid.events('quest.claimed').map((e) => e.id)).toEqual(['family-walk']);
      kid.tick();
      expect(kid.state.quests).toMatchObject({ familyNumber: 1, familyWeek: '2026-W43', family: [{ progress: 0, others: 2000 }] });
    });

    it('takes a new member along', () => {
      const family = [new Play({ id: 'mum', guest: false }).set((s) => void (s.quests.familyNumber = 4)), new Play({ id: 'new', guest: false })];
      family[0]!.tick();
      tell(family);
      expect(family.map((p) => p.state.quests.familyNumber)).toEqual([4, 4]);
      expect(family[1]!.events('quest.claimed')).toEqual([]);
      // the calendar of the new phone does not move the quest a second time
      expect(execute(family[1]!.state, { type: 'tick', activeMs: 0 }, family[1]!.ctx)).toMatchObject({ ok: true, state: { quests: { familyNumber: 4 } } });
    });
  });

  const claimFamilyQuest = (p: Play) => {
    p.tick();
    p.family(2000);
    return p.run({ type: 'quest.claim', id: 'family-walk' });
  };
  const free = (p: Play, ...ids: string[]) =>
    p.set((s) => {
      for (const id of ids) s.realms[id] = { unlocked: true, stage: toy.realmById.get(id)!.stages.length, stages: {}, cleared: true, introSeen: true };
    });

  it('shows the way to a legend once the guardian is free', () => {
    const p = new Play();
    expect(only(claimFamilyQuest(p), 'trail.found')).toEqual([]);
    p.wait(7 * DAY);
    free(p, 'meadow');
    expect(only(claimFamilyQuest(p), 'trail.found')).toEqual([{ type: 'trail.found', speciesId: 'meadow-legend', trailMeters: BALANCE.spawn.legendTrailM }]);
    p.outside();
    p.set((s) => void (s.nextWalkBy = 1e9));
    p.walk(BALANCE.spawn.legendTrailM - 1);
    expect(p.state.personal).toEqual([]);
    p.walk(1);
    const [legend] = p.state.personal;
    expect(legend).toMatchObject({ speciesId: 'meadow-legend', kind: 'trail', mistShare: 1 });
    // a gift costs no Light
    p.set((s) => void (s.light.current = 0));
    p.run({ type: 'purify.start', from: { kind: 'personal', id: legend!.id }, mode: 'steps' });
    p.soothe();
    expect(p.state.album['meadow-legend']!.purified).toBe(1);
  });

  it('first to the one that is missing in the album, and never to one that is already on its way', () => {
    const next = (prepare: (p: Play) => void) => {
      const p = new Play();
      free(p, 'meadow', 'harbor');
      prepare(p);
      return only(claimFamilyQuest(p), 'trail.found').map((e) => e.speciesId);
    };
    const page = (id: string) => (p: Play) => p.set((s) => void (s.album[id] = { seen: 1, purified: 1, prismatic: 0 }));
    expect(next(() => {})).toEqual(['meadow-legend']);
    expect(next((p) => p.set((s) => void (s.realm = 'harbor')))).toEqual(['harbor-legend']);
    expect(next(page('meadow-legend'))).toEqual(['harbor-legend']);
    expect(next((p) => (page('meadow-legend')(p), page('harbor-legend')(p)))).toEqual(['meadow-legend']);
    expect(next((p) => void p.visitor('meadow-legend', { expiresAt: p.now + 99 * DAY }))).toEqual(['harbor-legend']);
  });

  it('comes with the trail when nobody collected it', () => {
    const p = new Play();
    free(p, 'meadow');
    p.tick();
    p.family(2000);
    expect(only(p.wait(7 * DAY).tick(), 'trail.found')).toHaveLength(1);
  });
});

describe('goals', () => {
  const state = (objective: Objective): QuestState => ({ id: 'x', objective, progress: 0, claimed: false });

  it('every kind of goal moves by playing', () => {
    const kinds: Array<[Objective, (p: Play) => unknown]> = [
      [{ kind: 'walk', meters: 50 }, (p) => p.walk(60)],
      [{ kind: 'purify', count: 1, element: 'play', mood: toy.speciesById.get('play')!.mood, rarity: 'common', realm: 'meadow' }, (p) => p.help('play')],
      [{ kind: 'purify', count: 1, ring: 2, speciesId: 'comet' }, (p) => p.help('comet', { ring: 2 })],
      [{ kind: 'purify', count: 1, eventId: 'winter' }, (p) => p.help('snowflake')],
      [{ kind: 'discover', count: 1, realm: 'harbor' }, (p) => p.help('harbor-tune')],
      [{ kind: 'discover', count: 1 }, (p) => p.help('play')],
      [{ kind: 'softspot', count: 1 }, (p) => p.help('play')],
      [{ kind: 'ribbon', count: 1, seal: toy.speciesById.get('play')!.seal }, (p) => p.help('play')],
      [{ kind: 'feeling', count: 1, mood: toy.speciesById.get('play')!.mood }, (p) => p.help('play')],
      [{ kind: 'well', count: 1 }, (p) => (p.walk(BALANCE.well.firstWalkWellM), p.run({ type: 'well.open', at: { kind: 'walkby' } }))],
      [{ kind: 'feed', count: 1 }, (p) => p.has('apple').run({ type: 'creature.feed', uid: p.state.buddy!, item: 'apple' })],
      [{ kind: 'hearts', count: 1 }, (p) => (p.set((s) => void (s.creatures[s.buddy!]!.love = BALANCE.creature.hearts[1] - 1)), p.walk(100))],
      [{ kind: 'levelup', count: 1 }, (p) => p.run({ type: 'creature.level', uid: p.state.buddy! })],
      [{ kind: 'glowup', count: 1 }, (p) => { const uid = p.friend('sprout', { love: BALANCE.creature.hearts[0] }); p.set((s) => void (s.wallet.thread = 99)); p.run({ type: 'creature.glowup', uid }); }],
      [{ kind: 'hatch', count: 1 }, (p) => { p.has('seed-small').run({ type: 'pot.plant', pot: 1, item: 'seed-small' }); p.walk(800); p.run({ type: 'pot.open', pot: 1 }); }],
      [{ kind: 'match', count: 1 }, (p) => p.set((s) => void (s.realms['meadow']!.stage = 2)) && p.run({ type: 'sys.match', stage: 'm-match' }) && p.log.push({ type: 'match.result', stage: 'm-match', won: true })],
      [{ kind: 'together', count: 1 }, (p) => p.help('play') && p.run({ type: 'talk', speciesId: 'play' })],
    ];
    for (const [objective, play] of kinds) {
      const p = new Play().outside();
      p.set((s) => {
        s.quests.walk = [state(objective)];
        s.wallet = { buttons: 100, thread: 100 };
        s.realms['meadow'] = { unlocked: true, stage: 2, cleared: false, introSeen: true, stages: { 'm-match': { goals: [100, 0], bonus: [], cleared: false, stars: 0, bonusClaimed: false } } };
      });
      play(p);
      expect(questDone(p.state.quests.walk[0]!), JSON.stringify(objective)).toBe(true);
    }
  });

  it('do not move by something else', () => {
    for (const objective of [
      { kind: 'purify', count: 1, element: 'zap' },
      { kind: 'purify', count: 1, ring: 1 },
      { kind: 'purify', count: 1, rarity: 'rare' },
      { kind: 'purify', count: 1, eventId: 'winter' },
      { kind: 'discover', count: 1, realm: 'harbor' },
      { kind: 'glowup', count: 1 },
      { kind: 'match', count: 1 },
    ] as Objective[]) {
      const p = new Play().outside();
      p.set((s) => void (s.quests.walk = [state(objective)]));
      p.help('play');
      p.walk(200);
      expect(p.state.quests.walk[0]!.progress, JSON.stringify(objective)).toBe(0);
    }
  });
});

it('the toy world has a quest of every tier, like the real one', () => {
  expect(new Set(toyRaw.quests.map((q) => q.tier)).size).toBe(5);
});
