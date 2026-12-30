/** Numbers, money, distances and dates, written the same way on every page. */
import type { Price } from '@game/core';

/** Store prices are set in this currency; families may pay in their own. */
const CURRENCY = (import.meta.env.VITE_CURRENCY as string | undefined) || 'USD';

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const oneDigit = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const twoDigits = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const cash = new Intl.NumberFormat('en-US', { style: 'currency', currency: CURRENCY });
const cashRound = new Intl.NumberFormat('en-US', { style: 'currency', currency: CURRENCY, maximumFractionDigits: 0 });

export const number = (value: number): string => whole.format(value);
/** 0.1, 4.3 and 43. Without its digit a small average would read like nothing, or like the one before. */
export const averaged = (value: number): string => (value < 10 ? oneDigit : whole).format(value);
/** At most two digits behind the point: 1.25 */
export const decimal = (value: number): string => twoDigits.format(value);
/** 12.9K, 4.2M; small numbers stay as they are. */
export const short = (value: number): string =>
  Math.abs(value) < 10_000 ? whole.format(value) : compact.format(value);
export const signed = (value: number): string =>
  value > 0 ? `+${whole.format(value)}` : whole.format(value).replace('-', '−');

export const money = (cents: number): string => cash.format(cents / 100);
/** Without cents where they say nothing: big sums and round numbers on an axis. */
export const moneyShort = (cents: number): string =>
  Math.abs(cents) >= 100_000 || cents % 100 === 0 ? cashRound.format(cents / 100) : cash.format(cents / 100);

export const price = (value: Price): string =>
  value.currency === 'real' ? money(value.cents) : `${number(value.amount)} buttons`;

export const kilometres = (km: number): string => `${km < 100 ? oneDigit.format(km) : whole.format(km)} km`;
/** 850 m, 1.2 km */
export const distance = (metres: number): string =>
  metres < 1000 ? `${whole.format(metres)} m` : `${twoDigits.format(metres / 1000)} km`;

export const percent = (share: number, digits = 0): string =>
  new Intl.NumberFormat('en-US', {
    style: 'percent',
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(share);

const SIZES = ['B', 'KB', 'MB', 'GB'] as const;
/** 640 B, 76.0 KB, 412 KB, 1.3 MB: always about three digits, so that a column of sizes is easy to compare. */
export function bytes(size: number): string {
  let value = size;
  let unit = 0;
  // 999.5 would be written as 1000 of the smaller unit
  while (value >= 999.5 && unit < SIZES.length - 1) {
    value /= 1000;
    unit++;
  }
  const digits = unit > 0 && value < 99.95 ? 1 : 0;
  return `${value.toFixed(digits)} ${SIZES[unit]}`;
}

export function duration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return `${Math.max(0, Math.floor(seconds))} s`;
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h ${minutes % 60} min`;
  return `${Math.floor(hours / 24)} days`;
}

export const plural = (count: number, one: string, many = `${one}s`): string =>
  `${number(count)} ${count === 1 ? one : many}`;

// ---------------------------------------------------------------- dates

const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const dayUtc = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const dayShortUtc = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const weekdayUtc = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/** With non-breaking spaces: a line may only end between the date and the time. */
const unbroken = (text: string): string => text.replaceAll(' ', '\u00a0');

export const date = (at: number): string => unbroken(day.format(at));
export const dateTime = (at: number): string => `${date(at)}, ${time.format(at)}`;

const parseDay = (dayKey: string): number => Date.parse(`${dayKey}T12:00:00Z`);
/** Day keys ('2026-12-24') are local days of the player and are never shifted. */
export const dayOf = (dayKey: string): string => unbroken(dayUtc.format(parseDay(dayKey)));
export const dayOfShort = (dayKey: string): string => dayShortUtc.format(parseDay(dayKey));
export const dayOfWeek = (dayKey: string): string => weekdayUtc.format(parseDay(dayKey));
/** '12-24' -> 24 Dec */
export const monthDay = (key: string): string => dayShortUtc.format(Date.parse(`2024-${key}T12:00:00Z`));

export const minuteOfDay = (minute: number): string =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;

/** Time zone of this computer, for the note above lists with times. */
export const timeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

const STEPS: Array<[limit: number, size: number, name: string]> = [
  [60, 1, 'second'],
  [60, 60, 'minute'],
  [24, 3600, 'hour'],
  [30, 86_400, 'day'],
  [12, 2_592_000, 'month'],
];

/** 'just now', '5 minutes ago', 'in 3 days' */
export function fromNow(at: number, now = Date.now()): string {
  const seconds = Math.round((now - at) / 1000);
  const size = Math.abs(seconds);
  if (size < 45) return 'just now';
  for (const [limit, unit, name] of STEPS) {
    const count = Math.round(size / unit);
    if (count < limit) return seconds > 0 ? `${plural(count, name)} ago` : `in ${plural(count, name)}`;
  }
  return date(at);
}

/** First characters of a long id, enough to recognise it. */
export const shortId = (id: string): string => (id.length > 12 ? `${id.slice(0, 8)}…` : id);
