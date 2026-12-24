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

const local = (c: Clock): Date => new Date(c.now + c.tz * MINUTE);
const pad = (n: number): string => String(n).padStart(2, '0');

/** 'YYYY-MM-DD' in local time. */
export function dayKey(c: Clock): string {
  const d = local(c);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** 'MM-DD' in local time. */
export const monthDay = (c: Clock): string => dayKey(c).slice(5);

/** ISO week, 'YYYY-Www', in local time. Weeks start on Monday. */
export function weekKey(c: Clock): string {
  const d = local(c);
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((date.getTime() - yearStart) / DAY + 1) / 7);
  return `${date.getUTCFullYear()}-W${pad(week)}`;
}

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
