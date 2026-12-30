/** One print for each festival. Who draws a new one: docs/guides/ADD_A_FESTIVAL.md. */
import type { EventId } from '@game/core';
import { homeLights } from './home-lights.ts';
import type { Print } from './print.ts';

export const PRINTS: Readonly<Record<EventId, Print>> = {
  'home-lights': homeLights,
};
