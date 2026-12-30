import { describe, expect, it } from 'vitest';
import type { Creature } from '../src/index.ts';
import {
  BALANCE,
  canTrade,
  glowUpCheck,
  heartProgress,
  heartsOf,
  levelCost,
  levelLimit,
  maxLove,
  offeredCreature,
  statsOf,
  stillAsShown,
  tradesWith,
} from '../src/index.ts';
import { only, Play } from './support/play.ts';
import { toy, toyWith } from './support/toy-content.ts';

const C = BALANCE.creature;
const started = () => {
  const p = new Play();
  p.run({ type: 'starter.choose', speciesId: 'cozy' });
  return p;
};

describe('the first friend', () => {
  it('is one of those on offer, once, and stays in the family', () => {
    const p = new Play();
    expect(p.refused({ type: 'starter.choose', speciesId: 'comet' })).toBe('invalid');
    p.run({ type: 'starter.choose', speciesId: 'cozy' });
    const [friend] = Object.values(p.state.creatures);
    expect(friend).toMatchObject({
      speciesId: 'cozy',
      bound: true,
      origin: 'starter',
      level: C.starter.level,
      love: C.starter.love,
    });
    expect(p.state.buddy).toBe(friend!.uid);
    expect(p.state.team).toEqual([friend!.uid]);
    expect(p.refused({ type: 'starter.choose', speciesId: 'sprout' })).toBe('alreadyClaimed');
    expect(canTrade(p.state, friend!)).toBe(false);
  });
});

describe('friendship', () => {
  it('has five hearts and never goes down', () => {
    expect(C.hearts.map(heartsOf)).toEqual([1, 2, 3, 4, 5]);
    expect(C.hearts.map((love) => heartsOf(love - 1))).toEqual([0, 1, 2, 3, 4]);
    expect([0, 1e6].map(heartsOf)).toEqual([0, 5]);
    expect(heartProgress(0)).toBe(0);
    expect(heartProgress((C.hearts[0] + C.hearts[1]) / 2)).toBeCloseTo(0.5);
    expect(heartProgress(maxLove())).toBe(1);
  });

  it('grows with three treats a day, more with the favourite one', () => {
    const p = started().has('apple', 5).has('berry');
    const uid = p.state.buddy!;
    const love = () => p.state.creatures[uid]!.love;
    const feed = (item: string) => ({ type: 'creature.feed', uid, item }) as const;
    p.run(feed('apple'));
    expect(love()).toBe(C.starter.love + C.loveFavourite);
    p.run(feed('berry'));
    expect(love()).toBe(C.starter.love + C.loveFavourite + C.loveFeed);
    p.run(feed('apple'));
    expect(p.refused(feed('apple'))).toBe('dailyCap');
    expect(p.state.bag['apple']).toBe(3);
    p.toNextDay().run(feed('apple'));
    expect(p.refused(feed('berry'))).toBe('notEnoughItems');
    expect(p.refused(feed('chime'))).toBe('invalid');
    expect(p.refused({ ...feed('apple'), uid: 'nobody' })).toBe('notFound');
  });

  it('says nothing when all hearts are full', () => {
    const p = started().has('apple');
    p.set((s) => void (s.creatures[s.buddy!]!.love = maxLove()));
    expect(only(p.run({ type: 'creature.feed', uid: p.state.buddy!, item: 'apple' }), 'love')).toEqual([]);
  });

  it('announces every new heart once', () => {
    const p = started().has('apple', 3);
    p.set((s) => void (s.creatures[s.buddy!]!.love = C.hearts[1] - 1));
    const [event] = only(p.run({ type: 'creature.feed', uid: p.state.buddy!, item: 'apple' }), 'love');
    expect(event).toMatchObject({ hearts: 2, heartUp: true, amount: C.loveFavourite });
    expect(only(p.run({ type: 'creature.feed', uid: p.state.buddy!, item: 'apple' }), 'love')[0]!.heartUp).toBe(false);
  });
});

