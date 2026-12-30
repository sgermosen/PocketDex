import { describe, expect, it } from 'vitest';
import type { PlayerState } from '../src/index.ts';
import { AGE_BANDS, BALANCE, DAY, HOUR, MAX_SLOTS, MINUTE, wellAt } from '../src/index.ts';
import { only, Play } from './support/play.ts';

const L = BALANCE.limits;

describe('walking', () => {
  it('needs an outing, a real distance and an allowed way of moving', () => {
    const p = new Play();
    const step = { type: 'walk', meters: 10, ms: 10_000, mode: 'steps', ring: 0 } as const;
    expect(p.refused(step)).toBe('noOuting');
    p.outside();
    expect(p.refused(step)).toBe('accepted');
    expect(p.refused({ ...step, meters: 0 })).toBe('invalid');
    expect(p.refused({ ...step, meters: -5 })).toBe('invalid');
    expect(p.refused({ ...step, ms: 0 })).toBe('invalid');
    expect(p.refused({ ...step, meters: Number.NaN })).toBe('invalid');
    expect(p.refused({ ...step, ring: 7 as 0 })).toBe('invalid');
    expect(p.refused({ ...step, mode: 'car' as 'steps' })).toBe('invalid');
    expect(p.refused({ ...step, mode: 'gps' })).toBe('forbidden');
  });

  it('believes nobody who is faster than a runner', () => {
    const p = new Play().outside();
    p.run({ type: 'walk', meters: 5000, ms: 10_000, mode: 'steps', ring: 0 });
    expect(p.state.stats.meters).toBe(10 * L.maxSpeedMs);
  });

  it('stops counting at an unbelievable distance per day', () => {
    const p = new Play({ now: '2026-10-14T08:00:00Z' });
    p.asParent({ type: 'safety.update', patch: { quietFrom: 0, quietTo: 0 } });
    p.outside();
    for (let i = 0; i < 4; i++) p.walk(6000);
    p.walk(6000);
    expect(p.state.day.meters).toBeCloseTo(L.metersPerDay);
    expect(p.refused({ type: 'walk', meters: 5, ms: 5000, mode: 'steps', ring: 0 })).toBe('dailyCap');
  });

  it('gives Light, experience and friendship for metres', () => {
    const p = new Play().outside();
    p.set((s) => {
      s.light.current = 0;
      s.nextWalkBy = 1e9;
      s.nextWell = 1e9;
    });
    const buddy = p.state.creatures[p.state.buddy!]!;
    const events = p.walk(1050);
    expect(p.state.light.current).toBe(Math.floor(1050 / BALANCE.light.metersPerLight));
    const perStep = only(events, 'xp').filter((e) => e.amount !== BALANCE.xp.stage);
    expect(perStep.map((e) => e.amount)).toEqual(Array(10).fill(BALANCE.xp.per100m));
    expect(p.state.creatures[p.state.buddy!]!.love - buddy.love).toBe(10 * BALANCE.creature.lovePer100mBuddy);
    expect(only(events, 'walked')).toEqual([{ type: 'walked', meters: 1050, mode: 'steps', ring: 0 }]);
  });

  it('fills the lantern only up to its size, and keeps no hidden rest', () => {
    const p = new Play().outside();
    p.walk(4000);
    expect(p.state.light.current).toBe(BALANCE.light.cap);
    expect(p.state.light.carryMeters).toBeLessThan(BALANCE.light.metersPerLight);
    p.set((s) => void (s.passDays = 1));
    p.walk(1000);
    expect(p.state.light.current).toBe(BALANCE.light.cap + BALANCE.light.passCapBonus);
  });

  it('is worth the same in one long command or in two hundred short ones', () => {
    const facts = (s: PlayerState) => ({
      meters: Math.round(s.stats.meters),
      light: s.light.current,
      xp: s.xp,
      level: s.level,
      love: Object.values(s.creatures).map((c) => c.love),
      wallet: s.wallet,
      goal: { ...s.walkGoal, meters: Math.round(s.walkGoal.meters) },
      quests: s.quests.walk.map((q) => Math.round(q.progress)),
      stage: s.realms['meadow']!.stage,
      pot: Math.round(s.pots[0]!.seed!.walked),
    });
    const visits: number[] = [];
    const results = [3000, 300, 50, 15].map((part) => {
      const p = new Play().has('seed-small').outside();
      p.run({ type: 'pot.plant', pot: 1, item: 'seed-small' });
      for (let left = 3000; left > 0; left -= part) p.walk(part);
      visits.push(p.events('personal.spawn').length);
      return facts(p.state);
    });
    for (const r of results) expect(r).toEqual(results[0]);
    // the first one after 60 m, then one every 150 m or so: a phone in a pocket misses nobody
    for (const n of visits) expect(n).toBeGreaterThanOrEqual(18);
    expect(Math.max(...visits) - Math.min(...visits)).toBeLessThanOrEqual(1);
  });

  it('reaches goals that fit the legs, round after round, wherever the days begin and end', () => {
    for (const ageBand of AGE_BANDS) {
      const p = new Play({ profile: { ageBand } }).outside(true);
      const goals = BALANCE.walkGoals[ageBand];
      p.walk(goals[0]);
      expect(p.state.walkGoal).toEqual({ meters: goals[0], reached: 1 });
      p.walk(100);
      p.run({ type: 'outing.end' });
      // nothing is lost in a week without a walk
      p.wait(7 * DAY).outside(true);
      p.walk(goals[2] - goals[0] - 100 + goals[0]);
      expect(p.events('walk.goal').map((e) => [e.index, e.meters])).toEqual([
        [0, goals[0]],
        [1, goals[1]],
        [2, goals[2]],
        [0, goals[0]],
      ]);
      const [easy, good, great] = BALANCE.reward.walkGoalButtons;
      expect(
        p
          .events('wallet')
          .filter((e) => e.reason === 'walkGoal')
          .map((e) => e.amount),
      ).toEqual([easy, good, great, easy]);
      expect(p.state.walkGoal).toEqual({ meters: goals[0], reached: 1 });
    }
  });
});

