import { describe, expect, it } from 'vitest';
import type { CommandOf, Grant } from '../src/index.ts';
import { BALANCE, DAY, FREE_RIDE_FLAG, joinLevel, lightCap, MINUTE, rideGuests } from '../src/index.ts';
import { only, Play } from './support/play.ts';
import { toy, toyRaw, toyWith } from './support/toy-content.ts';

const use = (item: string, more = {}): CommandOf<'item.use'> => ({ type: 'item.use', item, ...more });
const buy = (offer: string): CommandOf<'shop.buy'> => ({ type: 'shop.buy', offer });

describe('the bag', () => {
  it('fills the lantern when there is room', () => {
    const p = new Play().has('fireflies', 5);
    p.tick();
    p.set((s) => void (s.light.current = 0));
    p.run(use('fireflies'));
    expect(p.state.light.current).toBe(5);
    p.set((s) => void (s.light.current = lightCap(s)));
    expect(p.refused(use('fireflies'))).toBe('notReady');
    p.set((s) => void (s.light.current = 0));
    p.run(use('fireflies'));
    p.run(use('fireflies'));
    expect(p.refused(use('fireflies'))).toBe('dailyCap');
    expect(p.toNextDay().refused(use('fireflies'))).toBe('accepted');
  });

  it('does not waste a chime, a boost or a looking glass at home', () => {
    const p = new Play().has('chime').has('blanket').has('glass').has('ride').has('memory');
    for (const item of ['chime', 'blanket', 'glass', 'ride', 'memory'])
      expect(p.refused(use(item)), item).toBe('noOuting');
  });

  it('refuses what is used somewhere else or is not there', () => {
    const p = new Play().has('apple').has('seed-small').has('moon-button').outside();
    for (const item of ['apple', 'seed-small', 'moon-button']) expect(p.refused(use(item)), item).toBe('invalid');
    expect(p.refused(use('key'))).toBe('notEnoughItems');
    expect(p.refused(use('crown'))).toBe('notFound');
  });

  it('two of a kind last twice as long, two boosts of one thing do not multiply', () => {
    const p = new Play().has('blanket', 2).has('glass', 2).outside();
    for (const item of ['blanket', 'blanket', 'glass', 'glass']) p.run(use(item));
    expect(p.state.boosts).toEqual([{ stat: 'hearts', multiplier: 2, until: p.now + 60 * MINUTE }]);
    expect(p.state.finder).toEqual({ until: p.now + 30 * MINUTE, radiusM: 340 });
    const love = p.state.creatures[p.state.buddy!]!.love;
    p.has('apple').run({ type: 'creature.feed', uid: p.state.buddy!, item: 'apple' });
    expect(p.state.creatures[p.state.buddy!]!.love - love).toBe(BALANCE.creature.loveFavourite * 2);
  });

  it('a memory lantern shows a festival friend that is still missing', () => {
    const p = new Play().has('memory', 3).outside();
    p.friend('snowflake');
    p.run(use('memory'));
    expect(p.state.personal.map((x) => x.speciesId)).toEqual(['tadpole']);
    p.friend('tadpole');
    p.run(use('memory'));
    expect(['snowflake', 'tadpole']).toContain(p.state.personal[1]!.speciesId);
  });
});

