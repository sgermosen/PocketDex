import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { BatteryState } from '../src/contracts/services.ts';

/** What expo-battery answers, and who listens to it. */
const phone = vi.hoisted(() => ({
  power: null as { batteryLevel: number; batteryState: number } | null,
  tell: new Set<() => void>(),
}));
vi.mock('expo-battery', () => {
  const listen = (listener: () => void) => {
    phone.tell.add(listener);
    return { remove: () => void phone.tell.delete(listener) };
  };
  return {
    BatteryState: { UNKNOWN: 0, UNPLUGGED: 1, CHARGING: 2, FULL: 3 },
    getPowerStateAsync: async () => {
      if (!phone.power) throw new Error('No battery');
      return phone.power;
    },
    addBatteryLevelListener: listen,
    addBatteryStateListener: listen,
  };
});
const { onBattery } = await import('../src/services/phone/battery.ts');

let heard: BatteryState[];
let stop = (): void => {};
const listen = async (): Promise<void> => {
  heard = [];
  stop = onBattery((state) => heard.push(state));
  await vi.advanceTimersByTimeAsync(0);
};
const set = (batteryLevel: number, batteryState = 1): void => void (phone.power = { batteryLevel, batteryState });

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  stop();
  vi.useRealTimers();
});

it('tells the state at once and after every change, and never the same twice', async () => {
  set(0.4);
  await listen();
  expect(heard).toEqual([{ level: 0.4, charging: false }]);
  set(0.4, 2);
  for (const tell of phone.tell) tell();
  await vi.advanceTimersByTimeAsync(0);
  expect(heard).toEqual([
    { level: 0.4, charging: false },
    { level: 0.4, charging: true },
  ]);
  set(1, 3);
  for (const tell of phone.tell) tell();
  await vi.advanceTimersByTimeAsync(0);
  expect(heard.at(-1)).toEqual({ level: 1, charging: true });
});

it('looks by itself, too: Android is silent until its own idea of "low"', async () => {
  set(0.16);
  await listen();
  set(0.14);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(heard).toEqual([
    { level: 0.16, charging: false },
    { level: 0.14, charging: false },
  ]);
});

it('takes "I do not know" and an error for the same, and not for an empty battery', async () => {
  set(-1, 0);
  await listen();
  expect(heard).toEqual([null]);
  stop();
  phone.power = null;
  await listen();
  expect(heard).toEqual([null]);
});

it('is silent afterwards, also when an answer was on its way', async () => {
  set(0.5);
  heard = [];
  stop = onBattery((state) => heard.push(state));
  stop();
  await vi.advanceTimersByTimeAsync(120_000);
  expect(heard).toEqual([]);
  expect(phone.tell.size).toBe(0);
});