describe('a phone in the pocket', () => {
  const news = (minutes: number) =>
    ({ type: 'walk', meters: minutes * 60, ms: minutes * MINUTE, mode: 'steps', ring: 0 }) as const;

  it('tells of a long walk afterwards: whoever walked has not forgotten the outing', () => {
    const p = new Play().outside();
    p.wait(4 * HOUR);
    p.run(news(90));
    expect(p.state.outing).toMatchObject({ meters: 90 * 60, seenAt: p.now });
  });

  it('cannot bring back an outing that was silent for longer than that', () => {
    const p = new Play().outside();
    p.walk(400);
    p.wait(4 * HOUR);
    expect(p.refused(news(10))).toBe('noOuting');
    // nor does a phone that claims to have walked for a week
    p.wait(HOUR);
    expect(p.refused({ ...news(10), ms: 7 * 24 * HOUR })).toBe('noOuting');
    p.tick();
    expect(p.state).toMatchObject({ outing: null, trail: { outings: 1 } });
  });
});

describe('on the sofa', () => {
  const sofa = (p: Play, meters: number) => p.walk(meters, { mode: 'stroll' });

  it('half Light, no goals, no pots, no stages, and an end', () => {
    const p = new Play().has('seed-small').outside();
    p.run({ type: 'pot.plant', pot: 1, item: 'seed-small' });
    p.set((s) => void (s.light.current = 0));
    sofa(p, 400);
    expect(p.state.light.current).toBe(2);
    expect(p.state.day.meters).toBe(0);
    expect(p.state.walkGoal).toEqual({ meters: 0, reached: 0 });
    expect(p.state.pots[0]!.seed!.walked).toBe(0);
    expect(p.state.realms['meadow']!.stage).toBe(0);
    expect(p.state.quests.walk[0]!.progress).toBe(0);
    sofa(p, 1000);
    expect(p.state.stats.strollMeters).toBe(L.strollMetersPerDay);
    expect(p.refused({ type: 'walk', meters: 5, ms: 5000, mode: 'stroll', ring: 0 })).toBe('strollCap');
    // the way outside is still open
    p.walk(100);
  });

  it('counts fully for a child who cannot walk much', () => {
    const p = new Play().outside();
    p.asParent({ type: 'safety.update', patch: { gentle: true } });
    p.set((s) => void (s.light.current = 0));
    sofa(p, 1000);
    expect(p.state.light.current).toBe(10);
    expect(p.state.day.meters).toBe(1000);
    expect(p.state.realms['meadow']!.stage).toBe(1);
    sofa(p, 5000);
    expect(p.state.stats.strollMeters).toBe(L.gentleMetersPerDay);
  });
});

describe('surprises on the way', () => {
  it('the first one waits around the corner, the next ones every 150 m or so', () => {
    const p = new Play().outside();
    p.walk(BALANCE.spawn.firstWalkByM);
    expect(p.state.personal).toHaveLength(1);
    expect(p.state.personal[0]).toMatchObject({
      kind: 'walkby',
      expiresAt: p.now + BALANCE.spawn.walkByMinutes * MINUTE,
    });
    p.walk(BALANCE.spawn.walkByEveryM * 1.15);
    expect(p.events('personal.spawn')).toHaveLength(2);
  });

  it('never more than six around the player: the oldest passer-by leaves, nobody who waits', () => {
    const p = new Play().outside();
    p.set((s) => void (s.light.current = 10));
    p.meet('comet');
    p.run({ type: 'purify.leave' });
    const waits = p.state.personal[0]!.id;
    p.walk(2000);
    expect(p.state.personal.length).toBeLessThanOrEqual(BALANCE.spawn.maxPersonal);
    expect(p.events('personal.spawn').length).toBeGreaterThan(BALANCE.spawn.maxPersonal);
    expect(p.state.personal.map((x) => x.id)).toContain(waits);
  });

  it('a chime calls one every 90 m, or friends of one element', () => {
    const p = new Play().has('chime').has('cozy-chime', 2).outside();
    p.set((s) => void (s.nextWalkBy = 1e9));
    p.run({ type: 'item.use', item: 'cozy-chime' });
    expect(p.refused({ type: 'item.use', item: 'chime' })).toBe('busy');
    p.run({ type: 'item.use', item: 'cozy-chime' });
    expect(p.state.chime!.until).toBe(p.now + 60 * MINUTE);
    p.walk(840);
    const called = p.events('personal.spawn');
    expect(called).toHaveLength(9);
    expect(called.every((e) => e.kind === 'called' && e.speciesId === 'cozy')).toBe(true);
  });

  it('an evening without visitors when the chime has stopped', () => {
    const p = new Play().has('chime').outside();
    p.run({ type: 'item.use', item: 'chime' });
    p.set((s) => void (s.nextWalkBy = 1e9));
    p.wait(31 * MINUTE).tick();
    p.walk(500);
    expect(p.events('personal.spawn')).toHaveLength(0);
  });
});

