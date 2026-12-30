import { content } from '@game/content';
import type { FamilyReport, ReportDay } from '@game/core';
import { MINUTE, newPlayer } from '@game/core';
import { createTranslator } from '@game/i18n';
import { describe, expect, it, vi } from 'vitest';
import type { ScreenId } from '../../src/contracts/nav.ts';
import type { Facts, Who } from '../../src/features/parents/doors.ts';
import { doors, newsOf, reasonOf } from '../../src/features/parents/doors.ts';
import {
  bars,
  dayName,
  dayOf,
  daysOf,
  dayText,
  hint,
  inOrder,
  isEmpty,
  lastWalk,
  lastWalkText,
  measureText,
  ownDay,
  questionFor,
  sums,
  today,
  todayText,
} from '../../src/features/parents/report.ts';

const TODAY = '2026-12-30';
const day = (rest: Partial<ReportDay> = {}): ReportDay => ({
  dayKey: TODAY,
  meters: 0,
  minutes: 0,
  purified: 0,
  talks: 0,
  ...rest,
});
/** A week with these days in it, today is the last one. */
const week = (...some: Partial<ReportDay>[]): ReportDay[] =>
  Array.from({ length: 7 }, (_, i) => day({ dayKey: `2026-12-${24 + i}`, ...some[i - (7 - some.length)] }));
const family = (days: Record<string, ReportDay[]>): FamilyReport => ({
  days: 7,
  members: Object.entries(days).map(([playerId, own]) => ({
    playerId,
    nickname: 'Brave Lantern',
    role: 'kid',
    days: own,
  })),
});
const plain = (text: string): string => text.replace(/[\u00a0\u202f]/g, ' ');
const [en, es] = [createTranslator('en'), createTranslator('es')];

describe('the last walk', () => {
  const report = family({
    mum: week({ meters: 900 }, {}, {}),
    kid: week({ meters: 1200 }, {}, { minutes: 20, talks: 1 }),
  });

  it('is the newest day on which anybody has metres', () => {
    expect(lastWalk(report, null)).toEqual({ day: '2026-12-28' });
    expect(lastWalk(family({ mum: week({ meters: 5 }), kid: week({ meters: 9 }, {}) }), null)).toEqual({ day: TODAY });
    expect(lastWalk(family({ kid: week() }), { lastDay: '2026-12-01' })).toBeNull();
  });

  it('is known by the phone itself where there is no report', () => {
    expect(lastWalk(null, { lastDay: '2026-12-29' })).toEqual({ day: '2026-12-29' });
    expect(lastWalk(null, { lastDay: '' })).toBeNull();
    expect(lastWalk(null, null)).toBeNull();
  });

  it.each([
    [TODAY, 'Last walk: today', 'Último paseo: hoy'],
    ['2026-12-29', 'Last walk: yesterday', 'Último paseo: ayer'],
    ['2026-12-27', 'Last walk: Sunday', 'Último paseo: el domingo'],
    // on the same weekday as today, one week ago, "Wednesday" would be wrong
    ['2026-12-23', 'Last walk: December 23', 'Último paseo: el 23 de diciembre'],
    ['2026-12-01', 'Last walk: December 1', 'Último paseo: el 1 de diciembre'],
    // a whole month without a walk is nobody's business
    ['2026-11-30', null, null],
  ])('on %s is called "%s"', (when, english, spanish) => {
    expect([lastWalkText(en, when, TODAY), lastWalkText(es, when, TODAY)]).toEqual([english, spanish]);
  });
});

