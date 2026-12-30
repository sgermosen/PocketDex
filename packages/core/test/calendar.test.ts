import { describe, expect, it } from 'vitest';
import type { EventDef, Grant } from '../src/index.ts';
import {
  activeEvents,
  BALANCE,
  DAY,
  dayKey,
  daypart,
  daysBetween,
  eventRun,
  HOUR,
  inDailyWindow,
  inYearlyWindow,
  isClock,
  isDayKey,
  isEventActive,
  MINUTE,
  nextEvent,
  questDone,
  weekKey,
  weekOf,
  wellAt,
} from '../src/index.ts';
import { only, Play, WEDNESDAY } from './support/play.ts';
import { toy, toyRaw, toyWith } from './support/toy-content.ts';

const at = (iso: string, tz = 0) => ({ now: Date.parse(iso), tz });
/** Kiritimati, Kathmandu, London, Newfoundland, New York in winter, Baker Island. */
const ZONES = [840, 345, 0, -210, -300, -720];

describe('the clock', () => {
  it('knows the local day everywhere', () => {
    expect(dayKey(at('2026-12-31T23:30:00Z', 60))).toBe('2027-01-01');
    expect(dayKey(at('2027-01-01T04:59:00Z', -300))).toBe('2026-12-31');
    expect(dayKey(at('2026-10-14T10:00:00Z', 840))).toBe('2026-10-15');
    expect(dayKey(at('2026-10-14T11:59:00Z', -720))).toBe('2026-10-13');
    expect(dayKey(at('2028-02-29T12:00:00Z'))).toBe('2028-02-29');
  });

  it('counts ISO weeks across New Year', () => {
    expect(weekOf('2026-12-27')).toBe('2026-W52');
    expect(weekOf('2026-12-28')).toBe('2026-W53');
    expect(weekOf('2027-01-03')).toBe('2026-W53');
    expect(weekOf('2027-01-04')).toBe('2027-W01');
    expect(weekOf('2024-12-30')).toBe('2025-W01');
    expect(weekOf('2023-01-01')).toBe('2022-W52');
    expect(weekKey(at('2027-01-03T23:30:00Z', 60))).toBe('2027-W01');
    // every week has seven days and nobody is skipped in twelve years
    const weeks: string[] = [];
    for (let d = Date.parse('2024-01-01T00:00:00Z'); d < Date.parse('2036-01-07T00:00:00Z'); d += DAY)
      weeks.push(weekOf(dayKey({ now: d, tz: 0 })));
    const starts = weeks.filter((w, i) => w !== weeks[i - 1]);
    expect(new Set(starts).size).toBe(starts.length);
    expect(weeks.length / starts.length).toBe(7);
    expect([...starts].sort()).toEqual(starts);
  });

  it('knows windows that cross midnight and New Year', () => {
    expect([19 * 60, 20 * 60, 0, 7 * 60 - 1, 7 * 60].map((m) => inDailyWindow(m, 1200, 420))).toEqual([
      false,
      true,
      true,
      true,
      false,
    ]);
    expect(inDailyWindow(5, 0, 0)).toBe(false);
    expect(
      ['12-19', '12-20', '12-31', '01-01', '01-06', '01-07'].map((d) => inYearlyWindow(d, '12-20', '01-06')),
    ).toEqual([false, true, true, true, true, false]);
    expect([4, 5, 8, 17, 20].map((h) => daypart(at(`2026-10-14T${String(h).padStart(2, '0')}:00:00Z`)))).toEqual([
      'night',
      'dawn',
      'day',
      'dusk',
      'night',
    ]);
  });

  it('tells a clock from nonsense', () => {
    expect(isClock(at('2026-10-14T10:00:00Z', 345))).toBe(true);
    for (const bad of [
      { now: Number.NaN, tz: 0 },
      { now: Infinity, tz: 0 },
      { now: 5, tz: 0 },
      { now: 9e15, tz: 0 },
      { now: Date.now(), tz: 1.5 },
      { now: Date.now(), tz: 900 },
      { now: Date.now(), tz: Number.NaN },
    ])
      expect(isClock(bad)).toBe(false);
    // Date.parse makes a day of March out of them, and a database says no
    for (const day of ['2026-02-29', '2026-02-30', '2026-04-31', '2026-00-10', '0000-00-00', '2026-10-14T'])
      expect(isDayKey(day), day).toBe(false);
    expect(isDayKey('2028-02-29')).toBe(true);
    expect(['2026-10-14', '2026-13-01', '2026-1-1', '__proto__', ''].map(isDayKey)).toEqual([
      true,
      false,
      false,
      false,
      false,
    ]);
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
  });
});

