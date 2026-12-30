import { describe, expect, it } from 'vitest';
import type { Outing } from '../src/index.ts';
import {
  AGE_BANDS,
  BALANCE,
  DAY,
  ECLIPSES,
  execute,
  HOUR,
  isForgotten,
  isRealOuting,
  MINUTE,
  sunIsCovered,
} from '../src/index.ts';
import { only, Play } from './support/play.ts';

const L = BALANCE.limits;
const minutes = (p: Play, n: number): void => {
  for (let i = 0; i < n; i++) p.wait(MINUTE).tick(MINUTE);
};

describe('daylight', () => {
  it('lasts 25 active minutes, announces dusk once and ends with a sunset', () => {
    const p = new Play().outside();
    minutes(p, 19);
    expect(p.events('outing.dusk')).toHaveLength(0);
    minutes(p, 1);
    expect(p.events('outing.dusk')).toEqual([{ type: 'outing.dusk', msLeft: L.duskWarningMinutes * MINUTE }]);
    minutes(p, 4);
    expect(p.state.outing!.sunset).toBe(false);
    minutes(p, 1);
    expect(p.state.outing!.sunset).toBe(true);
    minutes(p, 10);
    expect(p.events('outing.sunset')).toHaveLength(1);
    expect(p.events('outing.dusk')).toHaveLength(1);
    expect(p.state.day.activeMs).toBe(25 * MINUTE);
  });

  it('does not burn while the phone sleeps or when its clock jumps', () => {
    const p = new Play().outside();
    p.wait(HOUR).tick(HOUR);
    expect(p.state.outing!.activeMs).toBe(2 * MINUTE);
    p.tick(-5 * MINUTE);
    expect(p.state.outing!.activeMs).toBe(2 * MINUTE);
    expect(p.refused({ type: 'tick', activeMs: Number.NaN })).toBe('invalid');
  });

  it('puts the Brumigos to bed, but the way home still counts', () => {
    const p = new Play().outside();
    p.walk(BALANCE.spawn.firstWalkByM);
    minutes(p, 25);
    const id = p.visitor('cozy');
    expect(p.refused({ type: 'purify.start', from: { kind: 'personal', id }, mode: 'steps' })).toBe('sleepy');
    expect(p.refused({ type: 'well.open', at: { kind: 'map', slot: 0 } })).toBe('sleepy');
    const { meters } = p.state.stats;
    const { personal } = p.state;
    p.walk(400);
    expect(p.state.stats.meters).toBeCloseTo(meters + 400);
    expect(p.events('walkwell.spawn')).toHaveLength(0);
    expect(p.state.personal.length).toBeLessThanOrEqual(personal.length);
  });

  it('gets fifteen minutes more, once', () => {
    const p = new Play().outside();
    expect(new Play().refused({ type: 'outing.extend' })).toBe('noOuting');
    minutes(p, 25);
    p.run({ type: 'outing.extend' });
    expect(p.state.outing).toMatchObject({ sunset: false, extended: true });
    expect(p.refused({ type: 'outing.extend' })).toBe('alreadyClaimed');
    minutes(p, 14);
    expect(p.state.outing!.sunset).toBe(false);
    minutes(p, 1);
    expect(p.state.outing!.sunset).toBe(true);
  });
});

