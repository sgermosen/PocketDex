/** Live configurations and festivals for tests. */
import type { Announcement, EventDef, LiveConfig } from '@game/core';
import { DAY, DEFAULT_LIVE } from '@game/core';
import { newFestival } from '../../src/live/festival.ts';

/** Noon on 16 September 2026, wherever the tests run. */
export const NOW = new Date(2026, 8, 16, 12).getTime();

export const liveWith = (patch: Partial<LiveConfig> = {}): LiveConfig => ({ ...DEFAULT_LIVE, version: 7, ...patch });

/** Passes every check as it is. */
export const festivalWith = (patch: Partial<EventDef> = {}): EventDef => ({
  ...newFestival('kite-week', 'Kite Week'),
  tagline: 'The wind has something to tell',
  description: 'Kites everywhere! Whoever walks with somebody this week finds more buttons.',
  ...patch,
});

export const announcementWith = (patch: Partial<Announcement> = {}): Announcement => ({
  id: 'thank-you',
  title: 'Thank you!',
  body: 'The globes of all families together have walked around the Earth.',
  from: NOW - DAY,
  to: NOW + 5 * DAY,
  ...patch,
});

/** Throws when somebody tries to change the value or anything inside. */
export function frozen<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    for (const part of Object.values(value)) frozen(part);
    Object.freeze(value);
  }
  return value;
}