describe('levels', () => {
  it('cost thread and buttons and stay close to the keeper', () => {
    const p = started();
    const uid = p.state.buddy!;
    const up = { type: 'creature.level', uid } as const;
    p.set((s) => void (s.wallet = { buttons: 0, thread: 1000 }));
    expect(p.refused(up)).toBe('notEnoughMoney');
    p.set((s) => void (s.wallet = { buttons: 1000, thread: 1000 }));
    p.run(up);
    const cost = levelCost(C.starter.level);
    expect(p.state.wallet).toEqual({ buttons: 1000 - cost.buttons, thread: 1000 - cost.thread });
    while (p.refused(up) === 'accepted') p.run(up);
    expect(p.refused(up)).toBe('locked');
    expect(p.state.creatures[uid]!.level).toBe(levelLimit(1));
    p.set((s) => {
      s.level = 40;
      s.creatures[uid]!.level = C.maxLevel;
    });
    expect(p.refused(up)).toBe('lifetimeCap');
  });

  it('make every number bigger, hearts a little too', () => {
    const cozy = toy.speciesById.get('cozy')!;
    const [low, high, loved] = [statsOf(cozy, 1), statsOf(cozy, 10), statsOf(cozy, 10, 5)];
    for (const key of ['heart', 'glow', 'zip'] as const) {
      expect(high[key]).toBeGreaterThan(low[key]);
      expect(loved[key]).toBeCloseTo(high[key] * (1 + 5 * BALANCE.match.heartsBonus));
    }
    expect(levelLimit(1)).toBeLessThan(levelLimit(2));
    expect(levelLimit(1000)).toBe(C.maxLevel);
  });
});

describe('Glow-Up', () => {
  const ready = (speciesId: string, love: number) => {
    const p = started();
    const uid = p.friend(speciesId, { love });
    p.set((s) => void (s.wallet.thread = 1000));
    return { p, uid };
  };

  it('needs hearts and thread, keeps the friend and fills a page', () => {
    const { p, uid } = ready('sprout', 0);
    const glow = { type: 'creature.glowup', uid } as const;
    expect(p.refused(glow)).toBe('notReady');
    p.set((s) => void (s.creatures[uid]!.love = C.hearts[0]));
    p.set((s) => void (s.wallet.thread = 49));
    expect(p.refused(glow)).toBe('notReady');
    p.set((s) => void (s.wallet.thread = 50));
    p.run({ type: 'creature.rename', uid, nickname: 'Leafy' });
    const [event] = only(p.run(glow), 'glowup');
    expect(event).toMatchObject({ from: 'sprout', to: 'sapling', isNew: true });
    expect(p.state.creatures[uid]).toMatchObject({
      speciesId: 'sapling',
      nickname: 'Leafy',
      love: C.hearts[0],
      sinceGlowUp: 0,
    });
    expect(p.state.wallet.thread).toBe(0);
    expect(p.state.album['sapling']!.purified).toBe(1);
    expect(p.state.stats.glowUps).toBe(1);
  });

  it('shows every condition, and a keepsake is used up only when it happens', () => {
    const { p, uid } = ready('sapling', maxLove());
    const glow = { type: 'creature.glowup', uid, together: true } as const;
    const check = glowUpCheck(p.state, p.state.creatures[uid]!, toy, p.ctx)!;
    expect(check).toMatchObject({
      ready: false,
      item: { id: 'moon-button', have: 0 },
      when: { need: 'together', ok: false },
    });
    expect(p.refused(glow)).toBe('notReady');
    p.has('moon-button');
    expect(p.refused({ ...glow, together: false })).toBe('notReady');
    p.run(glow);
    expect(p.state.bag['moon-button']).toBeUndefined();
    expect(p.events('together').at(-1)).toEqual({ type: 'together', what: 'glowup' });
    expect(p.refused(glow)).toBe('invalid');
  });

  it('is not offered while the one it would become has a rest, and is refused as something for later', () => {
    const { p, uid } = ready('sprout', maxLove());
    const glow = { type: 'creature.glowup', uid } as const;
    const offered = () => glowUpCheck(p.state, p.state.creatures[uid]!, p.content, p.ctx)?.glowUp.to;
    expect(offered()).toBe('sapling');
    p.content = toyWith({ disabledSpecies: ['sapling'] });
    expect(offered()).toBeUndefined();
    expect(p.refused(glow)).toBe('notReady');
    p.content = toy;
    p.run(glow);
    expect(p.state.creatures[uid]!.speciesId).toBe('sapling');
  });

  it('knows day, night and a kilometre together', () => {
    const species = (when: 'day' | 'night' | 'walked1km') => ({
      ...toy,
      speciesById: new Map([
        ...toy.speciesById,
        ['sprout', { ...toy.speciesById.get('sprout')!, glowUp: { to: 'sapling', hearts: 0, thread: 0, when } }],
      ]),
    });
    const { p, uid } = ready('sprout', 0);
    const ok = (when: 'day' | 'night' | 'walked1km', time: string, meters = 0) =>
      glowUpCheck(p.state, { ...(p.state.creatures[uid] as Creature), sinceGlowUp: meters }, species(when), {
        now: Date.parse(time),
        tz: 0,
      })!.ready;
    expect([ok('day', '2026-10-14T12:00:00Z'), ok('day', '2026-10-14T19:00:00Z')]).toEqual([true, false]);
    expect([ok('night', '2026-10-14T18:00:00Z'), ok('night', '2026-10-14T12:00:00Z')]).toEqual([true, false]);
    expect([ok('walked1km', '2026-10-14T12:00:00Z', 1000), ok('walked1km', '2026-10-14T12:00:00Z', 999)]).toEqual([
      true,
      false,
    ]);
  });
});

