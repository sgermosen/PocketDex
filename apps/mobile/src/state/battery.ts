/** What the battery of this phone still has to give. The walk hears it from here, and so does the door before it. */
import { useEffect, useState } from 'react';
import { services } from '../services/index.ts';
import { isBatterySleepy } from '../services/shared/battery.ts';

/** What is left in the battery is for calling now. Until it is charged. */
export function useSleepyBattery(): boolean {
  const [sleepy, setSleepy] = useState(false);
  useEffect(() => services.device.onBattery((state) => setSleepy((before) => isBatterySleepy(before, state))), []);
  return sleepy;
}
