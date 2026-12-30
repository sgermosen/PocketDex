/** What the room and the report of the grown-ups read out of the days. Pure. Nothing here compares children, and nothing asks for more. */
import type { FamilyReport, FamilyTrail, PlayerState, ReportDay, Species } from '@game/core';
import { daysBetween, hash32, MINUTE } from '@game/core';
import type { Translator } from '@game/i18n';

/** So many days the server is asked for. The week is the end of the same list. */
export const SPAN = { week: 7, month: 30 } as const;
export type Span = keyof typeof SPAN;

export type Measure = 'meters' | 'minutes' | 'talks';
export type Sums = Pick<ReportDay, 'meters' | 'minutes' | 'purified' | 'talks'>;

/** Every member has the same days, oldest first, and the last one is today. null = the server knows nothing about this player yet. */
export const daysOf = (report: FamilyReport | null, playerId: string | null): readonly ReportDay[] | null => {
  const days = report?.members.find((one) => one.playerId === playerId)?.days;
  return days?.length ? days : null;
};
/** The last entry, never a day that this phone has counted by itself: the days come from the phones of the children. */
export const today = (report: FamilyReport | null, playerId: string | null): ReportDay | null =>
  daysOf(report, playerId)?.at(-1) ?? null;

/**
 * Which day is "today". The report says it, because the days come from other phones. Only numbers of yesterday that are still here without a
 * connection must not be called "today": then the clock of this phone (`here`) is right.
 */
export function dayOf(report: FamilyReport | null, here: string, fresh: boolean): string {
  const told = report?.members[0]?.days.at(-1)?.dayKey;
  return told && (fresh || told > here) ? told : here;
}

/** Children first, then whoever holds this phone: in a family without children the first card is their own. */
export const inOrder = <One extends { playerId: string; role: 'adult' | 'kid' }>(
  members: readonly One[],
  own: string,
): One[] => {
  const place = ({ playerId, role }: One): number => (role === 'kid' ? 0 : playerId === own ? 1 : 2);
  return [...members].sort((a, b) => place(a) - place(b));
};

/** The day that lies on this phone, for a guest and on the phone of a child. A new day begins with the first thing that somebody does. */
export function ownDay(day: PlayerState['day'], dayKey: string): ReportDay {
  const { meters, activeMs, purified, talks } = day;
  return day.dayKey === dayKey
    ? { dayKey, meters, minutes: Math.round(activeMs / MINUTE), purified, talks }
    : { dayKey, meters: 0, minutes: 0, purified: 0, talks: 0 };
}

/** The newest day on which anybody of the family has walked. Without a report (a guest, a child) the phone knows its own last walk. */
export function lastWalk(
  report: FamilyReport | null,
  trail: Pick<FamilyTrail, 'lastDay'> | null,
): { day: string } | null {
  const walked = report?.members.flatMap(({ days }) => days.filter((one) => one.meters > 0).map((one) => one.dayKey));
  const day = walked ? walked.sort().at(-1) : trail?.lastDay;
  return day ? { day } : null;
}

const SHORT_MINUTES = 10;
/** Metres are only counted on foot. Whoever played from the sofa was on an outing as well. */
const wasOut = ({ meters, minutes }: Sums): boolean => meters > 0 || minutes > 0;

/** Nothing at all, not even a talk about the album. */
export const isEmpty = (day: ReportDay): boolean => !wasOut(day) && day.purified === 0 && day.talks === 0;

export function sums(days: readonly ReportDay[]): Sums {
  const all: Sums = { meters: 0, minutes: 0, purified: 0, talks: 0 };
  for (const day of days) for (const key of Object.keys(all) as (keyof Sums)[]) all[key] += day[key];
  return all;
}

/** Heights from 0 to 1. The largest day of this child fills the picture, so nobody is measured against anybody else. */
export function bars(days: readonly ReportDay[], measure: Measure): number[] {
  const most = Math.max(0, ...days.map((day) => day[measure]));
  return days.map((day) => (most > 0 ? day[measure] / most : 0));
}

export type Hint = 'rest' | 'talk' | 'short' | 'fine';
/** One idea for the next time. It never says that something was wrong. */
export function hint(days: readonly ReportDay[]): Hint {
  const outings = days.filter(wasOut);
  if (outings.length === 0) return 'rest';
  if (days.every((day) => day.talks === 0)) return 'talk';
  return outings.every((day) => day.minutes < SHORT_MINUTES) ? 'short' : 'fine';
}

/** A question for the way to bed. The same one all day, and another one for the next child. Those of a festival belong to their season. */
export function questionFor(
  playerId: string,
  dayKey: string,
  species: readonly Pick<Species, 'askTogether' | 'eventId'>[],
): string | null {
  const known = species.filter((one) => one.askTogether && !one.eventId);
  return known[hash32('tonight', playerId, dayKey) % known.length]?.askTogether ?? null;
}

// ---------------------------------------------------------------- in words

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** "Last walk: Sunday". A weekday is only clear within one week, and what is older than the report is not said at all. */
export function lastWalkText(t: Translator, day: string, now: string): string | null {
  const ago = daysBetween(day, now);
  if (ago >= SPAN.month) return null;
  if (ago <= 0) return t('parents.last.today');
  if (ago === 1) return t('parents.last.yesterday');
  return t('parents.last.day', { day: ago < SPAN.week ? t.weekday(day) : t.date(day) });
}

/** "Today", "Yesterday", "Sunday, December 27". Stands in front of numbers. */
export function dayName(t: Translator, day: string, now: string): string {
  const ago = daysBetween(day, now);
  if (ago === 0) return t('common.day.today');
  if (ago === 1) return t('common.day.yesterday');
  return capital(`${t.weekday(day)}, ${t.date(day)}`);
}

export const measureText = (t: Translator, measure: Measure, value: number): string =>
  measure === 'meters'
    ? t.distance(value)
    : measure === 'minutes'
      ? t.minutes(value)
      : t('parents.talks', { count: value });

/** "Today: 1.2 km, 34 min". */
export function todayText(t: Translator, day: ReportDay): string {
  const { meters, minutes } = day;
  if (!wasOut(day)) return t('parents.today.none');
  if (meters === 0) return t('parents.today.minutes', { minutes: t.minutes(minutes) });
  return t('parents.today.walk', {
    numbers: [t.distance(meters), ...(minutes > 0 ? [t.minutes(minutes)] : [])].join(', '),
  });
}

/** Everything about one day behind a touch: "1.2 km, 34 min, 2 talks". */
export function dayText(t: Translator, day: ReportDay): string {
  const parts = [
    ...(day.meters > 0 ? [t.distance(day.meters)] : []),
    ...(day.minutes > 0 ? [t.minutes(day.minutes)] : []),
    ...(day.talks > 0 ? [t('parents.talks', { count: day.talks })] : []),
  ];
  return parts.length > 0 ? parts.join(', ') : t('parents.report.noOuting');
}
