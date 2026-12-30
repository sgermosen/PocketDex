import { describe, expect, it } from 'vitest';
import type { Rarity, Species } from '../src/index.ts';
import {
  BALANCE,
  charmEffect,
  HELPERS,
  MINUTE,
  MOODS,
  RARITIES,
  spawnWindow,
  wildAt,
  windowEnd,
} from '../src/index.ts';
import { only, Play } from './support/play.ts';
import { toy, toyWith } from './support/toy-content.ts';

const P = BALANCE.purify;
const BY_RARITY: Record<Rarity, string> = {
  common: 'cozy',
  uncommon: 'pond',
  rare: 'kite',
  epic: 'comet',
  legendary: 'meadow-legend',
};
const outside = (profile = {}) => new Play({ profile }).outside();

describe('meeting somebody', () => {
  it('costs Light by rarity, and only once', () => {
    for (const rarity of RARITIES) {
      const p = outside();
      const before = p.state.light.current;
      p.meet(BY_RARITY[rarity]);
      expect(before - p.state.light.current).toBe(BALANCE.light.cost[rarity]);
      p.run({ type: 'purify.leave' });
      const paid = p.state.light.current;
      p.run({ type: 'purify.start', from: { kind: 'personal', id: p.state.personal[0]!.id }, mode: 'steps' });
      expect(p.state.light.current).toBe(paid);
    }
  });

  it('needs an outing, daylight and Light', () => {
    const p = new Play();
    p.run({ type: 'starter.choose', speciesId: 'cozy' });
    const start = { type: 'purify.start', mode: 'steps', from: { kind: 'personal', id: p.visitor('play') } } as const;
    expect(p.refused(start)).toBe('noOuting');
    p.outside();
    expect(p.refused({ ...start, from: { kind: 'personal', id: 'nobody' } })).toBe('notFound');
    p.set((s) => void (s.light.current = 0));
    expect(p.refused(start)).toBe('notEnoughLight');
    p.set((s) => void (s.light.current = 5));
    p.set((s) => void (s.outing!.sunset = true));
    expect(p.refused(start)).toBe('sleepy');
  });

  it('leaves the one before right here, with the cleared Mist still gone', () => {
    const p = outside();
    p.meet('kite');
    p.run({ type: 'purify.feeling', guess: toy.speciesById.get('kite')!.mood });
    p.run({ type: 'purify.round', charm: p.charm('soft')!, score: 0.5 });
    const { mist, mistMax } = p.state.encounter!;
    const light = p.state.light.current;
    p.meet('cozy');
    expect(p.state.encounter!.speciesId).toBe('cozy');
    expect(p.state.personal).toMatchObject([
      { speciesId: 'kite', kind: 'trail', mistShare: Math.max(P.leaveMist, mist / mistMax) },
    ]);
    // it is the same one as before, and was paid for already
    const [back] = p.state.personal;
    p.run({ type: 'purify.start', from: { kind: 'personal', id: back!.id }, mode: 'steps' });
    expect(p.state.encounter!.speciesId).toBe('kite');
    expect(p.state.light.current).toBe(light - BALANCE.light.cost.common);
    expect(p.state.personal.map((x) => x.speciesId)).toEqual(['cozy']);
  });

  it('shows the right feeling among the choices and a soft spot in every round', () => {
    for (const rarity of RARITIES) {
      for (const helper of HELPERS) {
        const p = outside({ helper });
        p.set((s) => void (s.light.current = 10));
        p.meet(BY_RARITY[rarity]);
        const e = p.state.encounter!;
        expect(e.feelings).toHaveLength(P.feelingChoices);
        expect(new Set(e.feelings).size).toBe(P.feelingChoices);
        expect(e.feelings).toContain(toy.speciesById.get(e.speciesId)!.mood);
        for (let i = 0; i < 3 && p.state.encounter; i++) {
          const charms = p.state.encounter.charms;
          expect(new Set(charms).size).toBe(P.helper[helper].charms);
          expect(p.charm('soft')).toBeDefined();
          if (p.state.encounter.phase === 'feel') p.run({ type: 'purify.feeling', guess: e.feelings[0]! });
          if (p.state.encounter?.phase === 'soothe')
            p.run({ type: 'purify.round', charm: p.charm('plain') ?? p.charm('soft')!, score: 0 });
        }
      }
    }
  });

  it('gives explorers both soft spots to choose from', () => {
    const p = outside({ helper: 'explorer' });
    p.meet('cozy');
    expect(p.state.encounter!.charms.filter((c) => charmEffect(c, 'cozy') === 'soft')).toHaveLength(2);
  });

  it('meets a wild one only in its cell, its half hour and once', () => {
    const p = outside();
    const window = spawnWindow(p.now);
    const slots = Array.from({ length: 300 }, (_, slot) => slot);
    const lived = slots.filter((slot) => wildAt(toy, p.state, 0, slot, window, 0));
    const empty = slots.find((slot) => !wildAt(toy, p.state, 0, slot, window, 0))!;
    const at = (slot: number, w = window) =>
      ({ type: 'purify.start', from: { kind: 'wild', slot, window: w, ring: 0 }, mode: 'steps' }) as const;
    expect(lived.length).toBeGreaterThan(80);
    expect(p.refused(at(empty))).toBe('notFound');
    expect(p.refused(at(lived[0]!, window + 1))).toBe('notFound');
    p.run(at(lived[0]!));
    expect(p.state.encounter!.speciesId).toBe(wildAt(toy, p.state, 0, lived[0]!, window, 0)!.speciesId);
    p.soothe();
    expect(p.refused(at(lived[0]!))).toBe('alreadyClaimed');

    // the half hour is over: two minutes of grace for a creature that was still on the screen
    p.now = windowEnd(window) + MINUTE;
    p.run(at(lived[1]!));
    p.soothe();
    p.wait(2 * MINUTE);
    expect(p.refused(at(lived[2]!))).toBe('notFound');
  });
});

