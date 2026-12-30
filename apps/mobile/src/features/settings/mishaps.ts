/** What went wrong lately, as the settings tell it. Pure. */
import type { Clock } from '@game/core';
import { DAY, dayKey } from '@game/core';
import type { Translator } from '@game/i18n';
import type { Stumble } from '../../nav/stumbles.ts';

export interface Mishap {
  code: string;
  day: string;
}
/** The codes that somebody could tell us, the newest first. The same mistake has the same code, and one line is enough for it. */
export function mishapsOf(stumbles: readonly Stumble[], tz: number): Mishap[] {
  const last = new Map<string, number>();
  for (const { code, at } of stumbles) last.set(code, Math.max(at, last.get(code) ?? 0));
  return [...last].sort((a, b) => b[1] - a[1]).map(([code, at]) => ({ code, day: dayKey({ now: at, tz }) }));
}

/** "Today", "Yesterday", "December 27". */
export function dayText(t: Translator, day: string, clock: Clock): string {
  if (day === dayKey(clock)) return t('common.day.today');
  if (day === dayKey({ ...clock, now: clock.now - DAY })) return t('common.day.yesterday');
  return t.date(day);
}