describe('one day', () => {
  it('today is the last entry of the report, whatever this phone thinks', () => {
    const report = family({ kid: week({ meters: 30 }, { meters: 40 }) });
    expect(today(report, 'kid')?.meters).toBe(40);
    expect(today(report, 'somebody')).toBeNull();
    expect(today(null, 'kid')).toBeNull();
    expect(daysOf(family({ kid: [] }), 'kid')).toBeNull();
  });

  it('is called "today" by the report, but not when its numbers are of yesterday and there is no connection', () => {
    const report = family({ kid: week({ meters: 40 }) });
    expect(dayOf(null, TODAY, true)).toBe(TODAY);
    // the phone of a traveller may be a day ahead or behind
    expect(dayOf(report, '2026-12-31', true)).toBe(TODAY);
    expect(dayOf(report, '2026-12-29', false)).toBe(TODAY);
    expect(dayOf(report, '2026-12-31', false)).toBe('2026-12-31');
  });

  it('of a guest is the one on the phone, and only if it is still the same day', () => {
    const { day: fresh } = newPlayer(content, { id: 'p1', now: 0, guest: true });
    const own = { ...fresh, dayKey: TODAY, meters: 1234, activeMs: 33.6 * MINUTE, purified: 4, talks: 1 };
    expect(ownDay(own, TODAY)).toEqual(day({ meters: 1234, minutes: 34, purified: 4, talks: 1 }));
    expect(ownDay({ ...own, dayKey: '2026-12-29' }, TODAY)).toEqual(day());
  });

  it('is said in one line', () => {
    const lines = (one: ReportDay) => [en, es].map((t) => plain(todayText(t, one)));
    expect(lines(day({ meters: 1234, minutes: 34 }))).toEqual(['Today: 1.2 km, 34 min', 'Hoy: 1,2 km, 34 min']);
    expect(lines(day({ meters: 80 }))).toEqual(['Today: 80 m', 'Hoy: 80 m']);
    // from the sofa nobody walks a metre
    expect(lines(day({ minutes: 12 }))).toEqual(['Today: 12 min on an outing', 'Hoy: 12 min de paseo']);
    expect(lines(day({ talks: 2 }))).toEqual(['Not outside today', 'Hoy no salió']);
  });

  it('has a name and everything that happened on it', () => {
    expect([dayName(en, TODAY, TODAY), dayName(en, '2026-12-29', TODAY)]).toEqual(['Today', 'Yesterday']);
    expect([dayName(en, '2026-12-27', TODAY), dayName(es, '2026-12-27', TODAY)]).toEqual([
      'Sunday, December 27',
      'Domingo, 27 de diciembre',
    ]);
    expect(plain(dayText(en, day({ meters: 1200, minutes: 34, talks: 1 })))).toBe('1.2 km, 34 min, 1 talk together');
    expect(dayText(en, day())).toBe('No outing');
  });

  it('is measured in three ways', () => {
    expect([
      plain(measureText(en, 'meters', 1200)),
      plain(measureText(en, 'minutes', 34)),
      measureText(en, 'talks', 2),
    ]).toEqual(['1.2 km', '34 min', '2 talks together']);
  });
});

describe('the people', () => {
  it('stand in their order: children, whoever holds this phone, the others', () => {
    const one = (playerId: string, role: 'adult' | 'kid') => ({ playerId, role });
    const [dad, mum, leo, mia] = [one('dad', 'adult'), one('mum', 'adult'), one('leo', 'kid'), one('mia', 'kid')];
    expect(inOrder([dad!, leo!, mum!, mia!], 'mum')).toEqual([leo, mia, mum, dad]);
    // two grown-ups without children: the first card is their own
    expect(inOrder([dad!, mum!], 'mum')[0]).toEqual(mum);
  });
});

describe('many days', () => {
  it('are added up', () => {
    expect(sums(week({ meters: 100, minutes: 5, purified: 2, talks: 1 }, { meters: 50, minutes: 3 }))).toEqual({
      meters: 150,
      minutes: 8,
      purified: 2,
      talks: 1,
    });
    expect(sums([])).toEqual({ meters: 0, minutes: 0, purified: 0, talks: 0 });
  });

  it('are quiet when nothing happened at all', () => {
    expect(week().every(isEmpty)).toBe(true);
    for (const some of [{ meters: 1 }, { minutes: 1 }, { purified: 1 }, { talks: 1 }])
      expect(isEmpty(day(some))).toBe(false);
  });

  it('are bars against the largest day of this child', () => {
    expect(bars(week({ meters: 500 }, {}, { meters: 1000 }), 'meters')).toEqual([0, 0, 0, 0, 0.5, 0, 1]);
    expect(bars(week({ meters: 500 }), 'talks')).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });

  it.each([
    ['no outing at all', week(), 'rest'],
    ['only talks about the album', week({ talks: 1 }), 'rest'],
    ['walks, and nobody talked', week({ meters: 900, minutes: 30 }), 'talk'],
    ['short walks without a talk: one idea is enough', week({ meters: 90, minutes: 3 }), 'talk'],
    ['only short walks', week({ meters: 300, minutes: 9, talks: 1 }, { meters: 90, minutes: 3 }), 'short'],
    ['one longer walk', week({ meters: 300, minutes: 10, talks: 1 }, { meters: 90, minutes: 3 }), 'fine'],
    ['an outing on the sofa', week({ minutes: 20, talks: 1 }), 'fine'],
  ] as const)('%s: %s', (_, days, expected) => expect(hint(days)).toBe(expected));
});

