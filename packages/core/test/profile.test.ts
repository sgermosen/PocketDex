import { describe, expect, it } from 'vitest';
import type { AgeBand, Profile, SafetySettings } from '../src/index.ts';
import {
  AGE_BANDS,
  BALANCE,
  clampSafety,
  DEFAULT_AVATAR,
  defaultSafety,
  inDailyWindow,
  isNickname,
  newPlayer,
  newProfile,
  nickname,
} from '../src/index.ts';
import { Play } from './support/play.ts';
import { toy } from './support/toy-content.ts';

const update = (patch: Partial<Profile>) => ({ type: 'profile.update', patch }) as const;
const safety = (patch: Partial<SafetySettings>) => ({ type: 'safety.update', patch }) as const;
const onboarded = { type: 'flag', key: 'onboarded', value: 1 } as const;

describe('who plays', () => {
  it('has a name from the word lists, so that nobody writes something to strangers', () => {
    const p = new Play();
    expect(isNickname(p.state.profile.nickname)).toBe(true);
    p.run(update({ nickname: nickname(7) }));
    expect(p.state.profile.nickname).toBe(nickname(7));
    for (const bad of ['Bob', '', 'Brave Lantern 12', 'Brave  Lantern', 'http://a.b', '__proto__'])
      expect(p.refused(update({ nickname: bad }))).toBe('invalid');
    const names = new Set(Array.from({ length: 300 }, (_, i) => nickname(i)));
    expect(names.size).toBeGreaterThan(250);
  });

  it('chooses a figure from the offered parts only', () => {
    const p = new Play();
    p.run(update({ avatar: { ...DEFAULT_AVATAR, aid: 'wheelchair', hair: 'afro', skin: 's7', color: '#AABBCC' } }));
    expect(p.state.profile.avatar).toMatchObject({ aid: 'wheelchair', hair: 'afro', skin: 's7', color: '#AABBCC' });
    // a single part is enough
    p.run(update({ avatar: { hair: 'bun' } as never }));
    expect(p.state.profile.avatar).toMatchObject({ aid: 'wheelchair', hair: 'bun' });
    for (const bad of [
      { skin: 'green' },
      { skin: '__proto__' },
      { hair: 'crown' },
      { color: 'red' },
      { color: '#fff' },
      { body: 'giant' },
    ]) {
      expect(p.refused(update({ avatar: { ...DEFAULT_AVATAR, ...bad } as never })), JSON.stringify(bad)).toBe(
        'invalid',
      );
    }
    p.run(update({ avatar: { ...DEFAULT_AVATAR, title: 'Call 555' } as never }));
    expect(Object.keys(p.state.profile.avatar).sort()).toEqual(Object.keys(DEFAULT_AVATAR).sort());
  });

  it('chooses the language and the helper mode', () => {
    const p = new Play();
    p.run(update({ locale: 'es', helper: 'explorer' }));
    p.run(update({ locale: 'es-MX' }));
    expect(p.state.profile).toMatchObject({ locale: 'es-MX', helper: 'explorer' });
    for (const bad of ['', 'ES', 'english', '../../etc']) expect(p.refused(update({ locale: bad }))).toBe('invalid');
    expect(p.refused(update({ helper: 'god' as 'little' }))).toBe('invalid');
  });

  it('starts sensibly, whatever a phone or a server hands in', () => {
    const odd = newProfile(
      {
        nickname: 'Bob',
        ageBand: 'baby' as AgeBand,
        locale: '???',
        helper: 'x' as 'little',
        avatar: { hair: 'crown', skin: 's8' } as never,
      },
      5,
    );
    expect(odd).toEqual({
      nickname: nickname(5),
      ageBand: 'kid',
      locale: 'en',
      helper: 'classic',
      avatar: { ...DEFAULT_AVATAR, skin: 's8' },
    });
    expect(AGE_BANDS.map((ageBand) => newProfile({ ageBand }).helper)).toEqual([
      'little',
      'classic',
      'explorer',
      'explorer',
    ]);
  });
});