describe('for a rainy day', () => {
  it('a ride brings exactly the visitor that was chosen from a known list', () => {
    const p = new Play().has('ride', 2).outside();
    const guests = rideGuests(toy, p.state, p, 2);
    const wish = guests[1]!;
    p.run(use('ride', { guest: wish }));
    expect(p.state.personal).toHaveLength(1);
    expect(p.state.personal[0]).toMatchObject({
      speciesId: wish,
      kind: 'called',
      ring: 2,
      prismatic: false,
      size: 'normal',
    });
    // the list goes on with the others and somebody new
    const later = rideGuests(toy, p.state, p, 2);
    expect(later).toHaveLength(3);
    expect(later.slice(0, 2)).toEqual([guests[0], guests[2]]);
    expect(p.refused(use('ride', { guest: wish }))).toBe('notReady');
    expect(p.refused(use('ride', { guest: 'meadow-legend' }))).toBe('notReady');
    // and the visitor has all the time in the world
    p.wait(100 * DAY).tick();
    expect(p.state.personal.map((x) => x.speciesId)).toEqual([wish]);
  });

  it('is there for rain, not instead of walking: two in a day, whatever they are', () => {
    const p = new Play().has('ride', 9).has('key', 9).outside();
    p.run(use('key'));
    p.run(use('ride'));
    expect(p.refused(use('ride'))).toBe('dailyCap');
    expect(p.refused(use('key'))).toBe('dailyCap');
    p.toNextDay();
    p.outside();
    p.run(use('ride'));
    p.run(use('ride'));
    expect(p.refused(use('ride'))).toBe('dailyCap');
  });

  it('brings a better visitor and not one more: they count like everybody who is met on the sofa', () => {
    const p = new Play().has('ride', 4).outside();
    const greet = (mode: 'steps' | 'stroll' = 'steps') =>
      ({ type: 'purify.start', from: { kind: 'personal', id: p.state.personal.at(-1)!.id }, mode }) as const;
    p.set((s) => void (s.light.current = 20));
    p.run(use('ride'));
    const { ring } = p.state.personal.at(-1)!;
    p.run(greet());
    const joined = p.soothe().find((e) => e.type === 'purified')!;
    expect(p.state.day.strollPurified).toBe(1);
    // it counts for its ring, but whoever is carried to the door is no stronger than somebody from around the corner
    expect(joined).toMatchObject({ ring, creature: { level: joinLevel(p.state.level, 0) } });
    expect(joinLevel(p.state.level, ring)).toBeGreaterThan(joinLevel(p.state.level, 0));
    // leaving and coming back is still the same meeting
    p.run(use('ride'));
    p.run(greet('stroll'));
    p.run({ type: 'purify.leave' });
    p.run(greet('stroll'));
    p.soothe();
    expect(p.state.day.strollPurified).toBe(2);

    p.toNextDay().outside();
    p.set((s) => void (s.day.strollPurified = BALANCE.limits.strollPurifyPerDay - 1));
    p.run(use('ride'));
    p.set((s) => void (s.day.strollPurified = BALANCE.limits.strollPurifyPerDay));
    expect(p.refused(greet())).toBe('strollCap');
    p.has('memory');
    for (const item of ['ride', 'memory']) {
      const before = p.state.bag[item];
      expect(p.refused(use(item)), item).toBe('strollCap');
      expect(p.state.bag[item], item).toBe(before);
    }
    // the one who came waits, and is greeted tomorrow
    p.toNextDay().outside().run(greet());
  });

  it('is never taken when there is no room for a visitor', () => {
    const p = new Play().has('ride', 2).outside();
    for (let i = 0; i < BALANCE.spawn.maxWaiting; i++) p.visitor('cozy', { expiresAt: p.now + 100 * DAY });
    expect(p.refused(use('ride'))).toBe('notReady');
    expect(p.state.bag['ride']).toBe(3);
  });

  it('a Lantern Key opens the walking goal and adds no metres anywhere', () => {
    const p = new Play().has('key', 3);
    const { stats, quests } = p.tick() && p.state;
    p.run(use('key'));
    expect(p.state.realms['meadow']).toMatchObject({ stage: 1 });
    expect(p.state.stats.meters).toBe(stats.meters);
    expect(p.state.quests.walk[0]!.progress).toBe(quests.walk[0]!.progress);
    // the next stage asks for no walking
    expect(p.toNextDay().refused(use('key'))).toBe('notReady');
    p.set((s) => void (s.realms['meadow']!.stage = 4));
    expect(p.refused(use('key'))).toBe('notReady');
  });

  it('uses the free ride of the week before a bought one', () => {
    const p = new Play();
    p.tick();
    p.run({ type: 'sys.purchase', offer: 'rides', orderId: 'o' });
    expect(p.state.flags[FREE_RIDE_FLAG]).toBe(1);
    p.outside();
    p.run(use('ride'));
    expect(p.state.flags[FREE_RIDE_FLAG]).toBeUndefined();
    p.run({ type: 'outing.end' });
    p.wait(7 * DAY).tick();
    expect(p.state.bag['ride']).toBe(6);
  });
});

