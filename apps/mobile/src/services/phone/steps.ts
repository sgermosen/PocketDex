/**
 * Steps from the phone's own step counter. It keeps counting while the screen is off, so steps in the pocket arrive
 * together when the app comes back. Phones without a counter use the accelerometer, only while the app is open.
 */
import { Accelerometer, Pedometer } from 'expo-sensors';
import { Platform } from 'react-native';
import type { Permission, StepService } from '../../contracts/services.ts';
import { AccelerationSteps, StepMeter } from '../shared/step-meter.ts';
import { permissionOnTouch } from './permission.ts';

let counter: Promise<boolean> | null = null;
const hasCounter = (): Promise<boolean> => {
  counter ??= Pedometer.isAvailableAsync().catch(() => false);
  return counter;
};

async function status(ask: boolean): Promise<Permission> {
  // no counter: the accelerometer needs no permission
  if (!(await hasCounter())) return (await Accelerometer.isAvailableAsync()) ? 'granted' : 'unavailable';
  return permissionOnTouch(ask ? await Pedometer.requestPermissionsAsync() : await Pedometer.getPermissionsAsync());
}

function watchCounter(tell: (steps: number) => void): () => void {
  const meter = new StepMeter();
  const subscription = Pedometer.watchStepCount(({ steps }) => tell(meter.push(steps)));
  return () => subscription.remove();
}

/**
 * Android's part of the library leaves out every push that is handed over too soon after the one before. A phone that is busy drawing hands over a
 * whole second at once, so all but the first of it would be lost. It listens only five times in a second there (no HIGH_SAMPLING_RATE_SENSORS), so
 * nothing has to be left out.
 */
const EVERY_MS = Platform.OS === 'android' ? -1 : 40;

function watchAcceleration(tell: (steps: number) => void): () => void {
  const steps = new AccelerationSteps();
  Accelerometer.setUpdateInterval(EVERY_MS);
  // The clock of the sensor, not ours: while the phone draws, a second of walking arrives in one bunch, and two steps in the same moment are shaking.
  const subscription = Accelerometer.addListener(({ x, y, z, timestamp }) =>
    tell(steps.push(x, y, z, timestamp * 1000)),
  );
  return () => subscription.remove();
}

export const steps: StepService = {
  status: () => status(false),
  request: () => status(true),
  watch(onSteps) {
    let stopped = false;
    let stop: () => void = () => undefined;
    const tell = (count: number): void => {
      if (count > 0 && !stopped) onSteps({ steps: count, t: Date.now() });
    };
    hasCounter()
      .then((available) => {
        if (!stopped) stop = available ? watchCounter(tell) : watchAcceleration(tell);
      })
      .catch(() => console.warn('Counting steps did not start'));
    return () => {
      stopped = true;
      stop();
    };
  },
};