describe('how old', () => {
  it('a new phone may correct it until the introduction is over', () => {
    const p = new Play();
    p.run(update({ ageBand: 'little' }));
    expect(p.state.safety).toEqual(defaultSafety('little'));
    p.run(update({ ageBand: 'tween' }));
    expect(p.state.safety).toEqual(defaultSafety('tween'));
    expect(p.state.profile.helper).toBe('explorer');
    p.run(onboarded);
    expect(p.refused(update({ ageBand: 'adult' }))).toBe('parentOnly');
    // and the introduction cannot be started again to get around it
    expect(p.refused({ ...onboarded, value: 0 })).toBe('forbidden');
    p.asParent(update({ ageBand: 'adult' }));
    expect(p.state.profile.ageBand).toBe('adult');
  });

  it('a child of a family account never changes it alone', () => {
    const p = new Play({ guest: false });
    expect(p.refused(update({ ageBand: 'adult' }))).toBe('parentOnly');
    expect(p.refused(update({ ageBand: 'kid' }))).toBe('accepted');
  });

  it('what a grown-up has chosen stays, and nothing gets looser by itself', () => {
    const p = new Play({ guest: false });
    p.asParent(
      safety({ radiusM: 300, dailyMinutes: 30, outingMinutes: 15, trading: 'off', gentle: true, quietFrom: 18 * 60 }),
    );
    p.asParent(update({ ageBand: 'tween' }));
    expect(p.state.safety).toMatchObject({
      radiusM: 300,
      dailyMinutes: 30,
      outingMinutes: 15,
      trading: 'off',
      gentle: true,
      quietFrom: 18 * 60,
    });
    p.asParent(update({ ageBand: 'little' }));
    expect(p.state.safety).toMatchObject({ radiusM: 300, requireHandshake: true, trading: 'off' });
  });

  it('the globe sleeps at night for children, not for grown-ups', () => {
    const night = 21 * 60;
    const asleep = (age: AgeBand): boolean => {
      const { quietFrom, quietTo } = defaultSafety(age);
      return inDailyWindow(night, quietFrom, quietTo);
    };
    expect(AGE_BANDS.map(asleep)).toEqual([true, true, true, false]);
    const p = new Play();
    p.run(update({ ageBand: 'adult' }));
    p.run(onboarded);
    p.asParent(update({ ageBand: 'kid' }));
    expect(p.state.safety).toMatchObject({ quietFrom: BALANCE.limits.quietFrom, quietTo: BALANCE.limits.quietTo });
  });

  it('walking quests follow the new legs, as long as nobody has started', () => {
    const p = new Play();
    p.tick();
    expect(p.state.quests.walk[0]!.objective).toEqual({ kind: 'walk', meters: 800 });
    p.run(update({ ageBand: 'little' }));
    expect(p.state.quests.walk[0]!.objective).toEqual({ kind: 'walk', meters: 500 });
    p.outside(true);
    p.walk(100);
    p.run(update({ ageBand: 'adult' }));
    expect(p.state.quests.walk[0]).toMatchObject({ objective: { meters: 500 }, progress: 100 });
  });
});

