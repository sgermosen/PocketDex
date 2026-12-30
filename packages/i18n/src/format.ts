/**
 * Numbers, distances, times, prices and dates. Uses Intl where the engine has it and plain code where it does not
 * (older Hermes builds lack parts of it), so that no screen ever breaks because of a missing formatter.
 */
import type { Locale } from './locale.ts';
import { languageOf } from './locale.ts';

/** Space that never breaks a line between a number and its unit. */
const NBSP = '\u00a0';

const MONTHS: Record<Locale, readonly string[]> = {
  en: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
  es: [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
  ],
};
/** Sunday first, as computers count. */
const WEEKDAYS: Record<Locale, readonly string[]> = {
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  es: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],
};
const SYMBOLS: Record<string, string> = { EUR: '€', USD: '$', GBP: '£', MXN: '$', BRL: 'R$', JPY: '¥' };
/** Spanish-speaking regions that write 1,234.5 like English does. */
const POINT_REGIONS = ['MX', 'US', 'PR', 'GT', 'HN', 'NI', 'PA', 'PE', 'SV', 'DO', 'CU'];

export type DateStyle = 'short' | 'long' | 'full';

export interface Formats {
  /** 1234.5 -> '1,234.5'. At most `digits` decimals (default 1), without trailing zeros. */
  number(value: number, digits?: number): string;
  /** 0.85 -> '85%'. */
  percent(share: number): string;
  /** Metres -> '350 m' or '1.2 km'. */
  distance(meters: number): string;
  /** 25 -> '25 min', 70 -> '1 h 10 min'. */
  minutes(minutes: number): string;
  /** Milliseconds -> the same as minutes, rounded up so that a short walk is never "0 min". */
  duration(ms: number): string;
  /** Minutes after midnight -> '20:00' or '8:00 PM', for quiet hours. */
  time(minuteOfDay: number): string;
  /** Always a real price in a real currency (ISO code). */
  price(cents: number, currency: string): string;
  /**
   * A local day '2026-12-24', a yearly day '12-24' or a moment in milliseconds.
   * In the order of the region. short: 'Dec 24' or '24 dic', long: 'December 24' or '24 de diciembre', full: with the year.
   */
  date(day: string | number, style?: DateStyle): string;
  /** A local day '2026-12-27' -> 'Sunday' or 'domingo', short: 'Sun' or 'dom'. */
  weekday(day: string, style?: 'long' | 'short'): string;
  /** ['a', 'b', 'c'] -> 'a, b and c'. */
  list(parts: readonly string[]): string;
}

const attempt = <T>(make: () => T): T | null => {
  try {
    return make();
  } catch {
    return null;
  }
};

/** Keeps one formatter per setting: creating them is slow on phones. */
function remember<T>(make: (key: string) => T | null): (key: string) => T | null {
  const made = new Map<string, T | null>();
  return (key) => {
    let f = made.get(key);
    if (f === undefined) {
      f = attempt(() => make(key));
      made.set(key, f);
    }
    return f;
  };
}

const plainNumber = (value: number, digits: number, group: string, point: string, groupFrom: number): string => {
  const [whole = '0', part = ''] = Math.abs(value).toFixed(digits).split('.');
  const decimals = part.replace(/0+$/, '');
  const grouped = whole.length >= groupFrom ? whole.replace(/\B(?=(\d{3})+$)/g, group) : whole;
  const sign = value < 0 && /[1-9]/.test(whole + part) ? '-' : '';
  return `${sign}${grouped}${decimals ? point + decimals : ''}`;
};

interface Day {
  year: number | null;
  /** 1-12 */
  month: number;
  day: number;
}

function readDay(value: string | number): Day | null {
  if (typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
  }
  const m = /^(?:(\d{4})-)?(\d{2})-(\d{2})$/.exec(value);
  return m ? { year: m[1] ? Number(m[1]) : null, month: Number(m[2]), day: Number(m[3]) } : null;
}

