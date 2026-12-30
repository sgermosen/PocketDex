/** Saves from other places: a guest's phone, and older versions of the game. */
import { describe, expect, it } from 'vitest';
import type { PlayerState } from '../src/index.ts';
import {
  adoptGuest,
  BALANCE,
  canTrade,
  DAY,
  dayKey,
  execute,
  leaveAccount,
  migrate,
  newPlayer,
  SCHEMA_VERSION,
  xpToNext,
} from '../src/index.ts';
import { Play, WEDNESDAY } from './support/play.ts';
import { toy, toyRaw, toyWith } from './support/toy-content.ts';
import { brokenPromises } from './support/valid.ts';

const LIMIT = BALANCE.guestLimits;

/** Somebody who has played for some days without an account. */
function played(): Play {
  const p = new Play({ id: 'phone', profile: { ageBand: 'tween', locale: 'es' } }).has('apple', 4).has('seed-small', 2);
  p.outside(true);
  p.run({ type: 'pot.plant', pot: 1, item: 'seed-small' });
  p.walk(700);
  for (const id of ['play', 'kite', 'zap']) p.set((s) => void (s.light.current = 9)).help(id);
  p.run({ type: 'creature.rename', uid: p.state.buddy!, nickname: 'Bob' });
  p.run({ type: 'wardrobe.equip', slot: 'hat', id: 'hat-first' });
  p.run({ type: 'quest.claim', id: 'clear' });
  p.run({ type: 'outing.end' });
  p.toNextDay().tick();
  return p;
}
const adopt = (save: unknown, now?: number): PlayerState => adoptGuest(save as PlayerState, 'child', toy, now);

