/** Direction of the view, corrected for the way the phone is held, and smoothed. */
import { Accelerometer, DeviceMotion, Magnetometer } from 'expo-sensors';
import { AppState, Platform } from 'react-native';
import type { CompassService } from '../../contracts/services.ts';
import type { Frame, Vec3 } from '../shared/heading.ts';
import { HeadingFilter, headingFromField, headingOf } from '../shared/heading.ts';

const INTERVAL = 50;
const FRAME: Frame = Platform.OS === 'ios' ? 'right-north' : 'top-north';

type Tell = (heading: number | null) => void;

function watchMotion(tell: Tell): () => void {
  DeviceMotion.setUpdateInterval(INTERVAL);
  // Android sends the first events before the rotation is known
  const subscription = DeviceMotion.addListener((m) => tell(m.rotation ? headingOf(m.rotation, FRAME) : null));
  return () => subscription.remove();
}

/** Phones without a gyroscope: gravity from the accelerometer, north from the magnetic field. */
function watchField(tell: Tell): () => void {
  // both systems report the same axes, but Android measures the push of the ground and iOS the pull of the Earth
  const sign = Platform.OS === 'ios' ? -1 : 1;
  let up: Vec3 | null = null;
  Accelerometer.setUpdateInterval(INTERVAL);
  Magnetometer.setUpdateInterval(INTERVAL);
  const gravity = Accelerometer.addListener(({ x, y, z }) => {
    const now = { x: x * sign, y: y * sign, z: z * sign };
    up = up
      ? { x: up.x + (now.x - up.x) * 0.15, y: up.y + (now.y - up.y) * 0.15, z: up.z + (now.z - up.z) * 0.15 }
      : now;
  });
  const field = Magnetometer.addListener((f) => tell(up && headingFromField(up, f)));
  return () => {
    gravity.remove();
    field.remove();
  };
}

export const compass: CompassService = {
  watch(onHeading) {
    const filter = new HeadingFilter();
    const tell: Tell = (heading) => {
      const calm = heading === null ? null : filter.push(heading, Date.now());
      if (calm !== null) onHeading(calm);
    };
    let sensor: ((tell: Tell) => () => void) | null = null;
    let stop: (() => void) | null = null;
    const listen = (wanted: boolean): void => {
      if (wanted) stop ??= sensor?.(tell) ?? null;
      else {
        stop?.();
        stop = null;
      }
    };
    // away from the front Expo stops the sensors of Android, but goes on telling their last value for every picture of the screen
    const watching = AppState.addEventListener('change', (state) => listen(state !== 'background'));
    let stopped = false;
    const start = async (): Promise<void> => {
      const motion = await DeviceMotion.isAvailableAsync().catch(() => false);
      const field = motion || (await Magnetometer.isAvailableAsync().catch(() => false));
      if (stopped) return;
      sensor = motion ? watchMotion : field ? watchField : null;
      listen(AppState.currentState !== 'background');
    };
    start().catch(() => console.warn('The compass did not start'));
    return () => {
      stopped = true;
      watching.remove();
      listen(false);
    };
  },
};