describe('every day has an end', () => {
  it('sixty minutes for a child, no limit for a grown-up', () => {
    const p = new Play().outside();
    minutes(p, 25);
    p.run({ type: 'outing.end' });
    p.outside();
    minutes(p, 25);
    p.run({ type: 'outing.end' });
    p.outside();
    minutes(p, 9);
    expect(p.state.outing!.sunset).toBe(false);
    minutes(p, 1);
    expect(p.events('sleepy')).toEqual([{ type: 'sleepy', reason: 'minutes' }]);
    expect(p.state.outing!.sunset).toBe(true);
    expect(p.refused({ type: 'outing.extend' })).toBe('sleepy');
    p.run({ type: 'outing.end' });
    expect(p.refused({ type: 'outing.start', together: true })).toBe('sleepy');
    p.toNextDay().outside();

    const adult = new Play({ profile: { ageBand: 'adult' } });
    for (let i = 0; i < 4; i++) {
      adult.outside();
      minutes(adult, 25);
      adult.run({ type: 'outing.end' });
    }
    expect(adult.state.day.activeMs).toBe(100 * MINUTE);
  });

  it('quiet hours follow the local clock, across midnight', () => {
    const at = (time: string, tz = 0) => new Play({ now: time, tz }).refused({ type: 'outing.start', together: true });
    expect(at('2026-10-14T19:59:00Z')).toBe('accepted');
    expect(at('2026-10-14T20:00:00Z')).toBe('quietHours');
    expect(at('2026-10-14T23:59:00Z')).toBe('quietHours');
    expect(at('2026-10-15T06:59:00Z')).toBe('quietHours');
    expect(at('2026-10-15T07:00:00Z')).toBe('accepted');
    // 23:30 in London is half past four in the afternoon in Los Angeles
    expect(at('2026-10-14T23:30:00Z', -420)).toBe('accepted');
    expect(at('2026-10-14T14:30:00Z', 345)).toBe('quietHours');
  });

  it('quiet hours end a running outing, kindly', () => {
    const p = new Play({ now: '2026-10-14T19:55:00Z' }).outside();
    p.meet('cozy');
    minutes(p, 5);
    expect(p.events('sleepy')).toEqual([{ type: 'sleepy', reason: 'quiet' }]);
    expect(p.refused({ type: 'outing.extend' })).toBe('quietHours');
    // whoever is being helped is helped to the end
    p.soothe();
    p.run({ type: 'outing.end' });
    expect(p.state.stats.purified).toBe(1);
  });

  it('a family may switch quiet hours off or move them', () => {
    const p = new Play({ now: '2026-10-14T21:00:00Z' });
    p.asParent({ type: 'safety.update', patch: { quietFrom: 0, quietTo: 0 } });
    expect(p.refused({ type: 'outing.start', together: true })).toBe('accepted');
    p.asParent({ type: 'safety.update', patch: { quietFrom: 22 * 60, quietTo: 6 * 60 } });
    expect(p.refused({ type: 'outing.start', together: true })).toBe('accepted');
    expect(p.wait(HOUR).refused({ type: 'outing.start', together: true })).toBe('quietHours');
  });
});

describe('the day of an eclipse', () => {
  const start = { type: 'outing.start', together: true } as const;
  const adult = { profile: { ageBand: 'adult' } } as const;
  const AUGUST = '2027-08-02T07:30:00Z';

  it.each(ECLIPSES)('nobody sets out from $from to $to, wherever they are', ({ from, to }) => {
    const at = (now: number, tz = 0) => new Play({ now, tz, ...adult }).refused(start);
    expect(at(from - MINUTE)).toBe('accepted');
    for (const now of [from, (from + to) / 2, to - MINUTE])
      for (const tz of [-600, 0, 120, 720]) expect(at(now, tz)).toBe('eclipse');
    expect(at(to + MINUTE)).toBe('accepted');
  });

  it('knows whole quarters of an hour, one after the other, and never a whole day', () => {
    let last = 0;
    for (const { from, to } of ECLIPSES) {
      expect(from).toBeGreaterThan(last);
      expect(to - from).toBeGreaterThan(2 * HOUR);
      expect(to - from).toBeLessThan(7 * HOUR);
      for (const time of [from, to]) expect(time % (15 * MINUTE)).toBe(0);
      last = to;
    }
    expect(sunIsCovered(Date.parse('2027-08-02T10:07:00Z'))).toBe(true);
    expect(sunIsCovered(Date.parse('2027-08-03T10:07:00Z'))).toBe(false);
  });

  it('ends a walk that is running, kindly: nothing is lost, and nobody gets fifteen minutes more', () => {
    const p = new Play({ now: Date.parse(AUGUST) - 15 * MINUTE, ...adult }).outside();
    p.walk(200);
    p.meet('cozy');
    p.now = Date.parse(AUGUST) - 2 * MINUTE;
    minutes(p, 1);
    expect(p.state.outing!.sunset).toBe(false);
    minutes(p, 1);
    expect(p.events('sleepy')).toEqual([{ type: 'sleepy', reason: 'eclipse' }]);
    expect(p.state.outing!.sunset).toBe(true);
    expect(p.refused({ type: 'outing.extend' })).toBe('eclipse');
    p.soothe();
    // the way home counts
    p.walk(50);
    const [ended] = only(p.run({ type: 'outing.end' }), 'outing.ended');
    expect(ended!.outing.meters).toBeCloseTo(250);
    expect(ended!.grants).toHaveLength(1);
    expect(p.state.stats.purified).toBe(1);
    expect(p.refused(start)).toBe('eclipse');
  });

  it('is said before the quiet hours and before a full day, and only a walk that is running comes first', () => {
    // half past eight in the evening in New Zealand
    const night = new Play({ now: Date.parse(AUGUST) + HOUR, tz: 12 * 60 });
    expect(night.refused(start)).toBe('eclipse');
    const p = new Play({ now: Date.parse(AUGUST) - 30 * MINUTE }).outside();
    p.set((s) => void (s.day.activeMs = (L.defaultDailyMinutes - 30) * MINUTE));
    minutes(p, 24);
    p.run({ type: 'outing.extend' });
    minutes(p, 6);
    expect(p.events('sleepy')).toEqual([{ type: 'sleepy', reason: 'eclipse' }]);
    expect(p.refused(start)).toBe('busy');
    p.run({ type: 'outing.end' });
    expect(p.refused(start)).toBe('eclipse');
    // it is no evening: when the sun is whole again, the globe wakes up
    p.wait(6 * HOUR).set((s) => void (s.day.activeMs = 0));
    expect(p.refused(start)).toBe('accepted');
  });

  it('is unknown in the sandbox of the tests, and stops nothing but walks', () => {
    const p = new Play({ now: Date.parse(AUGUST) + HOUR, ...adult });
    expect(execute(p.state, start, { ...p.ctx, sandbox: true }).ok).toBe(true);
    expect(p.refused({ type: 'starter.choose', speciesId: 'cozy' })).toBe('accepted');
  });
});