describe('a question for tonight', () => {
  it('stays the same all day, and is another one for another child or another day', () => {
    const ask = (id: string, when = TODAY) => questionFor(id, when, content.species);
    expect(ask('kid-1')).toBe(ask('kid-1'));
    const several = new Set(['kid-1', 'kid-2', 'kid-3', 'kid-4'].map((id) => ask(id)));
    const days = new Set(['2026-12-27', '2026-12-28', '2026-12-29', TODAY].map((when) => ask('kid-1', when)));
    expect(several.size).toBeGreaterThan(2);
    expect(days.size).toBeGreaterThan(2);
  });

  it('never belongs to a festival that is not on', () => {
    const festive = { askTogether: 'Which mask?', eventId: 'halloween' };
    expect(questionFor('kid', TODAY, [festive])).toBeNull();
    expect(questionFor('kid', TODAY, [festive, { askTogether: 'Who snores?' }])).toBe('Who snores?');
    expect(questionFor('kid', TODAY, [])).toBeNull();
  });
});

describe('the doors', () => {
  const guest: Who = { status: 'guest', role: null };
  const adult: Who = { status: 'signedIn', role: 'adult' };
  const kid: Who = { status: 'signedIn', role: 'kid' };

  it.each([
    ['a guest', guest, ['report', 'safety', 'placeGlobe', 'account', 'account', 'joinFamily', 'legal']],
    [
      'a grown-up',
      adult,
      ['approvals', 'report', 'safety', 'placeGlobe', 'pairPhone', 'familyStore', 'account', 'legal'],
    ],
    ['the phone of a child', kid, ['safety', 'placeGlobe', 'account', 'legal']],
  ])('of %s, in their order', (_, who, screens) => expect(doors(who).map((door) => door.screen)).toEqual(screens));

  it('lead where they say', () => {
    for (const who of [guest, adult, kid])
      for (const door of doors(who)) {
        const push = vi.fn<(screen: ScreenId, params?: unknown) => void>();
        door.open({ push });
        expect(push.mock.calls.map(([screen]) => screen)).toEqual([door.screen]);
      }
    const push = vi.fn();
    for (const door of doors(guest)) door.open({ push });
    expect(push).toHaveBeenCalledWith('account', { step: 'register' });
    // a new phone of a family that has an account: nobody looks for that below "Make a family account"
    expect(push).toHaveBeenCalledWith('account', { step: 'login' });
    expect(push).toHaveBeenCalledWith('legal', { text: 'privacy-notice' });
  });

  it('say why there are no numbers, when it is not the connection', () => {
    expect(reasonOf(['suspended', 'letter'])).toBe('suspended');
    expect(reasonOf(['expired'])).toBe('expired');
    expect(reasonOf(['ending', 'questions'])).toBeNull();
  });

  it('are called as in the legal texts', () => {
    const names = (t: typeof en) => [
      t('parents.title'),
      ...(['report', 'rules', 'store', 'account'] as const).map((id) => t(`parents.door.${id}.title`)),
    ];
    expect(names(en)).toEqual(['Grown-ups', 'Report', 'Rules', 'Family store', 'Account']);
    expect(names(es)).toEqual(['Personas adultas', 'Informe', 'Reglas', 'Tienda familiar', 'Cuenta']);
  });

  const home = { id: 'family', name: 'Lantern', members: [] };
  const quiet: Facts = { ...adult, problem: null, emailVerified: true, family: home, deleteAfter: null, approvals: [] };
  it.each([
    ['nothing', quiet, []],
    ['a question', { ...quiet, approvals: [1] }, ['questions']],
    [
      'everything at once, the most important first',
      { ...quiet, problem: 'suspended', deleteAfter: 5, approvals: [1], emailVerified: false },
      ['suspended', 'ending', 'questions', 'letter'],
    ],
    [
      'a session that is over: first of all sign in again',
      { ...quiet, problem: 'expired', deleteAfter: 5 },
      ['expired'],
    ],
    ['a letter', { ...quiet, emailVerified: false }, ['letter']],
    ['no letter as long as nobody has said who has signed in', { ...quiet, emailVerified: false, family: null }, []],
    ['a guest', { ...quiet, ...guest, emailVerified: false }, []],
    ['a child, whose letter is no matter of its phone', { ...quiet, ...kid, emailVerified: false, approvals: [1] }, []],
  ] satisfies [string, Facts, string[]][])('news: %s', (_, facts, expected) => expect(newsOf(facts)).toEqual(expected));
});
