import { BALANCE } from '@game/core';
import type { BatteryState } from '../../contracts/services.ts';

/** Simulators and many computers say -1: that is "I do not know" and not "empty". */
export const batteryOf = (level: number, charging: boolean): BatteryState =>
  Number.isFinite(level) && level >= 0 ? { level: Math.min(1, level), charging } : null;

export const sameBattery = (a: BatteryState, b: BatteryState): boolean =>
  a === b || (a !== null && b !== null && a.level === b.level && a.charging === b.charging);

/** Sleepy below one number, awake again above another: a battery that swings between 14 and 15 percent changes nothing on the screen. */
export function isBatterySleepy(before: boolean, state: BatteryState): boolean {
  if (!state) return before;
  const { batterySleepy, batteryRested } = BALANCE.limits;
  return !state.charging && state.level < (before ? batteryRested : batterySleepy);
}