describe('what does it feel?', () => {
  it('makes the Mist smaller when the first guess is right, and punishes nothing', () => {
    const right = outside();
    right.meet('kite');
    const { mood } = toy.speciesById.get('kite')!;
    const full = right.state.encounter!.mist;
    right.run({ type: 'purify.feeling', guess: mood });
    expect(right.state.encounter).toMatchObject({ mist: full - P.feelingPower, phase: 'soothe', feeling: 'right' });

    const wrong = outside();
    wrong.meet('kite');
    const other = wrong.state.encounter!.feelings.find((f) => f !== mood)!;
    const [event] = only(wrong.run({ type: 'purify.feeling', guess: other }), 'encounter.feeling');
    expect(event).toMatchObject({ right: false, mood });
    expect(wrong.state.encounter).toMatchObject({ mist: full, phase: 'soothe', feeling: 'helped' });
    expect(wrong.state.stats).toMatchObject({ feelingsAsked: 1, feelingsRight: 0 });
  });

  it('comes first, once, and only with a face that is on the table', () => {
    const p = outside();
    expect(p.refused({ type: 'purify.feeling', guess: 'shy' })).toBe('noEncounter');
    p.meet('cozy');
    expect(p.refused({ type: 'purify.round', charm: p.charm('soft')!, score: 1 })).toBe('notReady');
    expect(p.refused({ type: 'purify.feeling', guess: 'hungry' as 'shy' })).toBe('invalid');
    p.run({ type: 'purify.feeling', guess: p.state.encounter!.feelings[0]! });
    expect(p.refused({ type: 'purify.feeling', guess: p.state.encounter!.feelings[0]! })).toBe('notReady');
  });
});