describe('buddy, team, names', () => {
  it('takes only friends that are there', () => {
    const p = started();
    const [a, b, c, d] = ['play', 'zap', 'tune', 'frost'].map((id) => p.friend(id));
    p.run({ type: 'creature.team', uids: [a!, a!, b!] });
    expect(p.state.team).toEqual([a, b]);
    expect(p.refused({ type: 'creature.team', uids: [a!, b!, c!, d!] })).toBe('invalid');
    expect(p.refused({ type: 'creature.team', uids: ['nobody'] })).toBe('notFound');
    p.run({ type: 'creature.buddy', uid: d! });
    p.run({ type: 'creature.buddy', uid: null });
    expect(p.state.buddy).toBeNull();
    expect(p.refused({ type: 'creature.buddy', uid: 'nobody' })).toBe('notFound');
  });

  it('allows letters of every language, up to fourteen, and nothing else', () => {
    const p = started();
    const uid = p.state.buddy!;
    const name = (nickname: string) => ({ type: 'creature.rename', uid, nickname }) as const;
    for (const good of ['Zoë', 'Ñandú', 'おばけちゃん', "O'Neill-2", 'Bob!']) {
      p.run(name(`  ${good}  `));
      expect(p.state.creatures[uid]!.nickname).toBe(good);
    }
    for (const bad of ['a'.repeat(15), 'http://x.y', '<b>', 'me@home', '5+5'])
      expect(p.refused(name(bad))).toBe('invalid');
    p.run(name('   '));
    expect(p.state.creatures[uid]!.nickname).toBeUndefined();
  });
});

describe('letting friends go', () => {
  it('gives thread and keeps the page', () => {
    const p = started();
    const uids = [p.friend('play', { level: 3 }), p.friend('comet')];
    p.run({ type: 'creature.team', uids: [] });
    const [event] = only(p.run({ type: 'creature.release', uids: [...uids, uids[0]!] }), 'released');
    const thread = C.releaseThread.common + 2 * C.releasePerLevel + C.releaseThread.epic;
    expect(event).toEqual({ type: 'released', count: 2, thread });
    expect(p.state.album['comet']!.purified).toBe(1);
  });

  it('never the ones that are close to your heart, never the last one', () => {
    const p = started();
    const loved = p.friend('play');
    p.run({ type: 'creature.favourite', uid: loved, on: true });
    p.run({ type: 'creature.team', uids: [] });
    expect(p.refused({ type: 'creature.release', uids: [loved] })).toBe('forbidden');
    expect(p.refused({ type: 'creature.release', uids: [p.state.buddy!] })).toBe('forbidden');
    p.run({ type: 'creature.buddy', uid: null });
    p.run({ type: 'creature.favourite', uid: loved, on: false });
    expect(p.refused({ type: 'creature.release', uids: Object.keys(p.state.creatures) })).toBe('forbidden');
    expect(p.refused({ type: 'creature.release', uids: [] })).toBe('invalid');
    p.run({ type: 'creature.release', uids: [loved] });
  });
});

