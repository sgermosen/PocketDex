/**
 * The one reminder of a walk that a grown-up can ask for: rule E6 of docs/ENGAGEMENT.md. It is off until somebody switches it on, comes on
 * two days a week at most, and only the next four are ever planned. Whoever does not open the game any more hears four of them and then
 * nothing: it cannot call anybody back. Nobody else in the app rings (tools/test/charter.test.ts).
 */
import type { Clock, PlayerState } from '@game/core';
import { BALANCE, DAY, dayKey, MINUTE, sunIsCovered } from '@game/core';
import { createTranslator } from '@game/i18n';
import type { StoreApi } from 'zustand/vanilla';
import type { NotificationService, Services, Unsubscribe } from '../contracts/services.ts';
import type { DeviceStore, GameStore, Reminder } from '../contracts/state.ts';

/** So many are planned, and never more. */
const IDS = ['walk-1', 'walk-2', 'walk-3', 'walk-4'] as const;
const DAYS_A_WEEK = 2;
/** When the last plan rings, and the last one of it that has rung already. Belongs to this phone. */
const PLAN = 'reminders';

/** What somebody finds who switches it on: the weekend, in the morning. */
export const SUGGESTION: Reminder = { days: [6, 0], minute: 10 * 60 };
/** Half an hour more or less. */
export const REMINDER_STEP = 30;

/** From Monday to Friday nobody is reminded while there is school. */
export const hoursFor = (days: readonly number[]): { from: number; to: number } => ({
  from: days.some((day) => day >= 1 && day <= 5) ? 16 * 60 : 8 * 60,
  to: 19 * 60,
});
export const minuteFor = (days: readonly number[], minute: number): number => {
  const { from, to } = hoursFor(days);
  return Math.min(to, Math.max(from, minute));
};
/** One day more or less. A third one takes the place of the one that was chosen first. */
export const daysWith = (days: readonly number[], day: number): number[] =>
  days.includes(day) ? days.filter((one) => one !== day) : [...days, day].slice(-DAYS_A_WEEK);

const { defaultOutingMinutes, outingExtendMinutes, wayHomeMinutes } = BALANCE.limits;
const A_WHOLE_WALK = (defaultOutingMinutes + outingExtendMinutes + wayHomeMinutes) * MINUTE;
/** The moon covers the sun when it rings, or before a walk that begins now is over. Every eclipse lasts longer than a walk, so none hides in between. */
const meetsAnEclipse = (at: number): boolean => sunIsCovered(at) || sunIsCovered(at + A_WHOLE_WALK);

/** 1 January 1970 was a Thursday. */
const weekdayOf = (day: number): number => (day + 4) % 7;

/**
 * The next four moments. lastDay = the last day with a walk: nobody is asked for a second one. rang = when the last one came: a phone that
 * has travelled, or the end of summer time, must not bring the same morning twice.
 */
export function nextReminders(reminder: Reminder | null, { now, tz }: Clock, lastDay = '', rang = 0): number[] {
  // whatever is written on the phone, there are never more than two a week, and nobody looks for a day that never comes
  const days = (reminder?.days ?? [])
    .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6)
    .slice(-DAYS_A_WEEK);
  const minute = minuteFor(days, reminder?.minute ?? Number.NaN);
  if (days.length === 0 || !Number.isFinite(minute)) return [];
  const today = Math.floor((now + tz * MINUTE) / DAY);
  const over = [lastDay, dayKey({ now: rang, tz })].includes(dayKey({ now, tz }));
  const moments: number[] = [];
  for (let day = over ? today + 1 : today; moments.length < IDS.length; day++) {
    const at = day * DAY + (minute - tz) * MINUTE;
    // nobody is called outside when the globe would send them home again
    if (days.includes(weekdayOf(day)) && at > now && !meetsAnEclipse(at)) moments.push(at);
  }
  return moments;
}

/** The new plan takes the place of the old one: a moment that is not needed any more goes away. */
export async function planReminders(
  notifications: Pick<NotificationService, 'schedule' | 'cancel'>,
  moments: readonly number[],
  text: { title: string; body: string },
): Promise<void> {
  for (const [i, id] of IDS.entries()) {
    const at = moments[i];
    await (at === undefined ? notifications.cancel(id) : notifications.schedule({ id, ...text, at }));
  }
}

type Ringing = Pick<Services, 'notifications'>;
/** Shows the question of the phone, if nobody has answered it yet. Only behind the switch: never call it for anything else. */
export const askToRemind = async (services: Ringing): Promise<boolean> =>
  (await services.notifications.request()) === 'granted';
/** Would the phone show a reminder at all? Asks nobody. */
export const mayRemind = async (services: Ringing): Promise<boolean> =>
  (await services.notifications.status()) === 'granted';

/** The day of the last walk. Whoever is on the way right now is walking, even if it does not count yet. */
const walkedOn = ({ outing, trail }: PlayerState, tz: number): string =>
  outing ? dayKey({ now: outing.startedAt, tz }) : trail.lastDay;

export interface ReminderDeps {
  services: Pick<Services, 'notifications' | 'clock' | 'local'>;
  device: StoreApi<DeviceStore>;
  game: StoreApi<GameStore>;
}
export interface Reminders {
  /** Plans the next four from today, or takes everything away. Whenever the app is opened. */
  plan(): Promise<void>;
  /** Plans anew when something has changed that matters: the wish, the language, a walk, whoever holds this phone. */
  watch(plan: () => void): Unsubscribe;
}

export function createReminders({ services, device, game }: ReminderDeps): Reminders {
  async function plan(): Promise<void> {
    const saved = await services.local.get<unknown>(PLAN);
    const before = Array.isArray(saved) ? saved.filter((at) => typeof at === 'number') : [];
    const { settings, locale } = device.getState();
    const { phase, player } = game.getState();
    const clock = { now: services.clock.now(), tz: services.clock.tz() };
    const rang = before.filter((at) => at <= clock.now).slice(-1);
    // on the phone of a child nothing rings, whoever has used it before
    const isGrownUp = phase === 'playing' && player.profile.ageBand === 'adult';
    const moments = isGrownUp ? nextReminders(settings.reminder, clock, walkedOn(player, clock.tz), rang[0]) : [];
    const next = [...rang, ...moments];
    if (next.join() !== before.join()) await services.local.set(PLAN, next);
    const t = createTranslator(locale);
    await planReminders(services.notifications, moments, {
      title: t('common.word.game'),
      body: t('parents.remind.note'),
    });
  }

  /** One after the other, so that the newest wish is the one that stays. */
  let line: Promise<void> = Promise.resolve();
  return {
    plan() {
      const planned = line.then(plan);
      line = planned.catch(() => undefined);
      return planned;
    },
    watch(replan) {
      const ends = [
        device.subscribe((now, before) => {
          if (now.settings.reminder !== before.settings.reminder || now.locale !== before.locale) replan();
        }),
        game.subscribe((now, before) => {
          // whoever plays here next has asked for nothing
          if (before.phase === 'playing' && now.phase === 'new' && device.getState().settings.reminder)
            device.getState().change({ reminder: null });
          if (
            now.phase !== before.phase ||
            now.player.profile.ageBand !== before.player.profile.ageBand ||
            now.player.trail.lastDay !== before.player.trail.lastDay ||
            (now.player.outing === null) !== (before.player.outing === null)
          )
            replan();
        }),
      ];
      return () => {
        for (const end of ends) end();
      };
    },
  };
}
