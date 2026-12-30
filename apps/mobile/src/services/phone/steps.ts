/**
 * Steps from the phone's own step counter. It keeps counting while the screen is off, so steps in the pocket arrive
 * together when the app comes back. Phones without a counter use the accelerometer, only while the app is open.
 */
import { Pedometer } from 'expo-sensors';
import type { Permission, StepService } from '../../contracts/services.ts';
import { AccelerationSteps, StepMeter } from '../shared/step-meter.ts';
import { feelsPushes, onPush } from './motion.ts';
import { permissionOnTouch } from './permission.ts';

let counter: Promise<boolean> | null = null;
const hasCounter = (): Promise<boolean> => {
  counter ??= Pedometer.isAvailableAsync().catch(() => false);
  return counter;
};

async function status(ask: boolean): Promise<Permission> {
  // no counter: the accelerometer needs no permission
  if (!(await hasCounter())) return (await feelsPushes()) ? 'granted' : 'unavailable';
  return permissionOnTouch(ask ? await Pedometer.requestPermissionsAsync() : await Pedometer.getPermissionsAsync());
}

function watchCounter(tell: (steps: number) => void): () => void {
  const meter = new StepMeter();
  const subscription = Pedometer.watchStepCount(({ steps }) => tell(meter.push(steps)));
  return () => subscription.remove();
}

function watchPushes(tell: (steps: number) => void): () => void {
  const steps = new AccelerationSteps();
  return onPush((size, t) => tell(steps.push(0, 0, size, t)));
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
        if (!stopped) stop = available ? watchCounter(tell) : watchPushes(tell);
      })
      .catch(() => console.warn('Counting steps did not start'));
    return () => {
      stopped = true;
      stop();
    };
  },
};