export function createFormats(tag: string): Formats {
  const language = languageOf(tag);
  const commaDecimal = language === 'es' && !POINT_REGIONS.includes(tag.slice(3));
  const [group, point] = commaDecimal ? ['.', ','] : [',', '.'];
  // Spanish only groups from five digits on: 1234 but 12.345
  const groupFrom = commaDecimal ? 5 : 4;

  const numbers = remember((digits) => new Intl.NumberFormat(tag, { maximumFractionDigits: Number(digits) }));
  const prices = remember((currency) => new Intl.NumberFormat(tag, { style: 'currency', currency }));
  const dates = remember((style) => {
    const options: Intl.DateTimeFormatOptions = {
      day: 'numeric',
      month: style.startsWith('short') ? 'short' : 'long',
      ...(style.endsWith('year') ? { year: 'numeric' as const } : {}),
      timeZone: 'UTC',
    };
    return new Intl.DateTimeFormat(tag, options);
  });

  const weekdays = remember(
    (style) => new Intl.DateTimeFormat(tag, { weekday: style === 'short' ? 'short' : 'long', timeZone: 'UTC' }),
  );

  const number = (value: number, digits = 1): string => {
    const v = Number.isFinite(value) ? value : 0;
    return numbers(String(digits))?.format(v) ?? plainNumber(v, digits, group!, point!, groupFrom);
  };

  const minutes = (value: number): string => {
    const total = Math.max(0, Math.round(Number.isFinite(value) ? value : 0));
    const h = Math.floor(total / 60);
    const m = total % 60;
    const parts = [...(h ? [`${number(h)}${NBSP}h`] : []), ...(m || !h ? [`${m}${NBSP}min`] : [])];
    return parts.join(' ');
  };

  return {
    number,
    minutes,
    percent: (share) => (language === 'es' ? `${number(share * 100, 0)}${NBSP}%` : `${number(share * 100, 0)}%`),
    distance(meters) {
      const m = Math.max(0, Number.isFinite(meters) ? meters : 0);
      const near = m < 100 ? Math.round(m) : Math.round(m / 10) * 10;
      return near < 1000 ? `${number(near, 0)}${NBSP}m` : `${number(m / 1000, m < 99_950 ? 1 : 0)}${NBSP}km`;
    },
    duration: (ms) => minutes(Math.ceil(ms / 60_000)),
    time(minuteOfDay) {
      const total = (((Math.round(minuteOfDay) || 0) % 1440) + 1440) % 1440;
      const h = Math.floor(total / 60);
      const mm = String(total % 60).padStart(2, '0');
      return tag === 'en' || tag === 'en-US' ? `${h % 12 || 12}:${mm}${NBSP}${h < 12 ? 'AM' : 'PM'}` : `${h}:${mm}`;
    },
    price(cents, currency) {
      const value = (Number.isFinite(cents) ? cents : 0) / 100;
      const nice = prices(currency)?.format(value);
      if (nice) return nice;
      const amount = value.toFixed(2).replace('.', point!);
      const symbol = SYMBOLS[currency];
      if (commaDecimal || !symbol) return `${amount}${NBSP}${symbol ?? currency}`;
      return `${symbol}${amount}`;
    },
    date(value, style = 'long') {
      const d = readDay(value);
      if (!d) return String(value);
      const withYear = style === 'full' && d.year !== null;
      // 2024 was a leap year: '02-29' is a valid yearly day
      const nice = dates(`${style}${withYear ? '-year' : ''}`)?.format(
        new Date(Date.UTC(d.year ?? 2024, d.month - 1, d.day)),
      );
      if (nice) return nice;
      const month = MONTHS[language][d.month - 1] ?? String(d.month);
      const name = style === 'short' ? month.slice(0, 3) : month;
      const parts = [String(d.day), name, ...(withYear ? [String(d.year)] : [])];
      return parts.join(language === 'es' && style !== 'short' ? ' de ' : ' ');
    },
    weekday(value, style = 'long') {
      const d = readDay(value);
      // '12-24' is another weekday every year
      if (!d || d.year === null) return value;
      const at = new Date(Date.UTC(d.year, d.month - 1, d.day));
      // some regions write "dom.", which looks like the end of a sentence below a picture
      const nice = weekdays(style)?.format(at).replace(/\.$/, '');
      if (nice) return nice;
      const name = WEEKDAYS[language][at.getUTCDay()]!;
      return style === 'short' ? name.slice(0, 3) : name;
    },
    list(parts) {
      const last = parts[parts.length - 1];
      if (last === undefined) return '';
      if (parts.length === 1) return last;
      // Spanish says "e" before an "i" sound: "Ana e Inés"
      const and = language === 'en' ? 'and' : /^h?i(?!e)/i.test(last) ? 'e' : 'y';
      return `${parts.slice(0, -1).join(', ')} ${and} ${last}`;
    },
  };
}
