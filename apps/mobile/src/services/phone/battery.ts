/** The battery of this phone. It needs no permission, and nothing of it leaves the phone. */
import * as Battery from 'expo-battery';
import type { DeviceService } from '../../contracts/services.ts';
import { batteryOf, sameBattery } from '../shared/battery.ts';

/** Android tells an app only when the phone itself finds its battery low, which may be later than we want to know it. */
const LOOK_MS = 60_000;

export const onBattery: DeviceService['onBattery'] = (listener) => {
  let known: ReturnType<typeof batteryOf> | undefined;
  let newest = 0;
  const look = async (): Promise<void> => {
    const mine = ++newest;
    const state = await Battery.getPowerStateAsync()
      .then(({ batteryLevel, batteryState }) =>
        batteryOf(
          batteryLevel,
          batteryState === Battery.BatteryState.CHARGING || batteryState === Battery.BatteryState.FULL,
        ),
      )
      .catch(() => null);
    if (mine !== newest || (known !== undefined && sameBattery(known, state))) return;
    known = state;
    listener(state);
  };
  const again = (): void => void look();
  again();
  const watching = [Battery.addBatteryLevelListener(again), Battery.addBatteryStateListener(again)];
  const timer = setInterval(again, LOOK_MS);
  return () => {
    // whatever is still on its way comes too late
    newest = Number.POSITIVE_INFINITY;
    clearInterval(timer);
    for (const one of watching) one.remove();
  };
};

export const onLowPower: DeviceService['onLowPower'] = (listener) => {
  // whoever switches it while the first answer is on its way is right
  let told = false;
  const watching = Battery.addLowPowerModeListener(({ lowPowerMode }) => {
    told = true;
    listener(lowPowerMode);
  });
  Battery.isLowPowerModeEnabledAsync()
    .then((on) => {
      if (!told) listener(on);
    })
    .catch(() => undefined);
  return () => {
    told = true;
    watching.remove();
  };
};
