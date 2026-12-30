/** Direction of the view, corrected for the way the phone is held, and smoothed. */
import { AppState, Platform } from 'react-native';
import type { CompassService } from '../../contracts/services.ts';
import type { Frame, Vec3 } from '../shared/heading.ts';
import { HeadingFilter, headingFromField, headingOf } from '../shared/heading.ts';
import { feelsField, feelsTurns, onField, onTurn } from './motion.ts';

const FRAME: Frame = Platform.OS === 'ios' ? 'right-north' : 'top-north';

type Tell = (heading: number | null, t: number) => void;

const watchTurns = (tell: Tell, refuse: () => void): (() => void) =>
  onTurn((rotation, t) => tell(rotation && headingOf(rotation, FRAME), t), refuse);

/** Phones without a gyroscope: gravity from the accelerometer, north from the magnetic field. */
function watchField(tell: Tell): () => void {
  let up: Vec3 | null = null;
  return onField(
    (now) => {
      up = up
        ? { x: up.x + (now.x - up.x) * 0.15, y: up.y + (now.y - up.y) * 0.15, z: up.z + (now.z - up.z) * 0.15 }
        : now;
    },
    (field, t) => tell(up && headingFromField(up, field), t),
  );
}

export const compass: CompassService = {
  watch(onHeading) {
    const filter = new HeadingFilter();
    const tell: Tell = (heading, t) => {
      // Android rounds, and upright a phone is sometimes more than upright: then it answers with something that is no number,
      // and the filter would never forget it
      const calm = heading === null || !Number.isFinite(heading) ? null : filter.push(heading, t);
      if (calm !== null) onHeading(calm);
    };
    let sensor: typeof watchTurns | null = null;
    let stop: (() => void) | null = null;
    const listen = (wanted: boolean): void => {
      if (wanted) stop ??= sensor?.(tell, begin) ?? null;
      else {
        stop?.();
        stop = null;
      }
    };
    // away from the front Expo stops the sensors of Android, but goes on telling their last value for every picture of the screen
    const watching = AppState.addEventListener('change', (state) => listen(state !== 'background'));
    let stopped = false;
    const find = async (): Promise<void> => {
      const turns = await feelsTurns().catch(() => false);
      const field = turns || (await feelsField().catch(() => false));
      if (stopped) return;
      sensor = turns ? watchTurns : field ? watchField : null;
      listen(AppState.currentState !== 'background');
    };
    /** Also when Android refuses the best sensor: then the next one is taken. */
    const begin = (): void => {
      listen(false);
      sensor = null;
      find().catch(() => console.warn('The compass did not start'));
    };
    begin();
    return () => {
      stopped = true;
      watching.remove();
      listen(false);
    };
  },
};