describe('talking', () => {
  it('is always welcome, once per page, and thanked five times a day', () => {
    const p = started();
    const ids = ['play', 'zap', 'tune', 'frost', 'sweet', 'shine', 'bloom'];
    for (const id of ids) p.friend(id);
    expect(p.refused({ type: 'talk', speciesId: 'comet' })).toBe('notFound');
    const thanks = (speciesId: string) =>
      only(p.run({ type: 'talk', speciesId }), 'wallet').filter((e) => e.reason === 'talk');
    const earned = ids.map((id) => thanks(id).length);
    expect(earned).toEqual([1, 1, 1, 1, 1, 0, 0]);
    expect(p.state.stats.together).toBe(7);
    expect(p.refused({ type: 'talk', speciesId: 'play' })).toBe('alreadyClaimed');
    const played = Object.values(p.state.creatures).find((c) => c.speciesId === 'play')!;
    expect(played.love).toBe(C.loveTalk);
  });
});

describe('a trade', () => {
  const receive: Creature = {
    uid: 'theirs',
    speciesId: 'comet',
    level: 30,
    love: 900,
    prismatic: true,
    size: 'tiny',
    nickname: 'Secret',
    metAt: 5,
    metRealm: 'harbor',
    origin: 'wild',
    buddyMeters: 999,
    sinceGlowUp: 999,
  };

  it('shows another family who it is, and nothing about the child', () => {
    expect(offeredCreature({ ...receive, fedDay: '2026-10-14', favourite: true })).toEqual({
      uid: 'theirs',
      speciesId: 'comet',
      level: 30,
      prismatic: true,
      size: 'tiny',
      metRealm: 'harbor',
    });
  });

  it('swaps two friends; the new one starts a new friendship', () => {
    const p = started();
    const uid = p.friend('play');
    p.run({ type: 'creature.buddy', uid });
    p.run({ type: 'sys.trade', giveUid: uid, receive });
    expect(p.state.creatures[uid]).toBeUndefined();
    expect(p.state.buddy).toBeNull();
    expect(p.state.team).not.toContain(uid);
    const got = Object.values(p.state.creatures).find((c) => c.speciesId === 'comet')!;
    expect(got).toMatchObject({
      level: levelLimit(1),
      love: C.hearts[0],
      prismatic: true,
      size: 'tiny',
      origin: 'trade',
      metAt: p.now,
      metRealm: 'harbor',
      buddyMeters: 0,
    });
    expect(got.nickname).toBeUndefined();
    expect(got.uid).not.toBe('theirs');
    expect(p.state.album['comet']!.purified).toBe(1);
    expect(p.events('trade.done')).toEqual([{ type: 'trade.done', gave: 'play', got: 'comet' }]);
  });

  it('refuses first friends, strangers and nonsense', () => {
    const p = started();
    const uid = p.friend('play');
    expect(p.refused({ type: 'sys.trade', giveUid: p.state.buddy!, receive })).toBe('forbidden');
    expect(p.refused({ type: 'sys.trade', giveUid: 'nobody', receive })).toBe('notFound');
    expect(p.refused({ type: 'sys.trade', giveUid: uid, receive: { ...receive, speciesId: 'nobody' } })).toBe(
      'notFound',
    );
    expect(p.refused({ type: 'sys.trade', giveUid: uid, receive: { ...receive, level: Number.NaN } })).toBe('invalid');
    const helper = p.state.creatures[uid]!;
    expect(canTrade(p.state, helper)).toBe(false);
    p.run({ type: 'creature.team', uids: [] });
    expect(canTrade(p.state, helper)).toBe(true);
    expect(canTrade(p.state, { ...helper, favourite: true })).toBe(false);
    expect(canTrade(p.state, { ...helper, bound: true })).toBe(false);
  });

  it('happens only with whom the rules of the family allow', () => {
    const allowed = (['off', 'family', 'approved'] as const).map((trading) =>
      (['family', 'friend'] as const).filter((relation) => tradesWith({ trading }, relation)),
    );
    expect(allowed).toEqual([[], ['family'], ['family', 'friend']]);
  });

  it('is about the one that was shown: it may learn something, but not become somebody else', () => {
    const shown = offeredCreature(receive);
    const now = (change: Partial<Creature>) => stillAsShown(shown, { ...receive, ...change });
    expect(now({})).toBe(true);
    expect(now({ level: 31, love: 5, nickname: 'Other', buddyMeters: 5000 })).toBe(true);
    const others: Array<Partial<Creature>> = [
      { speciesId: 'play' },
      { prismatic: false },
      { size: 'normal' },
      { level: 29 },
      { uid: 'another' },
    ];
    expect(others.filter(now)).toEqual([]);
  });
});