describe('the little shop', () => {
  it('sells for buttons that were earned', () => {
    const p = new Play();
    p.run(buy('apples'));
    expect(p.state.wallet.buttons).toBe(BALANCE.start.buttons - 20);
    expect(p.state.bag['apple']).toBe(5);
    p.run(buy('apples'));
    expect(p.refused(buy('apples'))).toBe('notEnoughMoney');
    expect(p.refused(buy('nothing'))).toBe('notFound');
  });

  it('knows caps, levels, festivals and what somebody has already', () => {
    const p = new Play();
    p.set((s) => void (s.wallet.buttons = 1000));
    p.run(buy('chimes'));
    p.run(buy('chimes'));
    expect(p.refused(buy('chimes'))).toBe('dailyCap');
    p.run(buy('hat'));
    expect(p.refused(buy('hat'))).toBe('lifetimeCap');
    expect(p.refused(buy('big-pot'))).toBe('locked');
    expect(p.refused(buy('snow-globe'))).toBe('notReady');
    p.now = Date.parse('2026-12-24T12:00:00Z');
    p.run(buy('snow-globe'));
    p.toNextDay().run(buy('chimes'));
    // a hat that was a present is not sold again
    const gifted = new Play();
    gifted.run({ type: 'sys.grant', grants: [{ type: 'cosmetic', id: 'hat-shop' }], reason: 'gift' });
    expect(gifted.refused(buy('hat'))).toBe('lifetimeCap');
  });

  it('never sells a pot to a full garden, and a gift pot becomes buttons', () => {
    const p = new Play();
    p.set((s) => void (s.wallet.buttons = 1000));
    for (let i = BALANCE.garden.startPots; i < BALANCE.garden.maxPots; i++) p.run(buy('pot'));
    expect(p.state.pots.map((x) => x.id)).toEqual([1, 2, 3, 4]);
    expect(p.refused(buy('pot'))).toBe('lifetimeCap');
    const { buttons } = p.state.wallet;
    p.run({ type: 'sys.grant', grants: [{ type: 'pot' }], reason: 'gift' });
    expect(p.state.pots).toHaveLength(4);
    expect(p.state.wallet.buttons - buttons).toBe(BALANCE.reward.potOverflowButtons);
  });

  it('has no door from the shop into the family store', () => {
    const p = new Play();
    for (const id of ['rides', 'gold', 'pass']) expect(p.refused(buy(id))).toBe('parentOnly');
  });
});

