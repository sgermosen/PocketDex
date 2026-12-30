/** Local-calendar helpers. The engine receives `now` and `tz`; it never reads the clock. */
import type { Daypart } from './ids.ts';

export interface Clock {
  /** Epoch milliseconds. */
  now: number;
  /** Minutes to add to UTC to get local time. */
  tz: number;
}

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** Local times on Earth lie between UTC-12 and UTC+14. */
const MAX_TZ = 14 * 60;
const EARLIEST = Date.UTC(2000, 0, 1);
const LATEST = Date.UTC(2200, 0, 1);

export const isClock = (c: Clock): boolean =>
  Number.isFinite(c.now) && c.now >= EARLIEST && c.now < LATEST && Number.isInteger(c.tz) && Math.abs(c.tz) <= MAX_TZ;

const local = (c: Clock): Date => new Date(c.now + c.tz * MINUTE);
const pad = (n: number): string => String(n).padStart(2, '0');

/** Every command asks for the same few days and weeks again and again, and writing them down is slow. */
function remember<K, V>(work: (key: K) => V): (key: K) => V {
  const known = new Map<K, V>();
  return (key) => {
    const old = known.get(key);
    if (old !== undefined) return old;
    if (known.size >= 400) known.clear();
    const made = work(key);
    known.set(key, made);
    return made;
  };
}

const nameOfDay = remember((day: number): string => {
  const d = new Date(day * DAY);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
});

/** 'YYYY-MM-DD' in local time. */
export const dayKey = (c: Clock): string => nameOfDay(Math.floor((c.now + c.tz * MINUTE) / DAY));

/** A day that the calendar knows. Date.parse alone makes the 2nd of March out of the 30th of February. */
export const isDayKey = (text: string): boolean =>
  /^\d{4}-\d\d-\d\d$/.test(text) && nameOfDay(Date.parse(`${text}T00:00:00Z`) / DAY) === text;

/** 'MM-DD' in local time. */
export const monthDay = (c: Clock): string => dayKey(c).slice(5);

/** Noon of a day key. For everything that depends on the day only. */
export const clockOfDay = (day: string): Clock => ({ now: Date.parse(`${day}T12:00:00Z`), tz: 0 });

/** ISO week of a day key, 'YYYY-Www'. Weeks start on Monday. */
export const weekOf = remember((day: string): string => {
  const date = new Date(`${day}T00:00:00Z`);
  // the Thursday of a week decides which year the week belongs to
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((date.getTime() - yearStart) / DAY + 1) / 7);
  return `${date.getUTCFullYear()}-W${pad(week)}`;
});

/** ISO week in local time. */
export const weekKey = (c: Clock): string => weekOf(dayKey(c));

export function minuteOfDay(c: Clock): number {
  const d = local(c);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export function daypart(c: Clock): Daypart {
  const m = minuteOfDay(c);
  if (m >= 5 * 60 && m < 8 * 60) return 'dawn';
  if (m >= 8 * 60 && m < 17 * 60) return 'day';
  if (m >= 17 * 60 && m < 20 * 60) return 'dusk';
  return 'night';
}

/** Whole local days between two day keys (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);
}

/** Is `minute` inside [from, to)? Handles windows that cross midnight. from === to means "never". */
export function inDailyWindow(minute: number, from: number, to: number): boolean {
  if (from === to) return false;
  return from < to ? minute >= from && minute < to : minute >= from || minute < to;
}

/** Is 'MM-DD' inside an inclusive yearly window? Handles windows that cross new year. */
export function inYearlyWindow(md: string, start: string, end: string): boolean {
  return start <= end ? md >= start && md <= end : md >= start || md <= end;
}
