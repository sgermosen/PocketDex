/** Which festivals are on. Festivals come back every year; nothing here ever counts down. */
import type { EventDef, GameContent } from './content-types.ts';
import type { Clock } from './time.ts';
import { DAY, dayKey, inYearlyWindow, monthDay } from './time.ts';

export function isEventActive(event: EventDef, clock: Clock): boolean {
  const w = event.window;
  if ('start' in w) return inYearlyWindow(monthDay(clock), w.start, w.end);
  const today = dayKey(clock);
  return today >= w.from && today <= w.to;
}

export const activeEvents = (content: GameContent, clock: Clock): EventDef[] =>
  content.events.filter((e) => isEventActive(e, clock));

/** Next festival that is not on yet, and the days until it starts. */
export function nextEvent(content: GameContent, clock: Clock): { event: EventDef; days: number } | null {
  for (let days = 1; days <= 366; days++) {
    const then = { now: clock.now + days * DAY, tz: clock.tz };
    const event = content.events.find((e) => isEventActive(e, then) && !isEventActive(e, clock));
    if (event) return { event, days };
  }
  return null;
}

/** Identifies one yearly run of a festival, so that its quests restart next year. */
export function eventRun(event: EventDef, clock: Clock): string {
  const today = dayKey(clock);
  const year = Number(today.slice(0, 4));
  if (!('start' in event.window)) return `${event.id}:${event.window.from}`;
  const wraps = event.window.start > event.window.end;
  return `${event.id}:${wraps && monthDay(clock) <= event.window.end ? year - 1 : year}`;
}