describe('moving a guest into a family account', () => {
  it('keeps everything that was reached', () => {
    const p = played();
    const old = p.state;
    const next = adopt(old, p.now);
    expect(next).toMatchObject({
      id: 'child',
      guest: false,
      level: old.level,
      xp: old.xp,
      wallet: old.wallet,
      bag: old.bag,
      realm: old.realm,
      charms: old.charms,
      flavour: old.flavour,
    });
    for (const key of [
      'profile',
      'safety',
      'trail',
      'stats',
      'album',
      'day',
      'wardrobe',
      'flags',
      'createdAt',
    ] as const)
      expect(next[key], key).toEqual(old[key]);
    // the legend that comes for a jar of the phone cannot be traded either
    const [jar] = old.quests.family;
    expect(next.quests).toEqual({ ...old.quests, family: [{ ...jar, bound: true }] });
    const look = (s: PlayerState) => Object.values(s.creatures).map(({ uid: _, bound: __, ...c }) => c);
    expect(look(next)).toEqual(look(old));
    expect(next.creatures[next.buddy!]!.nickname).toBe('Bob');
    expect(next.team.map((uid) => next.creatures[uid]!.speciesId)).toEqual(
      old.team.map((uid) => old.creatures[uid]!.speciesId),
    );
    expect(next.realms['meadow']!.stage).toBe(old.realms['meadow']!.stage);
    expect(next.realms['meadow']!.stages['m-clear']!.goals).toEqual(old.realms['meadow']!.stages['m-clear']!.goals);
    expect(next.pots[0]!.seed).toMatchObject({ speciesId: old.pots[0]!.seed!.speciesId, walked: 700, meters: 800 });
    expect(brokenPromises(next, toy, p.now)).toEqual([]);
  });

  it('goes on on the same day, without a second set of rewards', () => {
    const p = played();
    const next = adopt(p.state, p.now);
    const r = execute(next, { type: 'tick', activeMs: 0 }, p.ctx);
    expect(r.ok && r.events.filter((e) => e.type === 'day.new' || e.type === 'wallet' || e.type === 'item')).toEqual(
      [],
    );
  });

  it('binds everybody to the family: invented creatures can never be traded', () => {
    const next = adopt(played().state);
    expect(Object.values(next.creatures).every((c) => c.bound)).toBe(true);
    expect(next.pots[0]!.seed!.bound).toBe(true);
  });

  it('cuts off what nobody can have', () => {
    const p = played();
    p.set((s) => {
      s.level = 40;
      s.xp = 1e12;
      s.wallet = { buttons: 1e12, thread: 1e12 };
      s.light.current = 1e6;
      s.bag = { ride: 500, key: 500, apple: 1e9, fake: 5, __proto: 1 };
      s.wardrobe.owned = ['lantern-gold', 'hat-level', 'hat-shop', 'fake'];
      s.wardrobe.equipped = { lantern: 'lantern-gold', hat: 'hat-shop' };
      s.passDays = 900;
      s.realms['harbor'] = { unlocked: true, cleared: true, stage: 99, stages: {}, introSeen: true };
      s.creatures['x'] = { ...Object.values(s.creatures)[0]!, uid: 'x', speciesId: 'fake' };
      s.creatures['y'] = {
        ...Object.values(s.creatures)[0]!,
        uid: 'y',
        level: 999,
        love: 1e9,
        nickname: 'www.bad.example/x',
      };
      s.trails = [
        {
          id: 't',
          speciesId: 'meadow-legend',
          prismatic: true,
          size: 'big',
          ring: 2,
          metersLeft: 0,
          mistShare: 0.1,
          expiresAt: 1e15,
        },
      ];
      s.personal = [
        { ...stageGift('comet'), kind: 'stage' },
        { ...stageGift('meadow-legend'), kind: 'called' },
      ];
      s.safety = { ...s.safety, purchases: 'on', radiusM: 50_000, modes: { gps: true, steps: true, stroll: true } };
      s.pots = Array.from({ length: 50 }, (_, i) => ({
        id: i,
        seed: { speciesId: 'meadow-legend', pool: [], meters: 1, walked: 1, plantedAt: 1 },
      }));
      s.stats.meters = 1e300;
    });
    const next = adopt(p.state, p.now);
    expect(next.level).toBe(LIMIT.level);
    expect(next.xp).toBe(xpToNext(LIMIT.level) - 1);
    expect(next.wallet).toEqual({ buttons: LIMIT.buttons, thread: LIMIT.thread });
    expect(next.bag).toEqual({ ride: LIMIT.shortcutsEach, key: LIMIT.shortcutsEach, apple: LIMIT.itemEach });
    expect(next.wardrobe).toEqual({ owned: ['hat-first', 'hat-shop', 'hat-level'], equipped: { hat: 'hat-shop' } });
    expect(next.passDays).toBe(0);
    expect(next.realms['harbor']).toMatchObject({ unlocked: false, stage: 0, cleared: false });
    expect(Object.values(next.creatures).map((c) => c.speciesId)).not.toContain('fake');
    expect(Object.values(next.creatures).every((c) => !c.nickname?.includes('www'))).toBe(true);
    expect(next.trails).toEqual([]);
    expect(next.personal).toEqual([]);
    expect(next.safety).toMatchObject({ purchases: 'off', radiusM: BALANCE.reach.maxGlobeM, modes: { gps: false } });
    expect(next.pots).toHaveLength(BALANCE.garden.maxPots);
    expect(next.pots.every((x) => x.seed === null)).toBe(true);
    expect(brokenPromises(next, toy, p.now)).toEqual([]);
  });

  it('leaves nobody behind who is close to the player, when there are more friends than fit', () => {
    const p = new Play();
    p.set((s) => {
      s.creatures = {};
      const friend = (uid: string, more: Partial<PlayerState['creatures'][string]> = {}) =>
        void (s.creatures[uid] = {
          uid,
          speciesId: 'cozy',
          level: 1,
          love: 0,
          prismatic: false,
          size: 'normal',
          metAt: p.now,
          metRealm: 'meadow',
          origin: 'wild',
          buddyMeters: 0,
          sinceGlowUp: 0,
          ...more,
        });
      for (let i = 0; i < LIMIT.creatures; i++) friend(`old-${i}`, { love: i % 7 });
      friend('buddy', { nickname: 'Bob' });
      friend('team');
      friend('favourite', { favourite: true });
      friend('loved', { love: 100 });
      friend('strong', { love: 6, level: 5 });
      friend('stranger');
      s.buddy = 'buddy';
      s.team = ['team', 'buddy'];
    });
    const next = adopt(p.state, p.now);
    const friends = Object.values(next.creatures);
    expect(friends).toHaveLength(LIMIT.creatures);
    expect(next.creatures[next.buddy!]!.nickname).toBe('Bob');
    expect(next.team).toHaveLength(2);
    // in the order in which they were met
    expect(friends.slice(-5).map((c) => [c.nickname, c.favourite, c.love, c.level])).toEqual([
      ['Bob', undefined, 0, 1],
      [undefined, undefined, 0, 1],
      [undefined, true, 0, 1],
      [undefined, undefined, 100, 1],
      [undefined, undefined, 6, 5],
    ]);
  });

  it('a guardian that was cheered up keeps waiting, a freed one does not come again', () => {
    const p = played();
    const guardian = { ...stageGift('meadow-guardian'), kind: 'stage' as const, stageId: 'm-guardian', mistShare: 0.3 };
    p.set((s) => void (s.personal = [guardian, { ...guardian, id: 'again' }]));
    expect(adopt(p.state).personal).toMatchObject([
      { speciesId: 'meadow-guardian', stageId: 'm-guardian', mistShare: 0.3, prismatic: false },
    ]);
    p.friend('meadow-guardian');
    p.set((s) => void (s.personal = [guardian]));
    expect(adopt(p.state).personal).toEqual([]);
  });

  it('a guardian that somebody has written into a save can be met, but never traded', () => {
    const p = played();
    p.set((s) => void (s.personal = [{ ...stageGift('meadow-guardian'), kind: 'stage', stageId: 'm-guardian' }]));
    const family = new Play({ guest: false, now: p.now }).set((s) => void Object.assign(s, adopt(p.state, p.now)));
    const meet = () =>
      family.run({
        type: 'purify.start',
        from: { kind: 'personal', id: family.state.personal[0]!.id },
        mode: 'steps',
      });
    family.outside(true);
    meet();
    // also when they part once in between
    family.run({ type: 'purify.leave' });
    meet();
    family.soothe();
    const guardian = Object.values(family.state.creatures).find((c) => c.speciesId === 'meadow-guardian')!;
    expect(canTrade({ ...family.state, team: [] }, guardian)).toBe(false);
  });

  it('whoever slipped away is still as many metres ahead as before', () => {
    const p = played();
    p.outside(true);
    p.meet('comet', { size: 'big', ring: 2 });
    slipAway(p);
    p.walk(60);
    p.run({ type: 'outing.end' });
    const [old] = p.state.trails;
    expect(old).toMatchObject({ speciesId: 'comet', metersLeft: BALANCE.spawn.trailM - 60 });
    const next = adopt(p.state, p.now);
    expect(next.trails).toEqual([
      { ...old, id: next.trails[0]!.id, expiresAt: p.now + BALANCE.spawn.waitDays * DAY, bound: true },
    ]);
    const taken = [...Object.keys(next.creatures), ...next.seedBox.map((x) => x.id)].map((id) => id.slice(1));
    expect(taken).not.toContain(next.trails[0]!.id.slice(1));
    expect(brokenPromises(next, toy, p.now)).toEqual([]);
  });

  it('whoever already waits at the end of its trail comes along, somebody who only passes by does not', () => {
    const p = played();
    p.outside(true);
    p.meet('comet');
    slipAway(p);
    p.walk(BALANCE.spawn.trailM + 1);
    expect(p.state.trails).toEqual([]);
    expect(p.state.personal).toContainEqual(expect.objectContaining({ speciesId: 'comet', kind: 'trail' }));
    p.visitor('kite');
    const next = adopt(p.state, p.now);
    expect(next.trails).toMatchObject([{ speciesId: 'comet', metersLeft: 0 }]);
    expect(next.personal).toEqual([]);
  });

  it('the friend at the end of a trail can never be traded, also when it slips away once more', () => {
    const p = played();
    p.set((s) => void (s.trails = [track('comet', { metersLeft: 90 })]));
    const family = new Play({ guest: false, now: p.now }).set((s) => void Object.assign(s, adopt(p.state, p.now)));
    family.outside(true);
    const meet = () => {
      const { id } = family.state.personal.find((x) => x.kind === 'trail')!;
      family.run({ type: 'purify.start', from: { kind: 'personal', id }, mode: 'steps' });
    };
    family.walk(91);
    meet();
    slipAway(family);
    family.walk(BALANCE.spawn.trailM + 1);
    meet();
    family.run({ type: 'purify.leave' });
    meet();
    family.soothe();
    const comet = Object.values(family.state.creatures).find((c) => c.speciesId === 'comet')!;
    expect(comet.origin).toBe('trail');
    expect(canTrade({ ...family.state, team: [] }, comet)).toBe(false);
    // somebody who slips away in the family itself is as free as ever
    family.meet('kite');
    slipAway(family);
    expect(family.state.trails[0]).not.toHaveProperty('bound');
  });

  it('a made-up save with ninety trails gets nothing that nobody can have', () => {
    const p = played();
    const { maxTrails, legendTrailM, waitDays } = BALANCE.spawn;
    const brought = (...trails: unknown[]) => {
      const next = adopt(p.set((s) => void (s.trails = trails as typeof s.trails)).state, p.now);
      expect(brokenPromises(next, toy, p.now)).toEqual([]);
      return next.trails;
    };
    const everybody = toy.species.map((x) => track(x.id));
    const ninety = brought(...Array.from({ length: 90 }, (_, i) => everybody[i % everybody.length]));
    expect(ninety).toHaveLength(maxTrails);
    expect(new Set(ninety.map((t) => t.speciesId)).size).toBe(maxTrails);
    expect(new Set(ninety.map((t) => t.id)).size).toBe(maxTrails);

    expect(brought(track('comet', { metersLeft: 140 }), track('comet', { metersLeft: 20 }))).toMatchObject([
      { metersLeft: 20 },
    ]);
    const wrong = { prismatic: true, size: 'huge', ring: 9, mistShare: -1, expiresAt: 1e15 } as never;
    expect(brought(track('comet', { ...(wrong as object), metersLeft: -5 }))).toMatchObject([
      {
        prismatic: false,
        size: 'normal',
        ring: 2,
        metersLeft: 0,
        mistShare: BALANCE.purify.leaveMist,
        expiresAt: p.now + waitDays * DAY,
        bound: true,
      },
    ]);
    expect(brought(track('comet', { metersLeft: 1e9 }))[0]!.metersLeft).toBe(legendTrailM);
    expect(brought(track('fake'), track('meadow-guardian'), track('meadow-legend'), null, 5)).toEqual([]);
  });

  it('a legend walks ahead only of somebody whose globe is free', () => {
    const legends = (cleared: boolean) => {
      const p = played();
      p.set((s) => {
        s.trails = [track('meadow-legend', { metersLeft: 640 }), track('harbor-legend')];
        if (cleared) Object.assign(s.realms['meadow']!, { stage: 4, cleared: true });
      });
      return adopt(p.state, p.now).trails;
    };
    expect(legends(true)).toMatchObject([{ speciesId: 'meadow-legend', metersLeft: 640, bound: true }]);
    expect(legends(false)).toEqual([]);
  });

  it('somebody in the middle of a meeting is not forgotten when the phone was closed just then', () => {
    const p = played();
    p.outside(true);
    p.meet('comet', { size: 'big' });
    p.set((s) => void Object.assign(s.encounter!, { mist: 30, mistMax: 120 }));
    const next = adopt(p.state, p.now);
    expect(next.encounter).toBeNull();
    expect(next.trails).toMatchObject([
      { speciesId: 'comet', size: 'big', metersLeft: 0, mistShare: 0.25, bound: true },
    ]);
    const family = new Play({ guest: false, now: p.now }).set((s) => void Object.assign(s, next));
    family.outside(true).walk(1);
    expect(family.state.personal).toMatchObject([{ speciesId: 'comet', kind: 'trail', bound: true }]);

    // a guardian goes back to its place, and can be met without another Cheer-Off
    p.set((s) => {
      Object.assign(s.encounter!, { speciesId: 'meadow-guardian', kind: 'stage', stageId: 'm-guardian' });
    });
    expect(adopt(p.state, p.now)).toMatchObject({
      trails: [],
      personal: [{ speciesId: 'meadow-guardian', stageId: 'm-guardian', mistShare: 0.25, bound: true }],
    });
    // nobody becomes a legend by standing there
    p.set((s) => void Object.assign(s.encounter!, { speciesId: 'meadow-legend', kind: 'wild' }));
    expect(adopt(p.state, p.now)).toMatchObject({ trails: [], personal: [] });
  });

  it('the legend of a jar that was filled on the phone can never be traded, one of the family can', () => {
    const p = played();
    p.set((s) => {
      Object.assign(s.realms['meadow']!, { stage: 4, cleared: true });
      s.quests.family[0]!.progress = 2000;
    });
    const family = new Play({ guest: false, now: p.now }).set((s) => void Object.assign(s, adopt(p.state, p.now)));
    const claimed = new Play({ guest: false, now: p.now }).set((s) => void Object.assign(s, family.state));
    claimed.run({ type: 'quest.claim', id: 'family-walk' });
    expect(claimed.state.trails).toMatchObject([{ speciesId: 'meadow-legend', bound: true }]);
    claimed.outside(true).walk(BALANCE.spawn.legendTrailM + 1);
    const { id } = claimed.state.personal.find((x) => x.speciesId === 'meadow-legend')!;
    claimed.run({ type: 'purify.start', from: { kind: 'personal', id }, mode: 'steps' });
    claimed.soothe();
    const legend = Object.values(claimed.state.creatures).find((c) => c.speciesId === 'meadow-legend')!;
    expect(canTrade({ ...claimed.state, team: [] }, legend)).toBe(false);

    // also when the family is already further, and the jar is opened on the way
    family.run({ type: 'sys.family', number: 7, week: '2026-W43', others: 0 });
    expect(family.state.trails).toMatchObject([{ speciesId: 'meadow-legend', bound: true }]);
    expect(family.state.quests.family[0]).not.toHaveProperty('bound');
    family.set((s) => {
      s.trails = [];
      s.quests.family[0]!.progress = 2000;
    });
    family.run({ type: 'quest.claim', id: 'family-walk' });
    expect(family.state.trails).toMatchObject([{ speciesId: 'meadow-legend' }]);
    expect(family.state.trails[0]).not.toHaveProperty('bound');
  });

  it('the legend of a festival whose quests were done on the phone can never be traded', () => {
    const p = new Play({ now: '2026-12-24T12:00:00Z' }).outside();
    p.walk(300);
    p.set((s) => void (s.quests.events['winter:2026']!.find((q) => q.id === 'winter-last')!.progress = 2));
    const family = new Play({ guest: false, now: p.now }).set((s) => void Object.assign(s, adopt(p.state, p.now)));
    family.run({ type: 'quest.claim', id: 'winter-last' });
    expect(family.state.personal).toMatchObject([{ speciesId: 'winter-legend', kind: 'stage', bound: true }]);
  });

  it('keeps a walking goal that was fitted to the own legs, but a family has one goal for everybody', () => {
    const p = played();
    p.set((s) => {
      for (const q of [...s.quests.walk, ...s.quests.family])
        if (q.objective.kind === 'walk') q.objective = { kind: 'walk', meters: 600 };
    });
    const { walk, family } = adopt(p.state, p.now).quests;
    expect(walk.find((q) => q.id === 'walk')?.objective).toEqual({ kind: 'walk', meters: 600 });
    expect(family).toMatchObject([{ id: 'family-walk', objective: { kind: 'walk', meters: 2000 } }]);
  });

  it('brings no week that is still to come: the family would take it for the latest', () => {
    const p = played();
    const { familyWeek } = p.state.quests;
    const brought = (week: string, now = p.now) =>
      adopt(p.set((s) => void (s.quests.familyWeek = week)).state, now).quests.familyWeek;
    expect(brought('9999-W99')).toBe(familyWeek);
    expect(brought('2025-W07')).toBe('2025-W07');
    // Sunday evening in Greenwich is Monday in New Zealand
    const sunday = Date.parse('2026-10-18T19:00:00Z');
    expect(brought('2026-W43', sunday)).toBe('2026-W43');
    expect(brought('2026-W44', sunday)).toBe('2026-W43');
  });

  it('brings no day that is still to come, and none that the calendar does not know', () => {
    const brought = (dayKey: unknown, now: number) => {
      const p = played();
      p.set((s) => {
        Object.assign(s.day, { dayKey, meters: 700.5, purified: 2.9, talks: '3', outings: -1 });
        Object.assign(s.trail, { lastDay: dayKey });
      });
      const { day, trail } = adopt(p.state, now);
      expect(day).toMatchObject({ meters: 700.5, purified: 2, talks: 0, outings: 0 });
      expect(trail.lastDay).toBe(day.dayKey);
      return day.dayKey;
    };
    expect(brought('2026-10-14', WEDNESDAY)).toBe('2026-10-14');
    expect(brought('2026-08-01', WEDNESDAY)).toBe('2026-08-01');
    // it is Thursday already in New Zealand
    expect(brought('2026-10-15', WEDNESDAY)).toBe('2026-10-15');
    for (const day of ['2026-10-16', '2027-10-14', '9999-12-31', '2026-13-45', '2026-02-30', 20261014, null])
      expect(brought(day, WEDNESDAY), String(day)).toBe('');
  });

  it('brings what the rules have counted today, and no name that they never write', () => {
    const p = played();
    const counted = { campfire: 2, sofa: 1, 'globe.place': 1, 'offer:button-bag': 1, 'guest:kite': 1 };
    const invented = { '': 1, 'a\0b': 1, 'half \ud83d': 1, [`${'a'.repeat(79)}🦊`]: 1, ['a'.repeat(81)]: 1 };
    p.set((s) => void (s.day.uses = { ...invented, ...counted }));
    expect(adopt(p.state, p.now).day.uses).toEqual(counted);
  });

  it('takes the board of a running festival, never of an invented one', () => {
    const p = new Play({ now: '2026-12-24T12:00:00Z' }).outside();
    p.walk(300);
    const board = p.state.quests.events['winter:2026']!;
    p.set(
      (s) => void (s.quests.events = { 'winter:2026': board, 'winter:2099': board, 'spring:2026': board, __x: board }),
    );
    expect(Object.keys(adopt(p.state, p.now).quests.events)).toEqual(['winter:2026']);
  });

  it('survives any kind of rubbish', () => {
    const noText = { toString: 1, valueOf: 1 };
    const rubbish: unknown[] = [
      null,
      undefined,
      5,
      'save',
      [],
      {},
      { creatures: 7, realms: [], bag: 'x', quests: null },
      { creatures: { a: null }, album: { cozy: 5 }, personal: [null, 3] },
      { trails: 'x', encounter: [] },
      { trails: [null, 3, {}], encounter: { kind: 'stage', mist: 'x', mistMax: 0 } },
      // an id that cannot be turned into letters
      ...['trails', 'personal', 'creatures', 'pots', 'seedBox'].map((key) => ({
        [key]: [{ speciesId: noText, seed: { speciesId: noText } }],
      })),
      { creatures: { a: { speciesId: noText }, b: { speciesId: 'cozy', metRealm: noText, nickname: noText } } },
      { buddy: noText, team: [noText], realm: noText, encounter: { speciesId: noText } },
      { quests: { walk: [{ id: noText }] }, wardrobe: { equipped: { hat: noText } } },
    ];
    for (const save of rubbish) {
      const next = adopt(save, WEDNESDAY);
      expect(brokenPromises(next, toy, WEDNESDAY), JSON.stringify(save)).toEqual([]);
      expect(next).toMatchObject({ id: 'child', guest: false });
      expect(execute(next, { type: 'tick', activeMs: 0 }, { now: WEDNESDAY, tz: 0, content: toy }).ok).toBe(true);
    }
    const evil = JSON.parse('{"__proto__":{"level":99},"bag":{"__proto__":5,"constructor":3},"flags":{"__proto__":1}}');
    expect(adopt(evil, WEDNESDAY)).toMatchObject({ level: 1, bag: {}, flags: {} });
    expect(({} as Record<string, unknown>)['level']).toBeUndefined();
  });
});