describe('a new day', () => {
  it.each(ZONES)('starts at local midnight in UTC%+d minutes', (tz) => {
    const p = new Play({ now: at('2026-10-14T12:00:00Z').now - tz * MINUTE, tz });
    p.tick();
    expect(p.state.day.dayKey).toBe('2026-10-14');
    p.wait(12 * HOUR - MINUTE);
    expect(only(p.tick(), 'day.new')).toEqual([]);
    p.wait(MINUTE);
    expect(only(p.tick(), 'day.new')).toEqual([{ type: 'day.new', dayKey: '2026-10-15' }]);
    expect(p.state.day.dayKey).toBe('2026-10-15');
  });

  it('forgets the counters and leaves goals and quests alone', () => {
    const p = new Play().outside();
    p.walk(500);
    p.toNextDay().tick();
    expect(p.state.day).toMatchObject({ meters: 0, activeMs: 0, uses: {} });
    expect(p.state.walkGoal).toEqual({ meters: 500, reached: 0 });
    expect(p.state.quests.walk.map((q) => [q.id, q.progress])).toEqual([
      ['walk', 500],
      ['clear', 0],
      ['feed', 0],
      ['two', 0],
    ]);
  });

  it('gives nothing for coming back every day, not even with an empty lantern', () => {
    const p = new Play();
    p.set((s) => void (s.light.current = 0));
    p.tick();
    const { wallet, bag, xp, light } = p.state;
    for (let i = 0; i < 5; i++) p.toNextDay().tick();
    expect(p.state).toMatchObject({ wallet, bag, xp, light });
  });

  it('starts with any command, not only with a tick', () => {
    const p = new Play();
    p.run({ type: 'creature.team', uids: [] });
    expect(p.state.day.dayKey).toBe('2026-10-14');
  });

  it('happens in the middle of an outing without breaking it', () => {
    const p = new Play({ now: '2026-10-14T23:50:00Z' });
    p.asParent({ type: 'safety.update', patch: { quietFrom: 0, quietTo: 0 } });
    p.outside();
    p.walk(1200);
    expect(p.state.day.dayKey).toBe('2026-10-15');
    expect(p.state.day.meters).toBe(1200);
    p.run({ type: 'outing.end' });
    expect(p.state.trail).toMatchObject({ outings: 1, lastDay: '2026-10-15' });
  });
});

describe('travelling', () => {
  it('a flight to the west makes the day longer, it does not start again', () => {
    const p = new Play({ now: '2026-10-14T08:00:00Z', tz: 0 }).outside();
    p.walk(1000);
    const { quests, day } = p.state;
    // over the date line to Honolulu: it is yesterday again
    p.wait(HOUR).tz = -600;
    p.tick();
    expect(p.state.day.dayKey).toBe('2026-10-14');
    expect(p.state.day.meters).toBe(day.meters);
    expect(p.state.quests).toEqual(quests);
    // and the next real morning comes as usual
    p.wait(DAY + 2 * HOUR).tick();
    expect(p.state.day.dayKey).toBe('2026-10-15');
  });

  it('turning the time zone back and forth never pays', () => {
    const p = new Play({ now: '2026-10-14T12:00:00Z' });
    p.tick();
    for (let i = 0; i < 20; i++) {
      p.tz = i % 2 ? -720 : 840;
      p.wait(MINUTE).tick();
    }
    expect(p.events('day.new').map((e) => e.dayKey)).toEqual(['2026-10-14', '2026-10-15']);
  });

  it('a clock that was wrong by years can be put right', () => {
    const p = new Play({ now: '2031-01-01T12:00:00Z' });
    p.tick();
    p.now = Date.parse('2026-10-14T12:00:00Z');
    p.tick();
    expect(p.state.day.dayKey).toBe('2026-10-14');
    expect(p.state.quests.weekKey).toBe('2026-W42');
  });

  it('nothing sleeps or helps until a wrong date has really come, when a guest puts the clock right', () => {
    const real = Date.parse('2026-10-14T10:00:00Z');
    const p = new Play({ now: real + 200 * DAY }).has('chime').has('blanket').has('glass').outside();
    for (const item of ['chime', 'blanket', 'glass']) p.run({ type: 'item.use', item });
    const slot = Array.from({ length: 50 }, (_, i) => i).find(wellAt)!;
    p.run({ type: 'well.open', at: { kind: 'map', slot } });
    p.walk(900);
    p.meet('kite');
    p.run({ type: 'purify.leave' });
    const { personal, claims } = p.state;
    expect(personal.length).toBeGreaterThan(3);
    const left = claims[`w:${slot}`]! - p.now;

    p.now = real;
    p.tick();
    expect(p.state.personal.map((x) => x.id)).toEqual(personal.map((x) => x.id));
    expect(p.state.claims[`w:${slot}`]! - real).toBe(left);
    p.wait(40 * MINUTE).tick();
    // whoever was left alone waits as long as always, all others have moved on
    expect(p.state.personal.map((x) => x.speciesId)).toEqual(['kite']);
    expect(p.state).toMatchObject({ boosts: [], chime: null, finder: null, walkWell: null });
    p.wait(BALANCE.well.cooldownMin * MINUTE).tick();
    expect(p.state.claims).toEqual({});
  });

  it('a broken clock is refused', () => {
    const p = new Play();
    p.now = Number.NaN;
    expect(p.refused({ type: 'tick', activeMs: 0 })).toBe('invalid');
    p.now = Date.now();
    p.tz = 100000;
    expect(p.refused({ type: 'tick', activeMs: 0 })).toBe('invalid');
  });
});

