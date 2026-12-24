import { describe, expect, it } from 'vitest';
import type { Objective, QuestDef, QuestState } from '../src/index.ts';
import { AGE_BANDS, BALANCE, DAY, dailyQuests, fitObjective, questDone, targetOf, weekOf, weeklyBoard, weeklyQuest } from '../src/index.ts';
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

describe('three small things a day', () => {
  it('are the same all day and different for everybody', () => {
    const content = toyWith({}, { quests: ['a', 'b', 'c', 'd', 'e'].map((id) => quest(id, 'walk', { kind: 'walk', meters: 500 })) });
    const board = (id: string, day: string) => dailyQuests(content, new Play({ id, content }).state, day).map((q) => q.id);
    expect(board('a', '2026-10-14')).toEqual(board('a', '2026-10-14'));
    const many = Array.from({ length: 30 }, (_, i) => board(`p${i}`, '2026-10-14')[0]);
    expect(new Set(many).size).toBe(5);
    const month = Array.from({ length: 30 }, (_, i) => board('a', `2026-11-${String(i + 1).padStart(2, '0')}`)[0]);
    expect(new Set(month).size).toBe(5);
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
      return new Set(Array.from({ length: 20 }, (_, i) => dailyQuests(content, new Play({ content, id: `p${i}` }).state, '2026-10-14')[0]?.id));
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

  it('the bonus asks for the three that can be done alone', () => {
    const p = new Play().has('apple').outside();
    p.walk(800);
    p.help('play');
    p.run({ type: 'creature.feed', uid: p.state.buddy!, item: 'apple' });
    for (const id of ['walk', 'clear']) p.run({ type: 'quest.claim', id });
    expect(p.refused({ type: 'quest.dailyBonus' })).toBe('notReady');
    p.run({ type: 'quest.claim', id: 'feed' });
    p.run({ type: 'quest.dailyBonus' });
    expect(p.refused({ type: 'quest.dailyBonus' })).toBe('alreadyClaimed');
    expect(only(p.toNextDay().tick(), 'wallet').filter((e) => e.reason === 'dailyBonus')).toEqual([]);
  });

  it('moves every goal that cares, tells about it, and stops at the target', () => {
    const p = new Play().outside();
    const progress = only(p.walk(5000), 'quest.progress').filter((e) => e.id === 'walk');
    expect(progress.at(-1)).toEqual({ type: 'quest.progress', id: 'walk', progress: 800, target: 800 });
    expect(p.events('quest.done').filter((e) => e.id === 'walk')).toHaveLength(1);
  });
});

describe('the family quest', () => {
  const days = Array.from({ length: 80 }, (_, i) => weekOf(new Date(Date.UTC(2026, 0, 5) + i * 7 * DAY).toISOString().slice(0, 10)));

  it('is the same for every family member, and all of them get their turn', () => {
    const content = toyWith({}, { quests: ['a', 'b', 'c', 'd'].map((id) => quest(id, 'family', { kind: 'well', count: 5 })) });
    const picked = days.map((week) => weeklyQuest(content, week)!.id);
    expect(new Set(picked).size).toBe(4);
    expect(weeklyBoard(content, days[0]!)).toEqual(weeklyBoard(content, days[0]!));
    expect(weeklyBoard(toyWith({}, { quests: [] }), days[0]!)).toEqual([]);
  });

  it('adds up what everybody did', () => {
    const p = new Play().outside();
    p.walk(500);
    const { weekKey } = p.state.quests;
    p.run({ type: 'sys.family', weekKey, others: 1499 });
    expect(p.refused({ type: 'quest.claim', id: 'family-walk' })).toBe('notReady');
    p.run({ type: 'sys.family', weekKey, others: 1500.7 });
    expect(p.events('quest.done').map((e) => e.id)).toEqual(['family-walk']);
    p.run({ type: 'sys.family', weekKey: '2020-W01', others: 0 });
    expect(p.state.quests.weekly[0]!.others).toBe(1500);
    expect(p.refused({ type: 'sys.family', weekKey, others: Number.NaN })).toBe('invalid');
    p.run({ type: 'sys.family', weekKey, others: -9 });
    expect(p.state.quests.weekly[0]!.others).toBe(0);
  });

  const claimFamilyQuest = (p: Play) => {
    p.tick();
    p.run({ type: 'sys.family', weekKey: p.state.quests.weekKey, others: 2000 });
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
    p.run({ type: 'sys.family', weekKey: p.state.quests.weekKey, others: 2000 });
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
      [{ kind: 'hearts', count: 1 }, (p) => (p.set((s) => void (s.creatures[s.buddy!]!.love = 159)), p.walk(100))],
      [{ kind: 'levelup', count: 1 }, (p) => p.run({ type: 'creature.level', uid: p.state.buddy! })],
      [{ kind: 'glowup', count: 1 }, (p) => { const uid = p.friend('sprout', { love: 60 }); p.set((s) => void (s.wallet.thread = 99)); p.run({ type: 'creature.glowup', uid }); }],
      [{ kind: 'hatch', count: 1 }, (p) => { p.has('seed-small').run({ type: 'pot.plant', pot: 1, item: 'seed-small' }); p.walk(800); p.run({ type: 'pot.open', pot: 1 }); }],
      [{ kind: 'match', count: 1 }, (p) => p.set((s) => void (s.realms['meadow']!.stage = 2)) && p.run({ type: 'sys.match', stage: 'm-match' }) && p.log.push({ type: 'match.result', stage: 'm-match', won: true })],
      [{ kind: 'together', count: 1 }, (p) => p.help('play') && p.run({ type: 'talk', speciesId: 'play' })],
    ];
    for (const [objective, play] of kinds) {
      const p = new Play().outside();
      p.set((s) => {
        s.quests.daily = [state(objective)];
        s.wallet = { buttons: 100, thread: 100 };
        s.realms['meadow'] = { unlocked: true, stage: 2, cleared: false, introSeen: true, stages: { 'm-match': { goals: [100, 0], bonus: [], cleared: false, stars: 0, bonusClaimed: false } } };
      });
      play(p);
      expect(questDone(p.state.quests.daily[0]!), JSON.stringify(objective)).toBe(true);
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
      p.set((s) => void (s.quests.daily = [state(objective)]));
      p.help('play');
      p.walk(200);
      expect(p.state.quests.daily[0]!.progress, JSON.stringify(objective)).toBe(0);
    }
  });
});

it('the toy world has a quest of every tier, like the real one', () => {
  expect(new Set(toyRaw.quests.map((q) => q.tier)).size).toBe(5);
});