const stageGift = (speciesId: string) => ({
  id: `g-${speciesId}`,
  speciesId,
  kind: 'stage' as const,
  ring: 2 as const,
  prismatic: true,
  size: 'big' as const,
  placeSeed: 1,
  bornAt: 0,
  expiresAt: 1e15,
});

const track = (
  speciesId: string,
  more: Partial<PlayerState['trails'][number]> = {},
): PlayerState['trails'][number] => ({
  id: `t-${speciesId}`,
  speciesId,
  prismatic: false,
  size: 'normal',
  ring: 1,
  metersLeft: 100,
  mistShare: 1,
  expiresAt: 1e15,
  ...more,
});

/** The meeting that is running ends with somebody who wanders off. */
function slipAway(p: Play): void {
  p.run({ type: 'purify.feeling', guess: p.state.encounter!.feelings[0]! });
  p.set((s) => void Object.assign(s.encounter!, { round: s.encounter!.rounds, mist: 500, mistMax: 500 }));
  p.run({ type: 'purify.round', charm: p.charm('soft')!, score: 0 });
}

describe('a phone that goes on without its account', () => {
  /** A child of a family, as the server knows it: with seeds until the day after tomorrow, and with what a family can have. */
  function member(): Play {
    const p = played();
    p.state = adopt(p.state, p.now);
    const day = (n: number): string => dayKey({ now: p.now + n * DAY, tz: 0 });
    p.run({ type: 'sys.seeds', seeds: { [day(-1)]: 1, [day(0)]: 2, [day(1)]: 3, [day(2)]: 4 } });
    p.run({ type: 'sys.grant', grants: [{ type: 'item', id: 'apple', qty: 2 }], reason: 'gift' });
    p.set((s) => void (s.safety = { ...s.safety, purchases: 'on', radiusM: 450, trading: 'off' }));
    return p;
  }

  it('keeps everybody and everything, and only what needs the account ends', () => {
    const { state } = member();
    const before = JSON.stringify(state);
    const next = leaveAccount(state, 'phone-2');
    const { id: _, guest: __, seeds: ___, safety, ...rest } = state;
    expect(next).toEqual({
      ...rest,
      id: 'phone-2',
      guest: true,
      seeds: {},
      safety: { ...safety, purchases: 'off' },
    });
    expect(Object.keys(next.creatures).length).toBeGreaterThan(2);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('has somebody to meet from the first moment on, and on every day after it', () => {
    const p = member();
    p.state = migrate(leaveAccount(p.state, 'phone-2'), toy);
    p.tick();
    const today = dayKey(p.ctx);
    expect(p.state.seeds[today]).toBeDefined();
    // not those of the family any more
    expect(p.state.seeds[today]).not.toBe(2);
    for (let day = 0; day < 5; day++) {
      p.toNextDay().tick();
      expect(p.state.seeds[dayKey(p.ctx)], dayKey(p.ctx)).toBeDefined();
    }
    expect(brokenPromises(p.state, toy, p.now)).toEqual([]);
  });

  it('walks by its steps when the live map was the only way that was left', () => {
    const p = member();
    const ways = (modes: PlayerState['safety']['modes']) =>
      leaveAccount({ ...p.state, safety: { ...p.state.safety, modes } }, 'x').safety.modes;
    expect(ways({ gps: true, steps: false, stroll: false })).toEqual({ gps: false, steps: true, stroll: false });
    expect(ways({ gps: true, steps: false, stroll: true })).toEqual({ gps: false, steps: false, stroll: true });
    expect(ways({ gps: true, steps: true, stroll: false })).toEqual({ gps: false, steps: true, stroll: false });
  });

  it('can move into an account again with all of it', () => {
    const p = member();
    const names = (s: PlayerState): string[] => Object.values(s.creatures).map((c) => c.speciesId);
    p.state = leaveAccount(p.state, 'phone-2');
    p.tick();
    const back = adoptGuest(p.state, 'child-2', toy, p.now);
    expect(back).toMatchObject({ id: 'child-2', guest: false, level: p.state.level, bag: p.state.bag });
    expect(names(back)).toEqual(names(p.state));
    expect(Object.values(back.creatures).every((c) => c.bound)).toBe(true);
    expect(back.stats).toEqual(p.state.stats);
    expect(brokenPromises(back, toy, p.now)).toEqual([]);
  });
});

describe('an older save', () => {
  it('gets what is new and loses nothing', () => {
    const p = played();
    const old = JSON.parse(JSON.stringify(p.state)) as Record<string, unknown>;
    for (const field of ['trail', 'finder', 'trails']) delete old[field];
    for (const [part, field] of [
      ['stats', 'gifts'],
      ['safety', 'gentle'],
      ['realms', 'harbor'],
      ['quests', 'events'],
    ] as const)
      delete (old[part] as Record<string, unknown>)[field];
    old['schema'] = 0;
    const next = migrate(old as unknown as PlayerState, toy);
    expect(next.schema).toBe(SCHEMA_VERSION);
    expect(next).toMatchObject({
      trail: { outings: 0 },
      finder: null,
      trails: [],
      stats: { gifts: 0, meters: 700 },
      safety: { gentle: false },
      quests: { events: {} },
    });
    expect(next.realms['harbor']).toMatchObject({ unlocked: false, stage: 0 });
    for (const key of ['creatures', 'album', 'wallet', 'bag', 'level', 'xp', 'wardrobe', 'profile', 'flags'] as const)
      expect(next[key], key).toEqual(p.state[key]);
    expect(brokenPromises(next, toy, p.now)).toEqual([]);
  });

  it('is left alone when it is current, and the original is never changed', () => {
    const p = played();
    const before = JSON.stringify(p.state);
    expect(migrate(p.state, toy)).toEqual(p.state);
    expect(JSON.stringify(p.state)).toBe(before);
  });

  it('opens a new globe for somebody who has already freed the one before', () => {
    const onlyMeadow = toyWith({}, { realms: toyRaw.realms.filter((r) => r.id === 'meadow') });
    const save = newPlayer(onlyMeadow, { id: 'a', now: WEDNESDAY });
    save.realms['meadow'] = { unlocked: true, stage: 4, cleared: true, stages: {}, introSeen: true };
    expect(migrate(save, toy).realms['harbor']).toMatchObject({ unlocked: true, stage: 0 });
  });

  it('forgets creatures of the map that do not exist any more, never a friend', () => {
    const p = played();
    p.set((s) => {
      s.personal = [stageGift('gone')];
      s.trails = [
        {
          id: 't',
          speciesId: 'gone',
          prismatic: false,
          size: 'big',
          ring: 2,
          metersLeft: 0,
          mistShare: 1,
          expiresAt: 1e15,
        },
      ];
      s.realm = 'gone';
      s.creatures['old'] = { ...Object.values(s.creatures)[0]!, uid: 'old', speciesId: 'gone' };
      s.album['gone'] = { seen: 1, purified: 1, prismatic: 0 };
    });
    const next = migrate(p.state, toy);
    expect(next).toMatchObject({ personal: [], trails: [], realm: 'meadow' });
    expect(next.creatures['old']).toBeDefined();
    // and life goes on with somebody whom the album does not know
    let state = next;
    const ctx = { now: p.now + DAY, tz: 0, content: toy };
    for (const cmd of [
      { type: 'tick', activeMs: 0 },
      { type: 'creature.team', uids: ['old'] },
      { type: 'creature.buddy', uid: 'old' },
      { type: 'outing.start', together: false },
      { type: 'walk', meters: 500, ms: 400_000, mode: 'steps', ring: 0 },
    ] as const) {
      const r = execute(state, cmd as never, ctx);
      expect(r, cmd.type).toMatchObject({ ok: true });
      if (r.ok) state = r.state;
    }
  });
});