describe('the family store', () => {
  it('delivers what was paid, even when the offer is gone from the shelf', () => {
    const hidden = new Play({ content: toyWith({ hiddenOffers: ['gold'] }) });
    expect(hidden.refused(buy('gold'))).toBe('notFound');
    hidden.run({ type: 'sys.purchase', offer: 'gold', orderId: 'o' });
    expect(hidden.state.wardrobe.owned).toContain('lantern-gold');
    expect(hidden.refused({ type: 'sys.purchase', offer: 'nothing', orderId: 'o' })).toBe('notFound');
  });

  it('refuses a look that is there already, and delivers whatever is new for somebody', () => {
    const gold: Grant = { type: 'cosmetic', id: 'lantern-gold' };
    const golden = { ...toy.offerById.get('pass')!, grants: [{ type: 'pass', days: 30 } as const, gold] };
    const p = new Play({ content: toyWith({ offers: [golden] }) });
    p.run({ type: 'sys.purchase', offer: 'gold', orderId: 'mum' });
    expect(p.refused({ type: 'sys.purchase', offer: 'gold', orderId: 'dad' })).toBe('lifetimeCap');
    p.run({ type: 'sys.purchase', offer: 'pass', orderId: 'mum' });
    p.run({ type: 'sys.purchase', offer: 'pass', orderId: 'dad' });
    expect(p.state.passDays).toBe(60);
    // once the money of the first one went back, it can be bought again
    p.run({ type: 'sys.revoke', grants: [gold], reason: 'refund' });
    p.run({ type: 'sys.purchase', offer: 'gold', orderId: 'dad' });
    expect(p.state.wardrobe.owned).toContain('lantern-gold');
  });

  it('a pass adds up and gives room for ten more Light, nothing else', () => {
    const p = new Play();
    const cap = lightCap(p.state);
    p.run({ type: 'sys.purchase', offer: 'pass', orderId: 'a' });
    p.run({ type: 'sys.purchase', offer: 'pass', orderId: 'b' });
    expect(p.state.passDays).toBe(60);
    expect(lightCap(p.state)).toBe(cap + BALANCE.light.passCapBonus);
    p.set((s) => void (s.passDays = 0));
    expect(lightCap(p.state)).toBe(cap);
  });

  it('a refund takes back what is still there and never more', () => {
    const p = new Play();
    p.tick();
    p.run({ type: 'sys.purchase', offer: 'rides', orderId: 'a' });
    p.set((s) => void (s.bag['ride'] = 2));
    p.run({ type: 'sys.purchase', offer: 'gold', orderId: 'b' });
    p.run({ type: 'wardrobe.equip', slot: 'lantern', id: 'lantern-gold' });
    p.run({ type: 'sys.purchase', offer: 'pass', orderId: 'c' });
    p.run({ type: 'sys.purchase', offer: 'comet-seed', orderId: 'd' });
    const grants = ['rides', 'gold', 'pass', 'comet-seed'].flatMap((id) => toy.offerById.get(id)!.grants);
    p.run({ type: 'sys.revoke', grants, reason: 'refund' });
    // one of the two was the free ride of this week, and nobody has paid for that
    expect(p.state.bag).toEqual({ ride: 1 });
    expect(p.state.wardrobe.owned).not.toContain('lantern-gold');
    expect(p.state.wardrobe.equipped).toEqual({});
    expect(p.state.passDays).toBe(0);
    expect(p.state.seedBox).toEqual([]);
    p.run({
      type: 'sys.revoke',
      grants: [...grants, { type: 'item', id: 'unknown', qty: Number.NaN }, { type: 'pass', days: 1e9 }],
      reason: 'again',
    });
    expect(p.state.passDays).toBe(0);
    expect(p.state.bag).toEqual({ ride: 1 });
    // that one is used, so the next ones are all bought
    p.outside().run(use('ride'));
    p.run({ type: 'sys.purchase', offer: 'rides', orderId: 'e' });
    p.run({ type: 'sys.revoke', grants, reason: 'refund' });
    expect(p.state.bag).toEqual({});
  });
});

describe('gifts and support', () => {
  const grant = (...grants: Grant[]) => ({ type: 'sys.grant', grants, reason: 'support' }) as const;
  it('give real things in sensible amounts', () => {
    const p = new Play();
    p.run(
      grant(
        { type: 'item', id: 'apple', qty: 2 },
        { type: 'xp', amount: 500 },
        { type: 'light', amount: 3 },
        { type: 'creature', speciesId: 'play' },
      ),
    );
    expect(p.state.bag['apple']).toBe(2);
    expect(p.state.level).toBeGreaterThan(1);
    expect(p.state.light.current).toBe(BALANCE.light.start + 3);
    expect(Object.values(p.state.creatures).map((c) => c.speciesId)).toEqual(['play']);
    for (const bad of [
      { type: 'buttons', amount: Number.NaN },
      { type: 'buttons', amount: -5 },
      { type: 'buttons', amount: 1e12 },
      { type: 'thread', amount: 0.5 },
      { type: 'item', id: 'apple', qty: 0 },
      { type: 'pass', days: Infinity },
    ] as Grant[])
      expect(p.refused(grant(bad)), JSON.stringify(bad)).toBe('invalid');
    for (const bad of [
      { type: 'item', id: '__proto__', qty: 1 },
      { type: 'cosmetic', id: 'crown' },
      { type: 'meet', speciesId: 'nobody' },
    ] as Grant[])
      expect(p.refused(grant(bad)), JSON.stringify(bad)).toBe('notFound');
  });

  it('a new level brings buttons and the look of that level', () => {
    const p = new Play();
    p.run(grant({ type: 'xp', amount: 200 }));
    expect(p.state.level).toBe(2);
    expect(p.state.wardrobe.owned).toContain('hat-level');
    expect(only(p.log, 'level.up')[0]!.grants).toEqual([
      { type: 'buttons', amount: BALANCE.reward.levelButtons },
      { type: 'cosmetic', id: 'hat-level' },
    ]);
  });
});

