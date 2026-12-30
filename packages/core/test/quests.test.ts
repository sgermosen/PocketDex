import { describe, expect, it } from 'vitest';
import type { Objective, QuestDef } from '../src/index.ts';
import {
  AGE_BANDS,
  BALANCE,
  DAY,
  execute,
  familyBoard,
  familyNews,
  familyQuest,
  familyQuestInfo,
  fitObjective,
  HOUR,
  questDone,
  Rng,
  targetOf,
  walkQuests,
} from '../src/index.ts';
import { possibleOn } from '../src/quest-fit.ts';
import { only, Play, WEDNESDAY } from './support/play.ts';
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
  const walks = toyWith(
    {},
    { quests: ['a', 'b', 'c', 'd', 'e'].map((id) => quest(id, 'walk', { kind: 'walk', meters: 500 })) },
  );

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
      return p
        .events('wallet')
        .reduce((sum, e) => sum + (e.reason.startsWith('quest:') || e.reason === 'buttonCard' ? e.amount : 0), 0);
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
      const p = new Play({ content }).set(
        (s) =>
          void (s.quests = {
            ...s.quests,
            page: 1,
            walk: [{ id: 'harbor-one', objective: harbor.objective, progress, claimed: false }],
          }),
      );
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
      return new Set(
        Array.from(
          { length: 20 },
          (_, i) => walkQuests(content, new Play({ content, id: `p${i}` }).state, '2026-10-14')[0]?.id,
        ),
      );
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

  it("every third one of one's own fills the button card, whenever it comes", () => {
    const p = new Play().has('apple', 9).outside(true);
    const bonus = () =>
      p
        .events('quest.claimed')
        .filter((e) => e.bonus)
        .map((e) => e.id);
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
    expect(
      p
        .events('wallet')
        .filter((e) => e.reason === 'buttonCard')
        .map((e) => e.amount),
    ).toEqual([buttons, thread]);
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
    const content = toyWith(
      {},
      { quests: ['a', 'b', 'c', 'd'].map((id) => quest(id, 'family', { kind: 'well', count: 5 })) },
    );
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
      expect(kid.state.quests).toMatchObject({
        familyNumber: 1,
        familyWeek: '2026-W43',
        family: [{ progress: 0, others: 2000 }],
      });
    });

    it('takes a new member along', () => {
      const family = [
        new Play({ id: 'mum', guest: false }).set((s) => void (s.quests.familyNumber = 4)),
        new Play({ id: 'new', guest: false }),
      ];
      family[0]!.tick();
      tell(family);
      expect(family.map((p) => p.state.quests.familyNumber)).toEqual([4, 4]);
      expect(family[1]!.events('quest.claimed')).toEqual([]);
      // the calendar of the new phone does not move the quest a second time
      expect(execute(family[1]!.state, { type: 'tick', activeMs: 0 }, family[1]!.ctx)).toMatchObject({
        ok: true,
        state: { quests: { familyNumber: 4 } },
      });
    });

    it('takes somebody along who has begun alone, without a reward for a quest that nobody did', () => {
      const mum = new Play({ id: 'mum', guest: false }).set((s) => void (s.quests.familyNumber = 4));
      const kid = new Play({ id: 'kid', guest: false });
      // the new phone was quicker than the server
      for (const p of [mum, kid]) p.tick();
      expect(kid.state.quests).toMatchObject({ familyNumber: 0, familyWeek: mum.state.quests.familyWeek });
      const { buttons } = kid.state.wallet;
      tell([mum, kid]);
      expect(kid.state.quests).toMatchObject({ familyNumber: 4, family: [{ progress: 0, others: 0 }] });
      expect(kid.events('quest.claimed')).toEqual([]);
      expect(kid.state.wallet.buttons).toBe(buttons);
    });

    const others = (family: Play[]) => family.map((p) => p.state.quests.family[0]?.others);
    const full = (family: Play[]) => family.map((p) => questDone(p.state.quests.family[0]!));
    const collected = (p: Play) => p.events('quest.claimed').map((e) => e.id);
    /** Has done exactly this much, without the way there. */
    const did = (p: Play, progress: number) => p.set((s) => void (s.quests.family[0]!.progress = progress));

    it('tells of small steps together, and of the last one at once', () => {
      const family = pair();
      const [mum, kid] = family as [Play, Play];
      walked(mum, 900);
      walked(kid, 900);
      tell(family);
      // a twentieth of 2000 m
      walked(mum, 99);
      tell(family);
      expect(others(family)).toEqual([900, 900]);
      walked(mum, 1);
      tell(family);
      expect(others(family)).toEqual([900, 1000]);
      walked(mum, 60);
      tell(family);
      expect(others(family)).toEqual([900, 1000]);
      walked(kid, 40);
      expect(full(family)).toEqual([false, false]);
      tell(family);
      expect(others(family)).toEqual([940, 1060]);
      expect(full(family)).toEqual([true, true]);
      expect(family.map((p) => p.events('quest.done').filter((e) => e.id === 'family-walk').length)).toEqual([1, 1]);
    });

    it('says at most twenty things about one jar, however small the steps are', () => {
      const family = pair();
      const [mum, kid] = family as [Play, Play];
      kid.tick();
      mum.outside();
      let heard = 0;
      for (let step = 0; step < 400; step++) {
        mum.walk(5);
        const [forMum, forKid] = familyNews(family.map((p) => p.state));
        expect(forMum).toBeNull();
        if (!forKid) continue;
        heard++;
        kid.run(forKid);
      }
      expect(heard).toBe(20);
      expect(full(family)).toEqual([true, true]);
    });

    it('counts one by one when the goal is small', () => {
      const content = toyWith({}, { quests: [quest('pages', 'family', { kind: 'discover', count: 6 })] });
      const family = ['mum', 'kid'].map((id) => new Play({ id, guest: false, content }));
      for (const p of family) p.tick();
      const heard = [1, 2, 3, 4, 5, 6].map((progress) => {
        did(family[0]!, progress);
        tell(family);
        return others(family)[1];
      });
      expect(heard).toEqual([1, 2, 3, 4, 5, 6]);
    });

    it('is full for everybody or for nobody, also between two metres', () => {
      const family = ['mum', 'dad', 'kid'].map((id) => new Play({ id, guest: false }));
      for (const p of family) p.tick();
      [600.7, 699.6, 699.7].forEach((progress, i) => did(family[i]!, progress));
      tell(family);
      expect(full(family)).toEqual([true, true, true]);
      expect(familyNews(family.map((p) => p.state))).toEqual([null, null, null]);
      // the phone of the child knew it first: it had walked the last metres and tells both others now
      const again = ['mum', 'dad', 'kid'].map((id) => new Play({ id, guest: false }));
      for (const p of again) p.tick();
      did(again[2]!, 1200.5).family(800);
      did(again[0]!, 799.9);
      tell(again);
      expect(full(again)).toEqual([true, true, true]);
      // an open jar is told in whole metres, and never in more than were walked
      const open = pair();
      for (const p of open) p.tick();
      did(open[0]!, 600.7);
      did(open[1]!, 99.6);
      expect(familyNews(open.map((p) => p.state))).toMatchObject([null, { others: 600 }]);
      did(open[1]!, 100.9);
      expect(familyNews(open.map((p) => p.state))).toMatchObject([{ others: 100 }, { others: 600 }]);
    });

    it('stays full when somebody leaves; an open jar loses at once what was theirs', () => {
      const family = ['mum', 'dad', 'kid'].map((id) => new Play({ id, guest: false }));
      const [mum, dad, kid] = family as [Play, Play, Play];
      walked(mum, 60);
      walked(dad, 900);
      walked(kid, 700);
      tell(family);
      // even a small share: nobody should count on a jar that is fuller than it is
      expect(familyNews([dad.state, kid.state])).toMatchObject([{ others: 700 }, { others: 900 }]);
      walked(kid, 400);
      tell(family);
      expect(full(family)).toEqual([true, true, true]);
      dad.run({ type: 'quest.claim', id: 'family-walk' });
      expect(familyNews([mum.state, kid.state])).toEqual([null, null]);
      expect(familyNews([mum.state])).toEqual([null]);
      // who comes now finds it full as well, and a new week changes nothing about it
      const late = new Play({ id: 'late', guest: false, now: mum.now + 7 * DAY });
      late.tick();
      const rest = [mum, late];
      tell(rest);
      expect(others(rest)[0]).toBe(2000);
      expect(rest.map((p) => p.state.quests.familyWeek)).toEqual(['2026-W43', '2026-W43']);
      expect(full(rest)).toEqual([true, true]);
    });

    it('does not follow somebody who has never played', () => {
      const [mum, stranger] = pair() as [Play, Play];
      walked(mum, 300);
      expect(familyNews([stranger.state, mum.state])).toEqual([
        { type: 'sys.family', number: 0, week: '2026-W42', others: 300 },
        null,
      ]);
      expect(familyNews([stranger.state, stranger.state])).toEqual([null, null]);
      // nor somebody who has a higher number from somewhere, and nothing to do for it
      const lost = new Play({ id: 'lost', guest: false, content: toyWith({}, { quests: [] }) });
      lost.set((s) => void (s.quests.familyNumber = 7)).tick();
      expect(familyNews([lost.state, mum.state])).toMatchObject([{ number: 0, others: 300 }, null]);
      // two who began alone in different weeks: the later one counts, so nobody gets the next quest too early
      const late = new Play({ id: 'late', guest: false, now: mum.now + 7 * DAY });
      late.tick();
      expect(familyNews([mum.state, late.state])).toMatchObject([
        { number: 0, week: '2026-W43', others: 0 },
        { number: 0, week: '2026-W43', others: 300 },
      ]);
    });

    it('hands a full jar over although the news came too late', () => {
      const family = pair();
      const [mum, kid] = family as [Play, Play];
      walked(mum, 900);
      walked(kid, 900);
      tell(family);
      // no network on Sunday: the child walks the last piece, its phone goes on on Monday, and then sends both at once
      walked(kid, 200);
      kid.wait(7 * DAY).tick();
      expect(kid.state.quests).toMatchObject({ familyNumber: 1, familyWeek: '2026-W43' });
      expect(full(family)[0]).toBe(false);
      const before = mum.state.wallet.buttons;
      tell(family);
      expect(collected(mum)).toEqual(['family-walk']);
      expect(mum.state.wallet.buttons).toBeGreaterThan(before);
      expect(mum.state.quests).toMatchObject({
        familyNumber: 1,
        familyWeek: '2026-W43',
        family: [{ progress: 0, others: 0, claimed: false }],
      });
      tell(family);
      mum.wait(7 * DAY).tick();
      expect(collected(mum)).toHaveLength(1);
    });

    it('hands nothing over to somebody who has to go back, or stays where the family is', () => {
      const later = { type: 'sys.family', week: '2026-W43' } as const;
      const back = new Play({ id: 'back', guest: false }).set((s) => void (s.quests.familyNumber = 3));
      const here = new Play({ id: 'here', guest: false });
      for (const p of [back, here]) p.tick();
      back.run({ ...later, number: 1, others: 0 });
      expect(back.state.quests).toMatchObject({ familyNumber: 1, family: [{ progress: 0, others: 0 }] });
      expect(collected(back)).toEqual([]);
      did(here, 500).run({ ...later, number: 0, others: 1499 });
      expect(here.events('quest.done')).toEqual([]);
      here.run({ ...later, number: 0, others: 1500 });
      expect(here.events('quest.done').map((e) => e.id)).toEqual(['family-walk']);
      expect(collected(here)).toEqual([]);
    });

    it('never fills a jar of Brumigos with metres, whatever a release does to the list', () => {
      const way = quest('way', 'family', { kind: 'walk', meters: 2000 });
      const before = toyWith({}, { quests: [way] });
      const after = toyWith({}, { quests: [way, quest('ten', 'family', { kind: 'purify', count: 10 })] });
      const mum = new Play({ id: 'mum', guest: false, content: before }).set((s) => void (s.quests.familyNumber = 1));
      walked(mum, 1500);
      const kid = new Play({ id: 'kid', guest: false, content: after });
      const news = () => familyNews([mum.state, kid.state], after);
      kid.run(news()[1]!);
      expect(kid.state.quests).toMatchObject({ familyNumber: 1, family: [{ id: 'ten', others: 0 }] });
      expect(news()).toEqual([null, null]);
      walked(mum, 100);
      expect(news()).toEqual([null, null]);
      // the family goes on, and both are together again
      walked(mum, 400);
      mum.content = after;
      mum.wait(7 * DAY).tick();
      kid.run(news()[1]!);
      expect([mum, kid].map((p) => p.state.quests.family[0]!.id)).toEqual(['way', 'way']);
      // a release without any family quest leaves everybody in peace
      const none = toyWith({}, { quests: [] });
      const other = new Play({ id: 'other', guest: false, content: none });
      expect(familyNews([mum.state, other.state], none)).toEqual([null, null]);
    });

    it('goes on once a week, also when it is still last week for one of them', () => {
      const monday = Date.parse('2026-10-19T10:00:00Z');
      const [here, there] = pair() as [Play, Play];
      const family = [here, there];
      walked(here, 2000);
      here.now = there.now = monday;
      here.tick();
      tell(family);
      did(here, 2000);
      tell(family);
      expect(family.map((p) => p.state.quests)).toMatchObject([
        { familyNumber: 1, familyWeek: '2026-W43' },
        { familyNumber: 1, familyWeek: '2026-W43' },
      ]);
      expect(full(family)).toEqual([true, true]);
      // it is Sunday evening on the other side of the Earth, and somebody plays there for the first time in this week
      there.tz = -12 * 60;
      there.tick();
      expect(there.state.quests).toMatchObject({ weekKey: '2026-W42', familyNumber: 1, familyWeek: '2026-W43' });
      // the Monday there comes later, and brings nothing new either
      there.wait(12 * HOUR).tick();
      tell(family);
      expect(family.map((p) => p.state.quests.familyNumber)).toEqual([1, 1]);
      for (const p of family) p.wait(7 * DAY).tick();
      tell(family);
      expect(family.map((p) => p.state.quests.familyNumber)).toEqual([2, 2]);
      // one for each jar: the second phone came when the first one was over
      expect(family.map((p) => collected(p).length)).toEqual([2, 1]);
    });

    it('goes on for a guest whose clock was a year ahead and is right again', () => {
      const p = new Play({ now: '2027-10-14T14:00:00Z' });
      p.tick();
      did(p, 2000);
      p.now = WEDNESDAY;
      p.tick();
      expect(p.state.quests).toMatchObject({ familyNumber: 1, familyWeek: '2026-W42', family: [{ progress: 0 }] });
      expect(collected(p)).toEqual(['family-walk']);
    });

    it('is quiet after one round, and nobody hears of more than was done', () => {
      const rng = new Rng(82);
      for (let round = 0; round < 60; round++) {
        const family = Array.from({ length: 1 + Math.floor(rng.range(0, 5)) }, (_, i) => {
          const p = new Play({ id: `m${i}`, guest: false, now: WEDNESDAY + Math.floor(rng.range(0, 3)) * 7 * DAY });
          if (rng.chance(0.2)) return p;
          p.set((s) => void (s.quests.familyNumber = Math.floor(rng.range(0, 2)))).tick();
          return did(p, rng.range(0, rng.chance(0.2) ? 2000 : 900));
        });
        if (!family.some((p) => p.state.quests.family.length)) continue;
        tell(family);
        expect(familyNews(family.map((p) => p.state))).toEqual(family.map(() => null));
        const jars = family.map(({ state: { quests } }) => ({ ...quests, ...quests.family[0]! }));
        expect(new Set(jars.map((q) => `${q.familyNumber} ${q.familyWeek}`)).size).toBe(1);
        const done = jars.reduce((all, q) => all + q.progress, 0);
        expect(new Set(full(family))).toEqual(new Set([done >= 2000]));
        if (done < 2000) for (const q of jars) expect(q.others ?? 0).toBeLessThanOrEqual(done - q.progress);
      }
    });
  });

  describe('for a screen that shows everybody', () => {
    const member = (progress: number) => {
      const p = new Play({ guest: false });
      p.tick();
      return p.set((s) => void (s.quests.family[0]!.progress = progress));
    };
    const info = (family: Play[], content = toy) =>
      familyQuestInfo(
        family.map((p) => p.state),
        content,
      );

    it('says how full the jar is and names nobody, neither who did how much nor who has opened it', () => {
      const { title, text, rewards } = toy.questById.get('family-walk')!;
      const answer = { weekKey: '2026-W42', title, text, rewards, objective: { kind: 'walk', meters: 2000 } };
      const family = [member(12.9), member(800.4), new Play({ guest: false })];
      expect(info(family)).toEqual({ ...answer, progress: 813 });
      family[0]!.family(2000);
      family[0]!.run({ type: 'quest.claim', id: 'family-walk' });
      expect(info(family)).toEqual({ ...answer, progress: 2000 });
    });

    it('never shows more than a full jar, and a full one when somebody sees it full', () => {
      const [mum, kid] = [member(1900), member(1500)];
      expect(info([mum, kid])!.progress).toBe(2000);
      mum.family(1500);
      mum.run({ type: 'quest.claim', id: 'family-walk' });
      // the child has left and took its share along
      expect(info([mum])!.progress).toBe(2000);
      // almost is not full
      expect(info([member(999.9), member(1000)])!.progress).toBe(1999);
    });

    it('says the same as a phone that has not heard yet that somebody has left', () => {
      const dad = member(300);
      dad.family(700);
      expect(info([dad])!.progress).toBe(1000);
    });

    it('says nothing when there is nothing to do together', () => {
      expect(info([])).toBeNull();
      expect(info([new Play({ guest: false })])).toBeNull();
      expect(info([member(5)], toyWith({}, { quests: [] }))).toBeNull();
    });

    it('leaves out who still has the quest before', () => {
      const [mum, kid] = [member(300), member(700)];
      mum.set((s) => void (s.quests.familyNumber = 1));
      expect(info([kid, mum])!.progress).toBe(300);
    });
  });

  const claimFamilyQuest = (p: Play) => {
    p.tick();
    p.family(2000);
    return p.run({ type: 'quest.claim', id: 'family-walk' });
  };
  const free = (p: Play, ...ids: string[]) =>
    p.set((s) => {
      for (const id of ids)
        s.realms[id] = {
          unlocked: true,
          stage: toy.realmById.get(id)!.stages.length,
          stages: {},
          cleared: true,
          introSeen: true,
        };
    });

  it('shows the way to a legend once the guardian is free', () => {
    const p = new Play();
    expect(only(claimFamilyQuest(p), 'trail.found')).toEqual([]);
    p.wait(7 * DAY);
    free(p, 'meadow');
    expect(only(claimFamilyQuest(p), 'trail.found')).toEqual([
      { type: 'trail.found', speciesId: 'meadow-legend', trailMeters: BALANCE.spawn.legendTrailM },
    ]);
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
    const both = (p: Play) => ['meadow-legend', 'harbor-legend'].forEach((id) => page(id)(p));
    expect(next(both)).toEqual(['meadow-legend']);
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

it('the toy world has a quest of every tier, like the real one', () => {
  expect(new Set(toyRaw.quests.map((q) => q.tier)).size).toBe(5);
});