describe('the rules of the family', () => {
  it('every child starts without GPS, purchases or strangers', () => {
    for (const age of ['little', 'kid', 'tween'] as const) {
      expect(defaultSafety(age)).toMatchObject({
        modes: { gps: false },
        purchases: 'off',
        trading: 'family',
        dailyMinutes: 60,
        outingMinutes: 25,
      });
    }
    expect(newPlayer(toy, { id: 'x', now: 1 }).safety).toEqual(defaultSafety('kid'));
  });

  it('are set by a grown-up only', () => {
    const p = new Play();
    expect(p.refused(safety({ dailyMinutes: 0 }))).toBe('parentOnly');
    p.asParent(safety({ dailyMinutes: 0, purchases: 'on', monthlyCapCents: 2000 }));
    expect(p.state.safety).toMatchObject({ dailyMinutes: 0, purchases: 'on', monthlyCapCents: 2000 });
  });

  it('stay inside the promises of the product', () => {
    const p = new Play();
    p.asParent(
      safety({
        radiusM: 1e6,
        monthlyCapCents: 1e9,
        outingMinutes: 1e6,
        dailyMinutes: 1e6,
        quietFrom: 99999,
        quietTo: -5,
      }),
    );
    const { maxGlobeM } = BALANCE.reach;
    expect(p.state.safety).toMatchObject({
      radiusM: maxGlobeM,
      monthlyCapCents: BALANCE.limits.monthlyCeilingCents,
      outingMinutes: 60,
      dailyMinutes: 240,
      quietFrom: 1439,
      quietTo: 0,
    });
    expect(maxGlobeM).toBe(2000);
    p.asParent(safety({ radiusM: 1, outingMinutes: 1, dailyMinutes: 1, monthlyCapCents: -1 }));
    expect(p.state.safety).toMatchObject({
      radiusM: BALANCE.reach.minGlobeM,
      outingMinutes: 15,
      dailyMinutes: 15,
      monthlyCapCents: 0,
    });
    p.parent = true;
    expect(p.refused(safety({ dailyMinutes: Number.NaN }))).toBe('invalid');
    expect(p.refused(safety({ radiusM: Infinity }))).toBe('invalid');
    expect(
      clampSafety({ ...defaultSafety('kid'), purchases: 'yes' as 'on', trading: 'everybody' as 'family' }),
    ).toMatchObject({ purchases: 'off', trading: 'family' });
  });

  it('live GPS is for grown-ups, and there is always a way to move', () => {
    const kid = new Play();
    kid.asParent(safety({ modes: { gps: true, steps: true, stroll: true } }));
    expect(kid.state.safety.modes.gps).toBe(false);
    kid.asParent(safety({ modes: { gps: true, steps: false, stroll: false } }));
    expect(kid.state.safety.modes).toEqual({ gps: false, steps: false, stroll: true });
    const adult = new Play({ profile: { ageBand: 'adult' } });
    expect(adult.state.safety.modes.gps).toBe(false);
    const liveMap = safety({ modes: { gps: true, steps: true, stroll: true } });
    adult.parent = true;
    expect(adult.refused(liveMap)).toBe('forbidden');
    adult.confirmed = true;
    adult.run(liveMap);
    // once it is on, other settings can be changed without asking again
    adult.confirmed = false;
    adult.run(safety({ radiusM: 900 }));
    adult.parent = false;
    expect(adult.state.safety.modes.gps).toBe(true);
    adult.outside();
    adult.walk(100, { mode: 'gps' });
    expect(adult.state.stats.gpsMeters).toBe(100);
    // a younger profile loses it at once
    adult.asParent(update({ ageBand: 'tween' }));
    expect(adult.state.safety.modes.gps).toBe(false);
    expect(adult.refused({ type: 'walk', meters: 5, ms: 5000, mode: 'gps', ring: 0 })).toBe('forbidden');
  });
});

describe('markers of the screens', () => {
  it('are free, except those that belong to the rules', () => {
    const p = new Play();
    for (const key of ['seen:intro', 'tip.wells', 'ui-map', 'seen']) p.run({ type: 'flag', key, value: 3 });
    expect(p.state.flags['seen:intro']).toBe(3);
    for (const key of [
      'starter',
      'freeRide',
      'bought:rides',
      'match:m-match',
      '__proto__',
      'constructor',
      '',
      `seen:${'x'.repeat(100)}`,
    ]) {
      expect(p.refused({ type: 'flag', key, value: 1 }), key).toBe('forbidden');
    }
    expect(p.refused({ type: 'flag', key: 'seen:x', value: Number.NaN })).toBe('invalid');
    p.run({ type: 'flag', key: 'seen:zero', value: -0 });
    expect(Object.is(p.state.flags['seen:zero'], 0)).toBe(true);
  });

  it('cannot fill the memory of the phone', () => {
    const p = new Play();
    p.set((s) => {
      for (let i = 0; i < BALANCE.limits.flags; i++) s.flags[`seen:${i}`] = 1;
    });
    expect(p.refused({ type: 'flag', key: 'seen:more', value: 1 })).toBe('invalid');
    expect(p.refused({ type: 'flag', key: 'seen:1', value: 2 })).toBe('accepted');
  });
});