describe('a new week', () => {
  it.each(ZONES)('starts on Monday in UTC%+d minutes, also at New Year', (tz) => {
    const p = new Play({ now: at('2026-12-31T12:00:00Z').now - tz * MINUTE, tz });
    const seen: string[] = [];
    for (let i = 0; i < 8; i++) {
      p.tick();
      seen.push(p.state.quests.weekKey);
      p.toNextDay();
    }
    // Thursday to Sunday belong to week 53, whatever the year says
    expect(seen).toEqual([...Array(4).fill('2026-W53'), ...Array(4).fill('2027-W01')]);
  });

  it('brings one family quest with one goal for everybody', () => {
    const little = new Play({ profile: { ageBand: 'little' }, id: 'a' });
    const adult = new Play({ profile: { ageBand: 'adult' }, id: 'b' });
    for (const p of [little, adult]) p.tick();
    expect(little.state.quests.family).toEqual(adult.state.quests.family);
    expect(little.state.quests.family).toMatchObject([
      { id: 'family-walk', objective: { kind: 'walk', meters: 2000 } },
    ]);
    expect(little.state.quests.walk[0]!.objective).toEqual({ kind: 'walk', meters: 500 });
    expect(adult.state.quests.walk[0]!.objective).toEqual({ kind: 'walk', meters: 1200 });
  });

  it('counts outings of the week from zero and keeps the Family Trail', () => {
    const p = new Play().outside();
    p.walk(200);
    p.run({ type: 'outing.end' });
    p.wait(7 * DAY).tick();
    expect(p.state.trail).toMatchObject({ outings: 1, thisWeek: 0 });
  });

  it('brings one free Cloud Ride that does not pile up', () => {
    const p = new Play();
    for (let i = 0; i < 4; i++) {
      p.tick();
      expect(p.state.bag['ride']).toBe(1);
      p.wait(7 * DAY);
    }
    // bought ones do not replace it, and it is used first
    p.run({ type: 'sys.purchase', offer: 'rides', orderId: 'o1' });
    expect(p.state.bag['ride']).toBe(6);
    p.outside().run({ type: 'item.use', item: 'ride' });
    expect(p.state.bag['ride']).toBe(5);
    p.wait(7 * DAY).tick();
    expect(p.state.bag['ride']).toBe(6);
    p.wait(7 * DAY).tick();
    expect(p.state.bag['ride']).toBe(6);
  });
});