describe('soothing', () => {
  /** Mist that one round clears for a legend (dream: needs cozy and tune, grumbles at play). */
  const round = (
    effect: 'soft' | 'plain' | 'prickly',
    score: number,
    prepare: (p: Play) => void = () => {},
    treat?: string,
  ) => {
    const p = outside({ helper: 'explorer' });
    p.run({ type: 'creature.buddy', uid: null });
    prepare(p);
    p.set((s) => void (s.light.current = 10));
    p.meet('meadow-legend');
    p.run({ type: 'purify.feeling', guess: p.state.encounter!.feelings[0]! });
    p.set((s) => void (s.encounter!.charms = ['cozy', 'tune', 'play', 'zap', 'frost']));
    const before = p.state.encounter!.mist;
    const [event] = only(
      p.run({ type: 'purify.round', charm: p.charm(effect)!, score, ...(treat ? { treat } : {}) }),
      'encounter.round',
    );
    return { cleared: before - event!.mist, event: event!, p };
  };
  const level = P.charmPower + P.perKeeperLevel;

  it('follows the formula of the design document', () => {
    expect(round('soft', 1).cleared).toBeCloseTo(level * 2 + P.gamePower, 0);
    expect(round('plain', 0.5).cleared).toBeCloseTo(level + P.gamePower / 2, 0);
    expect(round('prickly', 0.5).cleared).toBeCloseTo(level / 2 + P.gamePower / 2, 0);
  });

  it('never gives nothing for the game, however it went', () => {
    expect(round('plain', 0).cleared).toBeCloseTo(level + P.gamePower * P.minGameScore, 0);
  });

  it('welcomes treats, the favourite one most', () => {
    const plain = round('plain', 0.5).cleared;
    const berry = round('plain', 0.5, (p) => p.has('berry'), 'berry');
    const apple = round('plain', 0.5, (p) => p.has('apple'), 'apple');
    expect(berry.cleared - plain).toBeCloseTo(P.treatPower, 0);
    expect(apple.cleared - plain).toBeCloseTo(P.favouriteTreatPower, 0);
    expect(berry.event).toMatchObject({ byTreat: P.treatPower, favouriteTreat: false });
    expect(apple.event.favouriteTreat).toBe(true);
    expect(apple.p.state.bag['apple']).toBeUndefined();
  });

  it('counts practice and a buddy whose element is needed', () => {
    const plain = round('plain', 0.5).cleared;
    const buddy = round('plain', 0.5, (p) => p.run({ type: 'creature.buddy', uid: p.friend('tune') })).cleared;
    expect(buddy - plain).toBeCloseTo(P.buddyPower, 0);
    const trained = round('soft', 0.5, (p) =>
      p.set((s) => void Object.keys(s.charms).forEach((e) => (s.charms[e as 'cozy'] = 30))),
    ).cleared;
    expect(trained - round('soft', 0.5).cleared).toBeCloseTo(2 * P.perMasteryLevel * 2, 0);
  });

  it('refuses charms, treats and scores that are not on the table', () => {
    const p = outside().has('chime');
    p.meet('comet');
    p.run({ type: 'purify.feeling', guess: p.state.encounter!.feelings[0]! });
    const absent = toy.species.map((s) => s.element).find((e) => !p.state.encounter!.charms.includes(e))!;
    const charm = p.charm('soft')!;
    expect(p.refused({ type: 'purify.round', charm: absent, score: 1 })).toBe('invalid');
    expect(p.refused({ type: 'purify.round', charm, score: Number.NaN })).toBe('invalid');
    expect(p.refused({ type: 'purify.round', charm, score: 1, treat: 'chime' })).toBe('invalid');
    expect(p.refused({ type: 'purify.round', charm, score: 1, treat: 'apple' })).toBe('notEnoughItems');
    expect(p.refused({ type: 'purify.round', charm, score: 1, treat: 'gold' })).toBe('notFound');
    const { mist } = p.state.encounter!;
    p.run({ type: 'purify.round', charm, score: 1000 });
    expect(mist - p.state.encounter!.mist).toBeLessThan((level + 3) * 2 + P.gamePower + 1);
  });
});

/** The same world, in which one creature is a little different. */
const worldWith = (id: string, more: Partial<Species>) =>
  toyWith({}, { species: toy.species.map((s) => (s.id === id ? { ...s, ...more } : s)) });