describe('wishing wells', () => {
  const slot = Array.from({ length: MAX_SLOTS }, (_, i) => i).find(wellAt)!;
  const dry = Array.from({ length: MAX_SLOTS }, (_, i) => i).find((i) => !wellAt(i))!;
  const open = (n: number) => ({ type: 'well.open', at: { kind: 'map', slot: n } }) as const;

  it('gives treats and buttons, then rests for six hours', () => {
    const p = new Play();
    expect(p.refused(open(slot))).toBe('noOuting');
    p.outside();
    const [e] = only(p.run(open(slot)), 'well');
    expect(e!.walkBy).toBe(false);
    expect(e!.grants.filter((x) => x.type === 'item').length).toBeGreaterThanOrEqual(BALANCE.well.treats);
    const coins = e!.grants.find((x) => x.type === 'buttons')!;
    expect(coins).toMatchObject({ type: 'buttons' });
    expect(p.refused(open(slot))).toBe('notReady');
    p.run({ type: 'outing.end' });
    p.wait((BALANCE.well.cooldownMin - 1) * MINUTE).tick();
    expect(Object.keys(p.state.claims)).toEqual([`w:${slot}`]);
    p.wait(MINUTE).tick();
    expect(p.state.claims).toEqual({});
  });

  it('only opens where there is one', () => {
    const p = new Play().outside();
    for (const n of [dry, -1, 0.5, MAX_SLOTS, Number.NaN, Infinity]) expect(p.refused(open(n))).toBe('notFound');
    expect(p.refused({ type: 'well.open', at: { kind: 'walkby' } })).toBe('notFound');
  });

  it('comes to those who walk where there is no park', () => {
    const p = new Play().outside();
    p.walk(BALANCE.well.firstWalkWellM);
    expect(p.state.walkWell).not.toBeNull();
    p.run({ type: 'well.open', at: { kind: 'walkby' } });
    expect(p.state.walkWell).toBeNull();
    p.walk(BALANCE.well.walkWellEveryM);
    expect(p.events('walkwell.spawn')).toHaveLength(2);
    p.wait(BALANCE.well.walkWellMinutes * MINUTE).tick();
    expect(p.state.walkWell).toBeNull();
  });

  it('gives a seed now and then, never one that contains a legend', () => {
    const p = new Play().outside();
    let seeds = 0;
    for (let i = 0; i < 400; i++) {
      p.set((s) => void (s.claims = {}));
      const grants = only(p.run(open(slot)), 'well')[0]!.grants;
      seeds += grants.filter((x) => x.type === 'item' && x.id === 'seed-small').length;
    }
    expect(seeds / 400).toBeGreaterThan(BALANCE.well.seedChance * 0.5);
    expect(seeds / 400).toBeLessThan(BALANCE.well.seedChance * 1.7);
  });

  it('holds only keepsakes that somebody in this globe waits for', () => {
    const p = new Play().outside();
    const found = (realm: string): string[] => {
      const ids = new Set<string>();
      for (let i = 0; i < 400; i++) {
        p.set((s) => Object.assign(s, { claims: {}, realm }));
        for (const x of only(p.run(open(slot)), 'well')[0]!.grants) if (x.type === 'item') ids.add(x.id);
      }
      return [...ids].sort();
    };
    expect(found('meadow')).toContain('moon-button');
    const harbor = found('harbor');
    expect(harbor).not.toContain('moon-button');
    expect(harbor).toEqual(expect.arrayContaining(['fireflies', 'chime']));
  });
});

describe('the globe', () => {
  it('changes its neighbourhood at most three times a day', () => {
    const p = new Play();
    for (const flavour of [1, 2, 3]) p.run({ type: 'globe.place', flavour });
    p.run({ type: 'globe.place', flavour: 3 });
    expect(p.refused({ type: 'globe.place', flavour: 4 })).toBe('dailyCap');
    for (const flavour of [-1, 64, 1.5, Number.NaN])
      expect(p.refused({ type: 'globe.place', flavour })).toBe('invalid');
  });
});