describe('festivals', () => {
  const winter = toy.eventById.get('winter')!;

  it('are the same run on both sides of New Year', () => {
    expect(eventRun(winter, at('2026-12-31T12:00:00Z'))).toBe('winter:2026');
    expect(eventRun(winter, at('2027-01-06T12:00:00Z'))).toBe('winter:2026');
    expect(eventRun(winter, at('2027-12-20T12:00:00Z'))).toBe('winter:2027');
    expect(activeEvents(toy, at('2027-01-06T23:59:00Z')).map((e) => e.id)).toEqual(['winter']);
    expect(activeEvents(toy, at('2027-01-07T00:00:00Z'))).toEqual([]);
    expect(nextEvent(toy, at('2026-10-14T12:00:00Z'))).toMatchObject({ event: { id: 'winter' }, days: 67 });
    expect(nextEvent(toy, at('2026-12-24T12:00:00Z'))).toMatchObject({ event: { id: 'spring' } });
  });

  it('with fixed dates happen once and never again', () => {
    const once: EventDef = { ...winter, id: 'street-party', window: { from: '2026-06-01', to: '2026-06-03' } };
    const content = toyWith({}, { events: [once] });
    const days = (from: string, n: number) =>
      Array.from({ length: n }, (_, i) => isEventActive(once, { now: at(`${from}T12:00:00Z`).now + i * DAY, tz: 0 }));
    expect(days('2026-05-31', 5)).toEqual([false, true, true, true, false]);
    expect(days('2027-05-31', 5)).toEqual([false, false, false, false, false]);
    expect(eventRun(once, at('2026-06-02T12:00:00Z'))).toBe('street-party:2026-06-01');
    expect(nextEvent(content, at('2026-05-30T12:00:00Z'))).toMatchObject({ event: { id: 'street-party' }, days: 2 });
    expect(nextEvent(content, at('2026-07-01T12:00:00Z'))).toBeNull();
  });

  it.each(ZONES)('keep their progress over New Year in UTC%+d minutes', (tz) => {
    const p = new Play({ now: at('2026-12-31T16:00:00Z').now - tz * MINUTE, tz }).outside();
    p.walk(400);
    expect(p.state.quests.events['winter:2026']![0]).toMatchObject({ id: 'winter-walk', progress: 400 });
    p.run({ type: 'outing.end' });
    p.toNextDay();
    p.outside();
    expect(dayKey(p)).toBe('2027-01-01');
    p.walk(200);
    expect(questDone(p.state.quests.events['winter:2026']![0]!)).toBe(true);
    p.run({ type: 'quest.claim', id: 'winter-walk' });
    p.wait(10 * DAY).tick();
    expect(p.state.quests.events).toEqual({});
    p.now = at('2027-12-20T12:00:00Z').now - tz * MINUTE;
    p.tick();
    expect(p.state.quests.events['winter:2027']!.every((q) => q.progress === 0 && !q.claimed)).toBe(true);
  });

  it('hand over what was finished but not collected, legend included', () => {
    const p = new Play({ now: '2027-01-05T14:00:00Z' }).outside();
    p.help('cozy');
    p.help('play');
    p.wait(5 * DAY).tick();
    expect(p.events('quest.claimed').map((e) => e.id)).toContain('winter-last');
    expect(p.state.personal.filter((x) => x.kind === 'stage').map((x) => x.speciesId)).toEqual(['winter-legend']);
    // the festival friend waits for as long as it takes
    p.wait(200 * DAY).tick();
    expect(p.state.personal.map((x) => x.speciesId)).toEqual(['winter-legend']);
  });

  it('from a newer server never stop an older app: what it does not know yet waits under its name', () => {
    const rewards: Grant[] = [
      { type: 'buttons', amount: 7 },
      { type: 'item', id: 'from-the-future', qty: 2 },
      { type: 'meet', speciesId: 'from-the-future' },
      { type: 'seed', speciesId: 'from-the-future', meters: 500 },
      { type: 'cosmetic', id: 'from-the-future' },
      { type: 'stardust', amount: 5 } as unknown as Grant,
    ];
    const party = { ...winter, quests: winter.quests.map((quest) => ({ ...quest, rewards })) };
    const p = new Play({ now: '2027-01-05T14:00:00Z', content: toyWith({}, { events: [party] }) }).outside();
    p.walk(600);
    p.run({ type: 'quest.claim', id: 'winter-walk' });
    p.help('cozy');
    p.help('play');
    // nobody has collected this one. A refusal would come with every command from now on
    const events = p.wait(5 * DAY).tick();
    expect(p.state.quests.events).toEqual({});
    expect(only(events, 'wallet').filter((e) => e.reason === 'quest:winter-last')).toMatchObject([{ amount: 7 }]);
    expect(p.state.bag['from-the-future']).toBe(4);
    const waiting = p.state.personal.filter((x) => x.kind === 'stage');
    expect([...waiting, ...p.state.seedBox].map((x) => x.speciesId)).toEqual(Array(4).fill('from-the-future'));
    expect(p.state.wardrobe.owned).toContain('from-the-future');
  });
});