describe('the wardrobe', () => {
  it('wears what is owned, where it belongs', () => {
    const p = new Play();
    p.run({ type: 'wardrobe.equip', slot: 'hat', id: 'hat-first' });
    expect(p.state.wardrobe.equipped).toEqual({ hat: 'hat-first' });
    expect(p.refused({ type: 'wardrobe.equip', slot: 'hat', id: 'hat-shop' })).toBe('locked');
    expect(p.refused({ type: 'wardrobe.equip', slot: 'outfit', id: 'hat-first' })).toBe('invalid');
    expect(p.refused({ type: 'wardrobe.equip', slot: 'hat', id: 'crown' })).toBe('notFound');
    expect(p.refused({ type: 'wardrobe.equip', slot: '__proto__' as 'hat', id: 'hat-first' })).toBe('invalid');
    p.run({ type: 'wardrobe.equip', slot: 'hat', id: null });
    expect(p.state.wardrobe.equipped).toEqual({});
  });
});

describe('live settings', () => {
  it('change the economy within bounds, and a partial configuration is enough', () => {
    const earn = (multiplier: number | undefined) => {
      const content = toyWith(multiplier === undefined ? {} : ({ multipliers: { buttons: multiplier } } as never));
      const p = new Play({ content }).outside();
      const [e] = only(p.help('play'), 'wallet').filter((x) => x.reason === 'purify' && x.currency === 'buttons');
      return e!.amount;
    };
    const usual = earn(undefined);
    expect(earn(2)).toBe(usual * 2);
    expect(earn(1000)).toBe(usual * BALANCE.live.max);
    expect(earn(0)).toBe(Math.round(usual * BALANCE.live.min));
    expect(earn(Number.NaN)).toBe(usual);
  });

  it('whoever has to rest comes neither with a Memory Lantern nor by a Glow-Up, and nothing is used up', () => {
    const p = new Play({ content: toyWith({ disabledSpecies: ['tadpole', 'sapling'] }) }).has('memory').outside();
    p.friend('snowflake');
    p.run(use('memory'));
    // the tadpole is still missing, but it rests
    expect(p.state.personal.map((x) => x.speciesId)).toEqual(['snowflake']);

    const uid = p.friend('sprout', { love: 2_000 });
    p.set((s) => void (s.wallet.thread = 500));
    expect(p.refused({ type: 'creature.glowup', uid })).toBe('notReady');
    p.content = toyWith({ disabledSpecies: ['tadpole', 'sapling', 'snowflake'] });
    p.has('memory');
    expect(p.refused(use('memory'))).toBe('notReady');
    p.content = toyWith({});
    p.run({ type: 'creature.glowup', uid });
    expect(p.state.creatures[uid]!.speciesId).toBe('sapling');
  });

  it('a festival that is switched off still owes its rewards', () => {
    const p = new Play({ now: '2026-12-24T12:00:00Z' }).outside();
    p.walk(500);
    p.content = toyWith({ disabledEvents: ['winter'] }, { events: toyRaw.events });
    expect(only(p.tick(), 'quest.claimed').map((e) => e.id)).toEqual(['winter-walk']);
    expect(p.state.quests.events).toEqual({});
  });
});
