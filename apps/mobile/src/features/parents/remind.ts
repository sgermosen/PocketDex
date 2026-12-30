/** Days and hours of the reminder in words. Pure. */
import type { Translator } from '@game/i18n';
import type { Reminder } from '../../contracts/state.ts';

/** As people think of them: what most families choose comes first. Numbers as in Date.getDay(). */
export const WEEKEND = [6, 0] as const;
export const SCHOOL_DAYS = [1, 2, 3, 4, 5] as const;
const IN_ORDER = [...SCHOOL_DAYS, ...WEEKEND];

/** 1 February 2026 was a Sunday. */
export const weekdayName = (t: Translator, day: number, style?: 'long' | 'short'): string =>
  t.weekday(`2026-02-0${day + 1}`, style);

/** Spanish writes its days small, but not at the beginning of a line. */
export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** "Saturday and Sunday, 10:00 AM" */
export const remindText = (t: Translator, reminder: Reminder | null): string =>
  reminder
    ? t('parents.remind.when', {
        days: capital(t.list(IN_ORDER.filter((day) => reminder.days.includes(day)).map((day) => weekdayName(t, day)))),
        time: t.time(reminder.minute),
      })
    : t('parents.remind.off');

/** Did a touch on this day change something else as well? A third day sends one away, a school day moves the morning to the afternoon. */
export const movesMore = (before: Reminder | null, after: Reminder, day: number): boolean =>
  before !== null &&
  (before.minute !== after.minute || before.days.some((one) => one !== day && !after.days.includes(one)));