describe('what was finished is never lost', () => {
  it('quests and the button card are handed over when the next walk begins, not earlier', () => {
    const p = new Play().has('apple', 3).outside(true);
    p.walk(1000);
    p.help('cozy');
    p.run({ type: 'creature.feed', uid: Object.keys(p.state.creatures)[0]!, item: 'apple' });
    expect(p.state.quests.walk.filter(questDone).map((q) => q.id)).toEqual(['walk', 'clear', 'feed', 'two']);
    p.run({ type: 'quest.claim', id: 'walk' });
    p.run({ type: 'outing.end' });
    expect(only(p.toNextDay().tick(), 'quest.claimed')).toEqual([]);
    const events = p.run({ type: 'outing.start', together: true });
    expect(only(events, 'quest.claimed').map((e) => e.id)).toEqual(['clear', 'feed', 'two']);
    const bonus = only(events, 'wallet').filter((e) => e.reason === 'buttonCard');
    expect(bonus.map((e) => e.amount)).toEqual([BALANCE.reward.buttonCard.buttons, BALANCE.reward.buttonCard.thread]);
  });

  it('nothing unfinished is handed over', () => {
    const p = new Play().outside();
    p.walk(300);
    expect(only(p.toNextDay().tick(), 'quest.claimed')).toEqual([]);
  });

  it('the family quest is handed over on Monday', () => {
    const p = new Play().outside();
    p.walk(700);
    p.family(1300);
    expect(p.events('quest.done').map((e) => e.id)).toContain('family-walk');
    expect(only(p.wait(7 * DAY).tick(), 'quest.claimed').map((e) => e.id)).toEqual(['family-walk']);
  });
});

describe('a month without the game', () => {
  it('takes nothing away', () => {
    const p = new Play().has('apple', 2).has('chime').outside(true);
    p.walk(1500);
    p.help('cozy');
    p.help('kite');
    p.meet('comet');
    p.run({ type: 'purify.leave' });
    p.run({ type: 'item.use', item: 'chime' });
    p.run({ type: 'outing.end' });
    p.set(
      (s) =>
        void (s.trails = [
          {
            id: 't',
            speciesId: 'pond',
            prismatic: false,
            size: 'big',
            ring: 1,
            metersLeft: 90,
            mistShare: 0.4,
            expiresAt: p.now + BALANCE.spawn.waitDays * DAY,
          },
        ]),
    );
    const before = p.state;
    p.wait(30 * DAY).tick();
    const after = p.state;
    for (const key of [
      'creatures',
      'team',
      'buddy',
      'album',
      'charms',
      'realms',
      'realm',
      'pots',
      'seedBox',
      'trails',
      'xp',
      'level',
      'stats',
      'nextWell',
      'nextWalkBy',
      'profile',
      'safety',
      'chime',
      'wardrobe',
    ] as const) {
      expect(after[key], key).toEqual(before[key]);
    }
    expect(after.wallet.buttons).toBeGreaterThanOrEqual(before.wallet.buttons);
    expect(after.wallet.thread).toBeGreaterThanOrEqual(before.wallet.thread);
    expect(after.light.current).toBeGreaterThanOrEqual(before.light.current);
    expect(after.trail.outings).toBe(before.trail.outings);
    for (const [id, n] of Object.entries(before.bag)) expect(after.bag[id]).toBeGreaterThanOrEqual(n);
    // passers-by have gone, those who wait are still there
    expect(after.personal.map((x) => x.speciesId)).toContain('comet');
  });
});

describe('a look that comes with an update', () => {
  const hat = toy.cosmeticById.get('hat-level')!;
  const news = [3, 9].map((unlockLevel) => ({ ...hat, id: `hat-${unlockLevel}`, unlockLevel }));
  const more = toyWith({}, { cosmetics: [...toyRaw.cosmetics, ...news] });
  it('is there for everybody who is past its level already, once', () => {
    const p = new Play();
    p.run({ type: 'sys.grant', grants: [{ type: 'xp', amount: 2_000 }], reason: 'x' });
    expect(p.state.level).toBeGreaterThan(3);
    expect(p.state.level).toBeLessThan(9);
    p.content = more;
    expect(only(p.run({ type: 'tick', activeMs: 0 }), 'cosmetic')).toEqual([{ type: 'cosmetic', id: 'hat-3' }]);
    expect(p.state.wardrobe.owned).toEqual(['hat-first', 'hat-level', 'hat-3']);
    expect(p.run({ type: 'tick', activeMs: 0 })).toEqual([]);
  });
});

