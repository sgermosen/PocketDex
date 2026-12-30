/** What the battery of this phone still has to give. The walk hears it from here, and so does the door before it. */
import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import { services } from '../services/index.ts';
import { isBatterySleepy } from '../services/shared/battery.ts';

/** What is left in the battery is for calling now. Until it is charged. */
export function useSleepyBattery(): boolean {
  const [sleepy, setSleepy] = useState(false);
  useEffect(() => services.device.onBattery((state) => setSleepy((before) => isBatterySleepy(before, state))), []);
  return sleepy;
}

const lowPower = createStore<{ on: boolean }>(() => ({ on: false }));
let listening = false;
/** The phone itself saves power and asks every app to do the same. */
export function useLowPower(): boolean {
  useEffect(() => {
    if (listening) return;
    // many things on stage ask, the phone tells it once, and for as long as the app lives
    listening = true;
    services.device.onLowPower((on) => lowPower.setState({ on }));
  }, []);
  return useStore(lowPower, (state) => state.on);
}
