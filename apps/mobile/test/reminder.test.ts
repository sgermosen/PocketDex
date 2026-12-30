/** Rule E6 of docs/ENGAGEMENT.md: nothing calls the child back. The names of these tests stand in its table. */
import type { AgeBand, Clock } from '@game/core';
import { clockOfDay, DAY, dayKey, HOUR, MINUTE, minuteOfDay } from '@game/core';
import { createTranslator } from '@game/i18n';
import { beforeEach, describe, expect, it } from 'vitest';
import type { StoreApi } from 'zustand/vanilla';
import { createStore } from 'zustand/vanilla';
import type { DeviceSettings, DeviceStore, Reminder } from '../src/contracts/state.ts';
import { movesMore, remindText } from '../src/features/parents/remind.ts';
import { DEFAULT_SETTINGS } from '../src/state/device.ts';
import type { Reminders } from '../src/state/reminder.ts';
import {
  askToRemind,
  createReminders,
  daysWith,
  hoursFor,
  minuteFor,
  nextReminders,
  planReminders,
  SUGGESTION,
} from '../src/state/reminder.ts';
import { Phone } from './support/phone.ts';

const WEEKEND: Reminder = { days: [6, 0], minute: 10 * 60 };
const at = (day: string, time = '12:00', tz = 0): Clock => {
  const [h, m] = time.split(':').map(Number) as [number, number];
  return { now: clockOfDay(day).now - 12 * HOUR + (h * 60 + m - tz) * MINUTE, tz };
};
const written = (moments: number[], tz = 0): string[] =>
  moments.map((now) => `${dayKey({ now, tz })} ${minuteOfDay({ now, tz }) / 60}`);

describe('the next four times', () => {
  // 30 December 2026 is a Wednesday
  it('go on over the end of a week, a month and a year', () => {
    expect(written(nextReminders(WEEKEND, at('2026-12-30')))).toEqual([
      '2027-01-02 10',
      '2027-01-03 10',
      '2027-01-09 10',
      '2027-01-10 10',
    ]);
    expect(written(nextReminders({ days: [3], minute: 17 * 60 }, at('2026-02-25', '18:00')))).toEqual([
      '2026-03-04 17',
      '2026-03-11 17',
      '2026-03-18 17',
      '2026-03-25 17',
    ]);
  });

  it('begin today only while the hour is still to come', () => {
    const first = (time: string) => written(nextReminders(WEEKEND, at('2027-01-02', time)))[0];
    expect(first('09:59')).toBe('2027-01-02 10');
    expect(first('10:00')).toBe('2027-01-03 10');
    expect(first('10:01')).toBe('2027-01-03 10');
  });

  it('leave out an hour in which the moon covers the sun', () => {
    // Wednesday 26 January 2028, half past four in Spain
    const plan = nextReminders({ days: [3], minute: 16 * 60 + 30 }, at('2028-01-20', '12:00', 60));
    expect(written(plan, 60)[0]).toBe('2028-02-02 16.5');
    expect(plan).toHaveLength(4);
  });

  it('call nobody out of the house shortly before it begins', () => {
    // Saturday 6 February 2027: the pause begins at a quarter to two in Spain
    const first = (minute: number) =>
      written(nextReminders({ days: [6], minute }, at('2027-02-05', '12:00', 60)), 60)[0];
    expect(first(13 * 60 + 30)).toBe('2027-02-13 13.5');
    expect(first(13 * 60)).toBe('2027-02-13 13');
    expect(first(12 * 60 + 30)).toBe('2027-02-06 12.5');
  });

  it('leave today out when there was a walk already', () => {
    const first = (lastDay: string) => written(nextReminders(WEEKEND, at('2027-01-02', '08:00'), lastDay))[0];
    expect(first('2027-01-02')).toBe('2027-01-03 10');
    expect(first('2027-01-01')).toBe('2027-01-02 10');
    expect(first('')).toBe('2027-01-02 10');
  });

  it('are the days and hours of the place where the phone is', () => {
    // still Friday in New York, already Saturday in Auckland
    for (const tz of [-300, 780]) {
      const moments = nextReminders(WEEKEND, { now: at('2027-01-01', '20:00').now, tz });
      expect(written(moments, tz)[0]).toBe('2027-01-02 10');
    }
  });

  it('are none when it is off or without a day', () => {
    expect(nextReminders(null, at('2026-12-30'))).toEqual([]);
    expect(nextReminders({ days: [], minute: 600 }, at('2026-12-30'))).toEqual([]);
    expect(nextReminders({ days: [9, -1, Number.NaN], minute: 600 }, at('2026-12-30'))).toEqual([]);
  });

  it('are none, instead of a search without an end, when what is written on the phone is broken', () => {
    expect(nextReminders({ days: [1.5], minute: 600 }, at('2026-12-30'))).toEqual([]);
    expect(nextReminders({ days: [6, 0] } as Reminder, at('2026-12-30'))).toEqual([]);
    expect(nextReminders({ days: [6], minute: Number.NaN }, at('2026-12-30'))).toEqual([]);
  });

  it('two a week at most, between 8:00 and 19:00, on school days not before 16:00', () => {
    const everyDay = [0, 1, 2, 3, 4, 5, 6];
    for (const days of [everyDay, [...everyDay].reverse(), [6, 0], [1], [5, 6]])
      for (const minute of [0, 7 * 60, 10 * 60, 23 * 60])
        for (let start = 0; start < 7; start++) {
          const now = at('2026-12-28').now + start * DAY;
          const moments = nextReminders({ days, minute }, { now, tz: 0 });
          expect(moments).toHaveLength(4);
          for (const [i, moment] of moments.entries()) {
            // the third one is never in the same seven days as the first one
            if (moments[i + 2]) expect(moments[i + 2]! - moment).toBeGreaterThanOrEqual(7 * DAY);
            const hour = minuteOfDay({ now: moment, tz: 0 }) / 60;
            const weekday = new Date(moment).getUTCDay();
            expect(hour).toBeGreaterThanOrEqual(weekday % 6 === 0 ? 8 : 16);
            expect(hour).toBeLessThanOrEqual(19);
          }
        }
  });
});

