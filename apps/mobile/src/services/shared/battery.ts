import type { BatteryState } from '../../contracts/services.ts';

/** Simulators and many computers say -1: that is "I do not know" and not "empty". */
export const batteryOf = (level: number, charging: boolean): BatteryState =>
  Number.isFinite(level) && level >= 0 ? { level: Math.min(1, level), charging } : null;

export const sameBattery = (a: BatteryState, b: BatteryState): boolean =>
  a === b || (a !== null && b !== null && a.level === b.level && a.charging === b.charging);
