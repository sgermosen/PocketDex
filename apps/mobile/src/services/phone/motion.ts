/**
 * The only door to what the phone feels: the pushes of the ground, and how it is held. On Android our own lines of Kotlin listen
 * (apps/mobile/modules/motion): often enough for quick little feet, without a permission, and a phone that is busy drawing loses nothing.
 * iPhones, and apps that were built before those lines were there, take expo-sensors. Nothing of all this ever leaves the phone.
 */
import { requireOptionalNativeModule } from 'expo';
import { Accelerometer, DeviceMotion, Magnetometer } from 'expo-sensors';
import { Platform } from 'react-native';
import type { Rotation, Vec3 } from '../shared/heading.ts';

type Sense = 'pushes' | 'turned';
type Stop = () => void;

interface OurSensors {
  hasPushes(): boolean;
  hasTurns(): boolean;
  /**
   * `pushes`: time, size, time, size … of about half a second. `turned`: time, alpha, beta, gamma. Times are those of the sensor in milliseconds.
   * null = Android did not switch the sensor on.
   */
  addListener(sense: Sense, hear: (event: { values: number[] | null }) => void): { remove(): void };
}

const ours = requireOptionalNativeModule<OurSensors>('Motion');

/** What Android has refused to switch on. The library takes over until the app starts anew. */
const refused = new Set<Sense>();
const weFeelPushes = (): boolean => !refused.has('pushes') && !!ours?.hasPushes();
const weFeelTurns = (): boolean => !refused.has('turned') && !!ours?.hasTurns();

function listen(sense: Sense, tell: (values: number[]) => void, refuse: () => void): Stop {
  let over = false;
  const subscription = ours!.addListener(sense, ({ values }) => {
    // Expo tells an event to everybody who listened when it began, also to somebody who has stopped since
    if (over) return;
    if (values) return tell(values);
    over = true;
    refused.add(sense);
    subscription.remove();
    refuse();
  });
  return () => {
    over = true;
    subscription.remove();
  };
}

/**
 * Android's part of the library leaves out every push that is handed over too soon after the one before, by our clock and not by that of the sensor.
 * A phone that is busy drawing hands over a whole second at once, and all but the first of it would be lost. It listens only five times in a second
 * there, so nothing has to be left out. The interval belongs to everybody who listens, so there is only this one.
 */
const PUSH_MS = Platform.OS === 'android' ? -1 : 40;
const TURN_MS = 50;

type Pushed = Vec3 & { timestamp: number };
function onAcceleration(tell: (push: Pushed) => void): Stop {
  Accelerometer.setUpdateInterval(PUSH_MS);
  const subscription = Accelerometer.addListener(tell);
  return () => subscription.remove();
}

export const feelsPushes = async (): Promise<boolean> => weFeelPushes() || Accelerometer.isAvailableAsync();

/**
 * How hard the ground pushes, in units of gravity. `t` is the clock of the sensor in milliseconds: while the phone draws, a second of walking arrives
 * in one bunch, and two steps in the same moment are shaking.
 */
export function onPush(tell: (size: number, t: number) => void): Stop {
  const library = (): Stop => onAcceleration(({ x, y, z, timestamp }) => tell(Math.hypot(x, y, z), timestamp * 1000));
  if (!weFeelPushes()) return library();
  let stop = listen(
    'pushes',
    (values) => {
      for (let i = 0; i + 1 < values.length; i += 2) tell(values[i + 1]!, values[i]!);
    },
    () => {
      stop = library();
    },
  );
  return () => stop();
}

export const feelsTurns = async (): Promise<boolean> => weFeelTurns() || DeviceMotion.isAvailableAsync();

/**
 * How the phone is held, null as long as nobody knows. `refuse` is called when Android does not switch the sensor on after all: then this one is over,
 * and `feelsTurns` knows whether there is another way.
 */
export function onTurn(tell: (rotation: Rotation | null, t: number) => void, refuse: () => void): Stop {
  if (weFeelTurns())
    return listen(
      'turned',
      ([t, alpha, beta, gamma]) => tell({ alpha: alpha!, beta: beta!, gamma: gamma! }, t!),
      refuse,
    );
  DeviceMotion.setUpdateInterval(TURN_MS);
  // Android sends the first events before the rotation is known
  const subscription = DeviceMotion.addListener(({ rotation }) => tell(rotation ?? null, Date.now()));
  return () => subscription.remove();
}

export const feelsField = (): Promise<boolean> => Magnetometer.isAvailableAsync();

/** For phones that do not know how they are held: where "up" is in units of gravity, and the magnetic field. */
export function onField(tellUp: (up: Vec3) => void, tellField: (field: Vec3, t: number) => void): Stop {
  // both systems report the same axes, but Android measures the push of the ground and iOS the pull of the Earth
  const sign = Platform.OS === 'ios' ? -1 : 1;
  const stopUp = onAcceleration(({ x, y, z }) => tellUp({ x: x * sign, y: y * sign, z: z * sign }));
  Magnetometer.setUpdateInterval(TURN_MS);
  const field = Magnetometer.addListener((now) => tellField(now, Date.now()));
  return () => {
    stopUp();
    field.remove();
  };
}
