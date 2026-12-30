/** What a grown-up can decide, as plain values: the steps of every control, and what is different from the usual rules of an age. */
import type { AgeBand, SafetySettings, WalkMode } from '@game/core';
import { BALANCE, defaultSafety, KID_BANDS } from '@game/core';
import type { Translator } from '@game/i18n';

/** What belongs to one player. Money belongs to the whole family. */
export type OwnRules = Omit<SafetySettings, 'purchases' | 'monthlyCapCents'>;
type Modes = Record<WalkMode, boolean>;

const QUARTER = 15;
const DAY_MINUTES = 24 * 60;
/** Small legs, with a stop at every snail. */
const METRES_A_MINUTE = 50;

export type KidBand = Exclude<AgeBand, 'adult'>;
/** What this page offers. Nobody becomes a grown-up by it: that would take every rule away, and children find the page as well. */
export const CHILD_AGES: readonly KidBand[] = ['little', 'kid', 'tween'];
/** A grown-up is older than every child. */
export const isOlder = (next: KidBand, now: AgeBand): boolean =>
  isChild(now) && CHILD_AGES.indexOf(next) > CHILD_AGES.indexOf(now as KidBand);
export const isChild = (ageBand: AgeBand): boolean => KID_BANDS.includes(ageBand);

const range = (from: number, to: number, step: number): number[] =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

/** Minutes for one day. The last place of a grown-up is 0: no limit. */
export const minuteSteps = (ageBand: AgeBand): number[] => [
  ...range(QUARTER, 240, QUARTER),
  ...(isChild(ageBand) ? [] : [0]),
];
export const OUTING_STEPS: readonly number[] = range(15, 60, 5);
/** From 1 km on nobody writes 50 metres any more: "1.1 km" must not stand there twice. */
export const SIZE_STEPS: readonly number[] = [
  ...range(BALANCE.reach.minGlobeM, 1000, 50),
  ...range(1100, BALANCE.reach.maxGlobeM, 100),
];

/** The place on a slider that is closest to a value. No limit is more than every number, also where it is not on offer. */
export function placeOf(steps: readonly number[], value: number): number {
  const none = steps.indexOf(0);
  if (value === 0) return none < 0 ? steps.length - 1 : none;
  let best = 0;
  for (const [i, step] of steps.entries())
    if (step !== 0 && Math.abs(step - value) < Math.abs(steps[best]! - value)) best = i;
  return best;
}

/** As people say it: "1 hour and 15 minutes". The short form with "1 h" is only for the number at the right. */
export function saidTime(minutes: number, t: Translator): string {
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
  const said = t.list([
    ...(hours ? [t('common.count.hours', { count: hours })] : []),
    ...(rest || !hours ? [t('common.count.minutes', { count: rest })] : []),
  ]);
  // a number never stands alone at the end of a line
  return said.replace(/(\d) /g, '$1\u00a0');
}

export const minutesOnFoot = (metres: number): number => Math.max(1, Math.round(metres / METRES_A_MINUTE));

/** All three ways after a change: the server wants them together. null = this would switch off the last one. */
export function allModes(rules: Pick<SafetySettings, 'modes'>, mode: WalkMode, on: boolean): Modes | null {
  const modes = { ...rules.modes, [mode]: on };
  return modes.steps || modes.gps || modes.stroll ? modes : null;
}

// ---------------------------------------------------------------- quiet hours

export const hasQuiet = ({ quietFrom, quietTo }: Pick<SafetySettings, 'quietFrom' | 'quietTo'>): boolean =>
  quietFrom !== quietTo;

/** A quarter of an hour earlier or later, over midnight too. Never the same as the other end: that would mean "no quiet hours". */
export function quarterFrom(minute: number, other: number, direction: 1 | -1): number {
  const step = (from: number): number => (from + direction * QUARTER + DAY_MINUTES) % DAY_MINUTES;
  const next = step(minute);
  return next === other ? step(next) : next;
}

export const quietLabel = (from: number, to: number, t: Translator): string =>
  from === to ? t('rules.quiet.none') : t('rules.quiet.text', { from: t.time(from), to: t.time(to) });

// ---------------------------------------------------------------- the usual rules

/** The rules with which this age begins. */
export function freshStart(ageBand: AgeBand): OwnRules {
  const { purchases: _, monthlyCapCents: __, ...own } = defaultSafety(ageBand);
  return own;
}

/** Which rules differ from the usual ones of this age. */
export function changed(rules: SafetySettings, ageBand: AgeBand): Array<keyof OwnRules> {
  const usual = freshStart(ageBand);
  const none = !hasQuiet(rules) && !hasQuiet(usual);
  return (Object.keys(usual) as Array<keyof OwnRules>).filter((key) => {
    if (key === 'modes') return (Object.keys(usual.modes) as WalkMode[]).some((m) => usual.modes[m] !== rules.modes[m]);
    if (none && (key === 'quietFrom' || key === 'quietTo')) return false;
    return rules[key] !== usual[key];
  });
}
