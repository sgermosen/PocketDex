/** Direction of the view, corrected for the way the phone is held, and smoothed. */
import { Accelerometer, DeviceMotion, Magnetometer } from 'expo-sensors';
import { Platform } from 'react-native';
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
    let stopped = false;
    let stop: () => void = () => undefined;
    const tell: Tell = (heading) => {
      if (heading === null || stopped) return;
      const calm = filter.push(heading, Date.now());
      if (calm !== null) onHeading(calm);
    };
    const start = async (): Promise<void> => {
      const motion = await DeviceMotion.isAvailableAsync().catch(() => false);
      const field = motion || (await Magnetometer.isAvailableAsync().catch(() => false));
      if (stopped) return;
      if (motion) stop = watchMotion(tell);
      else if (field) stop = watchField(tell);
    };
    start().catch(() => console.warn('The compass did not start'));
    return () => {
      stopped = true;
      stop();
    };
  },
};