describe('days and hours to choose from', () => {
  it('a school day moves the morning to the afternoon', () => {
    expect(hoursFor([6, 0])).toEqual({ from: 480, to: 1140 });
    expect(hoursFor([6, 1])).toEqual({ from: 960, to: 1140 });
    expect(minuteFor([6, 5], 600)).toBe(960);
    expect(minuteFor([6, 0], 600)).toBe(600);
  });

  it('a third day takes the place of the one that was chosen first', () => {
    expect(daysWith([6, 0], 3)).toEqual([0, 3]);
    expect(daysWith([0, 3], 0)).toEqual([3]);
    expect(daysWith([3], 3)).toEqual([]);
  });

  it('somebody who listens is told when a touch has moved more than that day', () => {
    const weekend = { days: [6, 0], minute: 600 };
    expect(movesMore({ days: [6], minute: 600 }, weekend, 0)).toBe(false);
    expect(movesMore(weekend, { days: [6], minute: 600 }, 0)).toBe(false);
    // a third day sends Saturday away
    expect(movesMore({ days: [6, 0], minute: 1020 }, { days: [0, 3], minute: 1020 }, 3)).toBe(true);
    // a school day has no mornings
    expect(movesMore({ days: [6], minute: 600 }, { days: [6, 3], minute: 960 }, 3)).toBe(true);
  });

  it('are written down as people say them', () => {
    const [en, es] = [createTranslator('en'), createTranslator('es')];
    expect(remindText(en, SUGGESTION).replace(/\u00a0/g, ' ')).toBe('Saturday and Sunday, 10:00 AM');
    expect(remindText(es, SUGGESTION)).toBe('Sábado y domingo, 10:00');
    expect(remindText(es, { days: [6, 1], minute: 990 })).toBe('Lunes y sábado, 16:30');
    expect(remindText(en, null)).toBe('Off');
  });
});

/** The part of a phone that rings. */
class Bell {
  notes = new Map<string, { title: string; body: string; at: number }>();
  questions = 0;
  answer: 'granted' | 'denied' = 'granted';
  schedule = async ({ id, ...note }: { id: string; title: string; body: string; at: number }): Promise<void> =>
    void this.notes.set(id, note);
  cancel = async (id: string): Promise<void> => void this.notes.delete(id);
  status = async () => 'unasked' as const;
  request = async () => {
    this.questions++;
    return this.answer;
  };
  get moments(): number[] {
    return [...this.notes.values()].map((note) => note.at).sort((a, b) => a - b);
  }
}

it('a new plan leaves nothing of the old one behind', async () => {
  const bell = new Bell();
  const text = { title: 'a', body: 'b' };
  await planReminders(bell, [1, 2, 3, 4], text);
  await planReminders(bell, [5, 6], text);
  expect(bell.moments).toEqual([5, 6]);
  await planReminders(bell, [], text);
  expect(bell.moments).toEqual([]);
});

