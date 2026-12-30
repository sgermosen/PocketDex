/** Spans of time in words, for people who look after the server. */
import { DAY, HOUR, MINUTE } from '@game/core';

const UNITS = [
  { name: 'day', ms: DAY },
  { name: 'hour', ms: HOUR },
  { name: 'minute', ms: MINUTE },
];

const count = (ms: number, unit: { name: string; ms: number }): string => {
  const number = Math.max(1, Math.floor(ms / unit.ms));
  return `${number} ${unit.name}${number === 1 ? '' : 's'}`;
};

/** How long something takes already: "45 minutes", "2 hours", "1 day". Always rounded down, never below a minute. */
export const spanOf = (ms: number): string => count(ms, UNITS.find((unit) => ms >= unit.ms) ?? UNITS.at(-1)!);

/** How often something happens: "every 10 minutes", "every hour", "every 36 hours". */
export const every = (ms: number): string =>
  `every ${count(ms, UNITS.find((unit) => ms >= unit.ms && ms % unit.ms === 0) ?? UNITS.at(-1)!)}`.replace(' 1 ', ' ');
