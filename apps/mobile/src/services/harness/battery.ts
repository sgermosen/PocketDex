/** The battery of the pretend phone. Changed by __game.battery(...). */
import { createStore } from 'zustand/vanilla';
import type { BatteryState, DeviceService } from '../../contracts/services.ts';

export const pretendBattery = createStore<{ now: BatteryState }>(() => ({ now: { level: 0.8, charging: false } }));

export const onBattery: DeviceService['onBattery'] = (listener) => {
  listener(pretendBattery.getState().now);
  return pretendBattery.subscribe(({ now }) => listener(now));
};