describe('the reminder of a walk', () => {
  let phone: Phone;
  let bell: Bell;
  let device: StoreApi<DeviceStore>;
  let reminders: Reminders;
  let tz: number;

  const wish = (patch: Partial<DeviceSettings>): void => device.getState().change(patch);
  /** Everything that a change has set in motion has come to its end. */
  const planned = async (): Promise<string[]> => {
    await phone.settled();
    return written(bell.moments, tz);
  };
  const goOnTo = async (day: string, time: string): Promise<void> => {
    await phone.time.pass(at(day, time, tz).now - phone.time.now);
  };
  const play = (ageBand: AgeBand): void => phone.store.startGuest({ ageBand });

  beforeEach(async () => {
    phone = new Phone();
    tz = 0;
    await phone.game.open('en');
    bell = new Bell();
    device = createStore<DeviceStore>()(
      (set, get) =>
        ({
          settings: DEFAULT_SETTINGS,
          locale: 'en',
          change: (patch) =>
            set({ settings: { ...get().settings, ...patch }, ...(patch.locale ? { locale: patch.locale } : {}) }),
        }) as DeviceStore,
    );
    reminders = createReminders({
      services: { notifications: bell, clock: { now: () => phone.time.now, tz: () => tz }, local: phone.local },
      device,
      game: phone.game.store,
    });
    reminders.watch(() => void reminders.plan());
    await goOnTo('2030-01-02', '12:00'); // a Wednesday
  });

  it('is off until a grown-up switches it on, and asks the phone only then', async () => {
    play('adult');
    await reminders.plan();
    expect(DEFAULT_SETTINGS.reminder).toBeNull();
    expect(await planned()).toEqual([]);
    expect(bell.questions).toBe(0);
    expect(await askToRemind({ notifications: bell })).toBe(true);
    bell.answer = 'denied';
    expect(await askToRemind({ notifications: bell })).toBe(false);
    wish({ reminder: WEEKEND });
    expect(await planned()).toEqual(['2030-01-05 10', '2030-01-06 10', '2030-01-12 10', '2030-01-13 10']);
    wish({ reminder: null });
    expect(await planned()).toEqual([]);
  });

  it('never rings on the phone of a child, and falls silent when a child gets this one', async () => {
    for (const ageBand of ['little', 'kid', 'tween'] as const) {
      play('adult');
      wish({ reminder: WEEKEND });
      expect(await planned()).toHaveLength(4);
      play(ageBand);
      expect(await planned()).toEqual([]);
      await reminders.plan();
      expect(await planned()).toEqual([]);
    }
  });

  it('falls silent by itself after the fourth time, however long nobody opens the game', async () => {
    play('adult');
    wish({ reminder: WEEKEND });
    const all = await planned();
    expect(all).toHaveLength(4);
    // nobody opens the app: nothing is planned any more, and the last one has rung after eleven days
    await goOnTo('2031-01-02', '12:00');
    expect(await planned()).toEqual(all);
    expect(bell.moments.every((moment) => moment < phone.time.now)).toBe(true);
  });

  it('begins again from today when the game is opened', async () => {
    play('adult');
    wish({ reminder: WEEKEND });
    await planned();
    await goOnTo('2030-01-08', '12:00');
    await reminders.plan();
    expect(await planned()).toEqual(['2030-01-12 10', '2030-01-13 10', '2030-01-19 10', '2030-01-20 10']);
  });

  it('always says the same plain sentence to the one who has asked, in the language of the phone', async () => {
    play('adult');
    wish({ reminder: WEEKEND });
    await planned();
    const said = () => [...new Set([...bell.notes.values()].map(({ title, body }) => `${title}: ${body}`))];
    expect(said()).toEqual(['Mirabrilla: You asked me to remind you: a little walk together?']);
    wish({ locale: 'es' });
    await planned();
    expect(said()).toEqual(['Mirabrilla: Me pediste que te lo recordara: ¿un paseíto en familia?']);
  });

  it('nobody who is walking or has walked today is asked for a walk', async () => {
    play('adult');
    wish({ reminder: WEEKEND });
    await planned();
    await goOnTo('2030-01-05', '09:00');
    phone.run({ type: 'outing.start', together: true });
    expect((await planned())[0]).toBe('2030-01-06 10');
    // a wrong tap was no walk
    phone.run({ type: 'outing.end' });
    expect((await planned())[0]).toBe('2030-01-05 10');
    phone.run({ type: 'outing.start', together: true });
    for (let i = 0; i < 5; i++) {
      await phone.time.pass(60_000);
      phone.walk(60);
    }
    phone.run({ type: 'outing.end' });
    expect(phone.player.trail.lastDay).toBe('2030-01-05');
    expect((await planned())[0]).toBe('2030-01-06 10');
  });

  it('never comes twice on one day, also when the clock of the phone goes back', async () => {
    play('adult');
    wish({ reminder: WEEKEND });
    await planned();
    await goOnTo('2030-01-05', '10:05');
    // the end of summer time, or a journey to the west: it is five past nine once more
    tz = -60;
    await reminders.plan();
    expect((await planned())[0]).toBe('2030-01-06 10');
    // also after the app was opened a second time, and with another hour
    wish({ reminder: { ...WEEKEND, minute: 17 * 60 } });
    expect((await planned())[0]).toBe('2030-01-06 17');
  });

  it('is off again for whoever plays next on this phone', async () => {
    play('adult');
    wish({ reminder: WEEKEND });
    await planned();
    await phone.store.forget();
    expect(await planned()).toEqual([]);
    expect(device.getState().settings.reminder).toBeNull();
    play('adult');
    expect(await planned()).toEqual([]);
  });
});