describe('the soft spot that only one has', () => {
  // cozy needs sweet and frost, and grumbles at splash
  const softSpot = { needs: 'zap', because: 'It has a little lamp inside.' } as const;
  const world = worldWith('cozy', { softSpot });
  const tables = (content: typeof toy, helper: (typeof HELPERS)[number]) =>
    Array.from({ length: 80 }, (_, i) => {
      const p = new Play({ content, id: `player-${i}`, profile: { helper } }).outside();
      p.meet('cozy');
      return p.state.encounter!.charms;
    });
  const softs = (table: string[]) => table.filter((c) => c === 'zap' || c === 'sweet' || c === 'frost');

  it.each(HELPERS)('lies on the table of %s in place of another one, so finding one is as easy as before', (helper) => {
    const { charms } = P.helper[helper];
    const own = tables(world, helper);
    for (const table of own) {
      expect(new Set(table).size).toBe(charms);
      expect(softs(table)).toHaveLength(charms > 3 ? 2 : 1);
    }
    const share = own.filter((table) => table.includes('zap')).length / own.length;
    // whoever sees more than three always finds it, the others about every second time
    if (charms > 3) expect(share).toBe(1);
    else expect(Math.abs(share - 0.5)).toBeLessThan(0.2);
    // and the two of the element are still met as well
    expect(new Set(own.flatMap(softs))).toEqual(new Set(['zap', 'sweet', 'frost']));
  });

  it.each(HELPERS)('changes nothing for %s in front of somebody who has none', (helper) => {
    const others = worldWith('kite', { softSpot });
    expect(tables(others, helper)).toEqual(tables(toy, helper));
  });

  const clear = (content: typeof toy, prepare: (p: Play) => void = () => {}) => {
    const p = new Play({ content }).outside();
    p.run({ type: 'creature.buddy', uid: null });
    prepare(p);
    p.meet('cozy');
    p.run({ type: 'purify.feeling', guess: p.state.encounter!.feelings[0]! });
    p.set((s) => {
      s.encounter!.charms = ['zap', 'splash', 'bloom'];
      s.encounter!.mist = 500;
    });
    const [event] = only(p.run({ type: 'purify.round', charm: 'zap', score: 0.5 }), 'encounter.round');
    return { event: event!, p };
  };

  it('doubles what the charm does, and counts as a soft spot that was found', () => {
    const [plain, own] = [clear(toy), clear(world)];
    expect(plain.event.effect).toBe('plain');
    expect(own.event.effect).toBe('soft');
    // both are rounded for the eye
    expect(Math.abs(own.event.byCharm - plain.event.byCharm * 2)).toBeLessThanOrEqual(1);
    expect(own.event.byGame).toBe(plain.event.byGame);
    expect(own.p.state.stats.softSpots).toBe(1);
    expect(own.p.state.encounter!.softHits).toBe(1);
  });

  it('is also what a buddy can bring along', () => {
    const buddy = (p: Play) => void p.run({ type: 'creature.buddy', uid: p.friend('zap') });
    expect(clear(world, buddy).event.byCharm - clear(world).event.byCharm).toBe(P.buddyPower);
    expect(clear(toy, buddy).event.byCharm).toBe(clear(toy).event.byCharm);
  });

  it('comes with an update in the middle of a meeting, and the meeting can still be finished', () => {
    const p = outside();
    p.meet('cozy');
    const { feelings } = p.state.encounter!;
    const mood = MOODS.find((one) => !feelings.includes(one))!;
    p.content = worldWith('cozy', { softSpot, mood, seal: 'infinity' });
    expect(p.refused({ type: 'purify.feeling', guess: MOODS.find((m) => m !== mood && !feelings.includes(m))! })).toBe(
      'invalid',
    );
    p.soothe();
    expect(p.state.encounter).toBeNull();
    expect(p.state.stats.feelingsRight).toBe(1);
    expect(p.state.album['cozy']!.purified).toBeGreaterThan(0);
  });
});