describe('the handshake', () => {
  it('gives Light and counts as together, three times a day', () => {
    const p = new Play();
    p.run({ type: 'starter.choose', speciesId: 'cozy' });
    for (let i = 0; i < L.campfiresPerDay; i++) {
      p.set((s) => void (s.light.current = 0));
      p.outside(true);
      expect(p.state.light.current).toBe(BALANCE.light.handshake);
      p.run({ type: 'outing.end' });
    }
    p.set((s) => void (s.light.current = 0));
    p.outside(true);
    expect(p.state.light.current).toBe(0);
    expect(p.state.stats.together).toBe(L.campfiresPerDay);
    expect(p.events('together')).toHaveLength(L.campfiresPerDay);
  });

  it('is needed under ten, until a grown-up allows a child to go alone', () => {
    const alone = { type: 'outing.start', together: false } as const;
    const allowed = { little: 'parentOnly', kid: 'parentOnly', tween: 'accepted', adult: 'accepted' } as const;
    for (const ageBand of AGE_BANDS) {
      expect(new Play({ profile: { ageBand } }).refused(alone), ageBand).toBe(allowed[ageBand]);
    }
    const p = new Play({ profile: { ageBand: 'kid' } }).outside(true);
    expect(p.refused({ type: 'outing.start', together: true })).toBe('busy');
    p.run({ type: 'outing.end' });
    p.asParent({ type: 'safety.update', patch: { requireHandshake: false } });
    expect(p.refused(alone)).toBe('accepted');
  });
});