describe('dates in the album', () => {
  it.each(ZONES)('keep the day and forget the hour after three months (zone %i)', (tz) => {
    const p = new Play({ now: '2026-10-14T16:41:07Z', tz });
    p.run({ type: 'starter.choose', speciesId: 'cozy' });
    const day = dayKey({ now: p.now, tz });
    const [uid] = p.state.team as [string];
    p.set((s) => void (s.realms['meadow']!.clearedAt = p.now));
    const dates = () => [
      p.state.creatures[uid]!.metAt,
      p.state.album['cozy']!.firstAt!,
      p.state.realms['meadow']!.clearedAt!,
    ];
    const exact = p.now;
    p.wait((BALANCE.limits.exactTimesDays - 1) * DAY).tick();
    expect(dates()).toEqual([exact, exact, exact]);
    p.wait(3 * DAY).tick();
    const rounded = dates();
    expect(new Set(rounded)).toEqual(new Set([Date.parse(`${day}T12:00:00Z`)]));
    // and they stay the same from then on, wherever the family travels
    p.tz = -tz;
    p.wait(3 * DAY).tick();
    expect(dates()).toEqual(rounded);
  });
});

describe('seeds of the day', () => {
  it('a phone without an account makes them for the days around, in every zone', () => {
    for (const tz of ZONES) {
      const p = new Play({ tz });
      p.tick();
      const today = dayKey(p);
      expect(Object.keys(p.state.seeds).sort()).toEqual([-1, 0, 1].map((n) => dayKey({ now: p.now + n * DAY, tz })));
      expect(p.state.seeds[today]).toBeTypeOf('number');
      const { seeds } = p.state;
      p.toNextDay().tick();
      expect(p.state.seeds[today]).toBe(seeds[today]);
    }
  });

  describe('of a family come from the server', () => {
    const day = (n: number): string => dayKey({ now: WEDNESDAY + n * DAY, tz: 0 });
    /** What the server sends on day n: yesterday, today and the days ahead. */
    const sent = (n: number) => ({
      type: 'sys.seeds' as const,
      seeds: Object.fromEntries(Array.from({ length: BALANCE.limits.seedDays }, (_, i) => [day(n + i - 1), i])),
    });
    const days = (p: Play) => Object.keys(p.state.seeds);

    it('and reach far enough for a holiday without network', () => {
      const p = new Play({ guest: false });
      p.tick();
      expect(p.state.seeds).toEqual({});
      p.run(sent(0));
      expect(days(p)[0]).toBe(day(-1));
      expect(days(p).at(-1)! >= day(7)).toBe(true);
      expect(p.refused({ type: 'sys.seeds', seeds: { tomorrow: 1 } })).toBe('invalid');
      expect(p.refused({ type: 'sys.seeds', seeds: { '2026-10-14': 0.5 } })).toBe('invalid');
      p.run({ type: 'sys.seeds', seeds: { [day(1)]: -0 } });
      expect(Object.is(p.state.seeds[day(1)], 0), 'the same number before and after a save').toBe(true);
    });

    it('and stay as long as a phone may still be playing with them', () => {
      const p = new Play({ guest: false });
      p.tick();
      p.run(sent(0));
      const held = days(p);
      // somebody else of the family is at home and online every day, this phone comes back after three weeks
      p.wait(21 * DAY).run(sent(21));
      expect(days(p)).toEqual([...held, ...Object.keys(sent(21).seeds)]);
      p.tick();
      p.wait(DAY).run(sent(22));
      expect(days(p)[0]).toBe(day(20));
      // whoever only looks in every morning does not collect them for ever
      for (let n = 23; n < 80; n++) p.wait(DAY).run(sent(n));
      expect(days(p).length).toBeLessThan(3 * BALANCE.limits.seedDays);
      expect(days(p)[0]).toBe(day(20));
    });
  });

  it('a message of the server does not start the day of a sleeping player', () => {
    const p = new Play({ guest: false });
    p.tick();
    p.toNextDay().run({ type: 'sys.grant', grants: [{ type: 'buttons', amount: 5 }], reason: 'gift' });
    expect(p.state.day.dayKey).toBe('2026-10-14');
    expect(p.state.stats.gifts).toBe(1);
  });
});