describe('nobody is lost for good', () => {
  it.each(RARITIES.flatMap((r) => HELPERS.map((h) => [r, h] as const)))(
    'a %s one comes back for helper mode %s, with the cleared Mist still gone',
    (rarity, helper) => {
      const p = outside({ helper });
      p.set((s) => {
        s.light.current = 20;
        s.stats.meters = 1;
      });
      p.meet(BY_RARITY[rarity]);
      const { mistMax, rounds } = p.state.encounter!;
      expect(mistMax).toBe(Math.round(P.mist[rarity] * P.helper[helper].mist));
      expect(rounds).toBe(P.rounds[rarity]);
      const known = p.state.album[BY_RARITY[rarity]]!.purified;
      let tries = 0;
      let mist = mistMax;
      // the clumsiest child: never the right feeling, never the soft spot if there is another, never a good game
      while (!p.log.some((e) => e.type === 'encounter.ready')) {
        expect(++tries).toBeLessThan(12);
        if (!p.state.encounter) {
          const [trail] = p.state.trails;
          expect(trail).toMatchObject({ speciesId: BY_RARITY[rarity], metersLeft: BALANCE.spawn.trailM });
          p.walk(BALANCE.spawn.trailM + 1);
          const back = p.state.personal.find((x) => x.kind === 'trail')!;
          expect(back.speciesId).toBe(BY_RARITY[rarity]);
          const light = p.state.light.current;
          p.run({ type: 'purify.start', from: { kind: 'personal', id: back.id }, mode: 'steps' });
          expect(p.state.light.current).toBe(light);
          expect(Math.abs(p.state.encounter!.mist - mist)).toBeLessThanOrEqual(1);
        }
        const { mood } = toy.speciesById.get(BY_RARITY[rarity])!;
        const wrong = p.state.encounter!.feelings.find((f) => f !== mood)!;
        p.run({ type: 'purify.feeling', guess: wrong });
        while (p.state.encounter?.phase === 'soothe') {
          const charm = p.charm('prickly') ?? p.charm('plain') ?? p.charm('soft')!;
          const [e] = only(p.run({ type: 'purify.round', charm, score: 0 }), 'encounter.round');
          expect(e!.mist).toBeLessThan(mist);
          mist = e!.mist;
        }
      }
      p.run({ type: 'purify.seal', quality: 0 });
      expect(p.state.album[BY_RARITY[rarity]]!.purified).toBe(known + 1);
    },
  );

  it('one that feels understood needs one round when it is common, at most three when it is a legend', () => {
    for (const [rarity, most] of [
      ['common', 1],
      ['uncommon', 2],
      ['rare', 2],
      ['epic', 2],
      ['legendary', 3],
    ] as const) {
      const p = outside();
      p.set((s) => void (s.light.current = 10));
      p.meet(BY_RARITY[rarity]);
      const rounds = only(p.soothe({ score: 0.6 }), 'encounter.round').length;
      expect(rounds, rarity).toBeLessThanOrEqual(most);
    }
  });

  it('leaving early costs nothing: it waits right there', () => {
    const p = outside();
    p.meet('comet');
    p.run({ type: 'purify.feeling', guess: toy.speciesById.get('comet')!.mood });
    p.run({ type: 'purify.round', charm: p.charm('soft')!, score: 0.5 });
    const { mist, mistMax } = p.state.encounter!;
    p.run({ type: 'purify.leave' });
    expect(p.state.personal).toHaveLength(1);
    expect(p.state.personal[0]!.mistShare).toBeCloseTo(mist / mistMax);
    p.wait(40 * 24 * 60 * MINUTE).tick();
    expect(p.state.personal).toHaveLength(1);
    expect(p.refused({ type: 'purify.leave' })).toBe('noEncounter');
  });

  it('remembers more trails than a clumsy afternoon can make, and forgets the commonest first', () => {
    const p = outside();
    p.set((s) => {
      s.light.current = 20;
      s.nextWalkBy = 1e9;
    });
    const slip = (id: string) => {
      p.meet(id, { mistShare: 1 });
      p.run({ type: 'purify.feeling', guess: p.state.encounter!.feelings[0]! });
      p.set((s) => {
        s.encounter!.round = s.encounter!.rounds;
        s.encounter!.mist = 500;
        s.encounter!.mistMax = 500;
        s.light.current = 20;
      });
      p.run({ type: 'purify.round', charm: p.charm('soft')!, score: 0 });
    };
    slip('comet');
    for (let i = 0; i < BALANCE.spawn.maxTrails; i++) slip('cozy');
    expect(p.state.trails).toHaveLength(BALANCE.spawn.maxTrails);
    expect(p.state.trails[0]!.speciesId).toBe('comet');
    // and they all come back, a few at a time, as soon as there is room
    p.walk(BALANCE.spawn.trailM + 1);
    expect(p.state.personal).toHaveLength(BALANCE.spawn.maxWaiting);
    expect(p.state.trails).toHaveLength(BALANCE.spawn.maxTrails - BALANCE.spawn.maxWaiting);
    while (p.state.personal.length) {
      p.set((s) => void (s.light.current = 20));
      p.run({ type: 'purify.start', from: { kind: 'personal', id: p.state.personal[0]!.id }, mode: 'steps' });
      p.set((s) => void (s.encounter!.mist = 1));
      p.soothe();
      p.walk(1);
    }
    expect(p.state.trails).toHaveLength(0);
    expect(p.state.album['cozy']!.purified).toBe(1 + BALANCE.spawn.maxTrails - 1);
  });
});