describe('the garden', () => {
  it('grows a found seed while somebody walks, and says before who may be inside', () => {
    const p = started().has('seed-small', 2);
    const plant = { type: 'pot.plant', pot: 1, item: 'seed-small' } as const;
    p.run(plant);
    expect(p.state.pots[0]!.seed).toMatchObject({ pool: ['cozy', 'play'], meters: 800, walked: 0 });
    expect(p.state.bag['seed-small']).toBe(1);
    expect(p.refused(plant)).toBe('busy');
    expect(p.refused({ type: 'pot.open', pot: 1 })).toBe('notReady');
    p.outside();
    p.walk(799);
    expect(p.refused({ type: 'pot.open', pot: 1 })).toBe('notReady');
    expect(p.walk(1).filter((e) => e.type === 'pot.ready')).toEqual([{ type: 'pot.ready', pot: 1 }]);
    p.walk(500);
    expect(p.events('pot.ready')).toHaveLength(1);
    const inside = p.state.pots[0]!.seed!.speciesId;
    const [event] = only(p.run({ type: 'pot.open', pot: 1 }), 'hatched');
    expect(event!.creature).toMatchObject({
      speciesId: inside,
      origin: 'seed',
      level: C.hatched.level,
      love: C.hatched.love,
    });
    expect(['cozy', 'play']).toContain(inside);
    expect(p.state.pots[0]!.seed).toBeNull();
    expect(p.refused({ type: 'pot.open', pot: 1 })).toBe('notReady');
  });

  it('plants a seed whose friend is known; one from the family store stays in the family', () => {
    const p = started();
    p.run({ type: 'sys.purchase', offer: 'comet-seed', orderId: 'o' });
    const [seed] = p.state.seedBox;
    expect(seed).toMatchObject({ speciesId: 'comet', bound: true });
    p.run({ type: 'pot.plant', pot: 1, seedId: seed!.id });
    expect(p.state.seedBox).toEqual([]);
    p.set((s) => void (s.pots[0]!.seed!.walked = 1000));
    p.run({ type: 'pot.open', pot: 1 });
    expect(Object.values(p.state.creatures).find((c) => c.speciesId === 'comet')!.bound).toBe(true);
  });

  it('refuses what cannot grow', () => {
    const p = started().has('apple');
    expect(p.refused({ type: 'pot.plant', pot: 9, item: 'seed-small' })).toBe('notFound');
    expect(p.refused({ type: 'pot.plant', pot: 1, item: 'seed-small' })).toBe('notEnoughItems');
    expect(p.refused({ type: 'pot.plant', pot: 1, item: 'apple' })).toBe('invalid');
    expect(p.refused({ type: 'pot.plant', pot: 1, seedId: 'none' })).toBe('notFound');
    expect(p.refused({ type: 'pot.plant', pot: 1 })).toBe('notFound');
  });
});