describe('the campfire', () => {
  const trip = (p: Play, meters: number, together = false) => {
    p.outside(together);
    if (meters) p.walk(meters);
    return only(p.run({ type: 'outing.end' }), 'outing.ended')[0]!;
  };

  it('thanks for a real outing and adds a stone to the trail', () => {
    const p = new Play();
    const { campfireButtons, campfireTogetherButtons } = BALANCE.reward;
    expect(trip(p, 0).grants).toEqual([]);
    expect(p.state.trail.outings).toBe(0);
    expect(trip(p, 200).grants).toEqual([{ type: 'buttons', amount: campfireButtons }]);
    expect(trip(p, 200, true).grants).toEqual([{ type: 'buttons', amount: campfireButtons + campfireTogetherButtons }]);
    expect(trip(p, 200).grants).toHaveLength(1);
    expect(trip(p, 200).grants).toEqual([]);
    expect(p.state.trail).toMatchObject({ outings: 4, thisWeek: 4, lastDay: '2026-10-14' });
    expect(p.refused({ type: 'outing.end' })).toBe('noOuting');
  });

  it('is for a real outing: 150 metres, or less with somebody who was helped. Our team counts the same ones', () => {
    const p = new Play();
    const counted = (outing: Outing) => [isRealOuting(outing), p.state.stats.outings];
    expect(counted(trip(p, L.campfireMinMeters - 0.1).outing)).toEqual([false, 0]);
    expect(counted(trip(p, L.campfireMinMeters).outing)).toEqual([true, 1]);
    p.outside().help('comet');
    expect(counted(only(p.run({ type: 'outing.end' }), 'outing.ended')[0]!.outing)).toEqual([true, 2]);
  });

  it('also burns for an outing that everybody forgot', () => {
    const p = new Play().outside();
    p.walk(300);
    p.meet('comet');
    p.wait(3 * HOUR);
    expect(isForgotten(p.state.outing, p.now)).toBe(false);
    p.wait(MINUTE);
    // the app can ask before a command finds out: whatever is touched now is refused, and forgotten together with its refusal
    expect(isForgotten(p.state.outing, p.now)).toBe(true);
    expect(p.refused({ type: 'purify.leave' })).toBe('noEncounter');
    expect(p.state.encounter).not.toBeNull();
    p.tick();
    expect(isForgotten(p.state.outing, p.now)).toBe(false);
    const [end] = p.events('outing.ended');
    expect(end).toMatchObject({
      forgotten: true,
      grants: [{ type: 'buttons', amount: BALANCE.reward.campfireButtons }],
    });
    expect(p.state.outing).toBeNull();
    // the one that was in front of the child waits, paid and all
    expect(p.state.encounter).toBeNull();
    expect(p.state.personal.map((x) => x.speciesId)).toContain('comet');
  });

  it('belongs to the day of the outing, even when the app wakes up a week later', () => {
    const p = new Play().outside();
    p.walk(300);
    p.wait(7 * DAY).tick();
    expect(p.state.trail).toMatchObject({ outings: 1, lastDay: '2026-10-14', thisWeek: 0 });
  });

  it('does not come too early for a family that takes a long break', () => {
    const p = new Play().outside();
    for (let i = 0; i < 3; i++) p.wait(2 * HOUR).run({ type: 'creature.buddy', uid: null });
    expect(p.state.outing).not.toBeNull();
  });
});

describe('helpers rest between two outings', () => {
  it('and go on where they stopped', () => {
    const p = new Play().has('chime').has('thimble').has('glass').outside();
    for (const item of ['chime', 'thimble', 'glass']) p.run({ type: 'item.use', item });
    minutes(p, 10);
    p.run({ type: 'outing.end' });
    expect(p.state.chime).toMatchObject({ left: 20 * MINUTE });
    expect(p.state.boosts[0]).toMatchObject({ left: 20 * MINUTE });
    expect(p.state.finder).toMatchObject({ left: 5 * MINUTE });

    p.wait(5 * DAY).tick();
    p.outside();
    expect(p.state.chime).toEqual({ until: p.now + 20 * MINUTE, everyMeters: 90, metersToNext: 40 });
    expect(p.state.finder).toEqual({ until: p.now + 5 * MINUTE, radiusM: 340 });
    const thread = only(p.help('play'), 'wallet').find((e) => e.reason === 'purify' && e.currency === 'thread')!;
    expect(thread.amount).toBe(BALANCE.reward.purifyThread.common * 2);
    minutes(p, 20);
    expect(p.state).toMatchObject({ chime: null, boosts: [], finder: null });
  });

  it('a forgotten outing gives back the time since the last sign of life', () => {
    const p = new Play().has('chime').outside();
    p.run({ type: 'item.use', item: 'chime' });
    minutes(p, 10);
    p.wait(DAY).tick();
    expect(p.state.chime).toMatchObject({ left: 20 * MINUTE });
  });
});