describe('the ribbon', () => {
  const ready = () => {
    const p = outside();
    p.meet('kite');
    const mood = toy.speciesById.get('kite')!.mood;
    p.run({ type: 'purify.feeling', guess: mood });
    while (p.state.encounter!.phase === 'soothe') p.run({ type: 'purify.round', charm: p.charm('soft')!, score: 1 });
    return p;
  };

  it('gives the same for a wobbly one and a perfect one', () => {
    const wobbly = ready();
    const perfect = ready();
    const a = wobbly.run({ type: 'purify.seal', quality: 0 });
    const b = perfect.run({ type: 'purify.seal', quality: 1 });
    expect(only(a, 'purified')[0]!.grade).toBe('nice');
    expect(only(b, 'purified')[0]!.grade).toBe('perfect');
    const { grade: _a, ...factsA } = only(a, 'purified')[0]!;
    const { grade: _b, ...factsB } = only(b, 'purified')[0]!;
    expect(factsA).toEqual(factsB);
    expect(wobbly.state).toEqual(perfect.state);
  });

  it('brings a new friend, a page, coins and experience', () => {
    const p = ready();
    const earned = only(p.run({ type: 'purify.seal', quality: 0.5 }), 'wallet').filter((e) => e.reason === 'purify');
    const { purifyButtons, purifyThread, newPageButtons } = BALANCE.reward;
    expect(earned.map((e) => [e.currency, e.amount])).toEqual([
      ['buttons', purifyButtons.rare + newPageButtons],
      ['thread', purifyThread.rare],
    ]);
    expect(p.state.album['kite']).toMatchObject({ seen: 1, purified: 1, firstAt: p.now });
    const friend = Object.values(p.state.creatures).find((c) => c.speciesId === 'kite')!;
    expect(friend).toMatchObject({ level: 1, origin: 'walkby', metRealm: 'meadow' });
    expect(friend.love).toBeGreaterThan(0);
    expect(friend.bound).toBeUndefined();
    expect(p.state.outing).toMatchObject({ purified: ['kite'], newPages: 1 });
    expect(p.state.encounter).toBeNull();
    expect(p.refused({ type: 'purify.seal', quality: 1 })).toBe('noEncounter');
  });

  it('drawn by two is a thing done together', () => {
    const p = ready();
    const together = p.state.stats.together;
    p.run({ type: 'purify.seal', quality: 0.5, duet: true });
    expect(p.state.stats).toMatchObject({ duets: 1, together: together + 1 });
    expect(p.events('together').at(-1)!.what).toBe('duet');
  });

  it('can still be tied after sunset', () => {
    const p = ready();
    p.set((s) => void (s.outing!.sunset = true));
    p.run({ type: 'purify.seal', quality: 0.5 });
    expect(p.state.album['kite']!.purified).toBe(1);
  });
});

describe('on the sofa', () => {
  it('six visitors a day, unless the child cannot walk much', () => {
    const p = outside();
    const sofa = (q: Play) =>
      ({ type: 'purify.start', from: { kind: 'personal', id: q.visitor('cozy') }, mode: 'stroll' }) as const;
    for (let i = 0; i < BALANCE.limits.strollPurifyPerDay; i++) {
      p.set((s) => void (s.light.current = 10));
      p.run(sofa(p));
      p.soothe();
    }
    expect(p.refused(sofa(p))).toBe('strollCap');
    p.asParent({ type: 'safety.update', patch: { gentle: true } });
    p.run(sofa(p));
  });

  it('whoever the joystick has reached is one of the six, also when the child changes over for the hello', () => {
    const p = outside();
    const hello = () =>
      ({ type: 'purify.start', from: { kind: 'personal', id: p.visitor('cozy') }, mode: 'steps' }) as const;
    for (let i = 0; i < BALANCE.limits.strollPurifyPerDay; i++) {
      p.set((s) => void (s.light.current = 10));
      p.walk(50, { mode: 'stroll' });
      p.run(hello());
      p.soothe();
    }
    p.walk(50, { mode: 'stroll' });
    expect(p.refused(hello())).toBe('strollCap');
    // a few real steps, and everybody is there again
    p.walk(10);
    p.run(hello());
    expect(p.state.day.strollPurified).toBe(BALANCE.limits.strollPurifyPerDay);
  });
});
