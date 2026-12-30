/** The battery of the pretend phone. Changed by __game.battery(...) and __game.lowPower(...). */
import { createStore } from 'zustand/vanilla';
import type { BatteryState, DeviceService } from '../../contracts/services.ts';

export const pretendBattery = createStore<{ now: BatteryState; lowPower: boolean }>(() => ({
  now: { level: 0.8, charging: false },
  lowPower: false,
}));

export const onBattery: DeviceService['onBattery'] = (listener) => {
  listener(pretendBattery.getState().now);
  return pretendBattery.subscribe(({ now }) => listener(now));
};
export const onLowPower: DeviceService['onLowPower'] = (listener) => {
  listener(pretendBattery.getState().lowPower);
  return pretendBattery.subscribe(({ lowPower }) => listener(lowPower));
};
