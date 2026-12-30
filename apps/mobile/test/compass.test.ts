/** The compass of a walk listens only while somebody can look at it. */
import { beforeEach, expect, it, vi } from 'vitest';

const phone = vi.hoisted(() => ({
  state: 'active',
  hearState: new Set<(state: string) => void>(),
  motion: new Set<(event: object) => void>(),
  field: new Set<(event: object) => void>(),
  hasGyroscope: true,
}));
// without our own lines of Kotlin, as on an iPhone. With them: motion.test.ts
vi.mock('expo', () => ({ requireOptionalNativeModule: () => null }));
vi.mock('react-native', () => ({
  Platform: { OS: 'android' },
  AppState: {
    get currentState() {
      return phone.state;
    },
    addEventListener(_: string, hear: (state: string) => void) {
      phone.hearState.add(hear);
      return { remove: () => void phone.hearState.delete(hear) };
    },
  },
}));
vi.mock('expo-sensors', () => {
  const sensor = (listeners: Set<(event: object) => void>, is: () => boolean) => ({
    isAvailableAsync: async () => is(),
    setUpdateInterval: () => undefined,
    addListener(hear: (event: object) => void) {
      listeners.add(hear);
      return { remove: () => void listeners.delete(hear) };
    },
  });
  return {
    DeviceMotion: sensor(phone.motion, () => phone.hasGyroscope),
    Accelerometer: sensor(phone.field, () => true),
    Magnetometer: sensor(phone.field, () => true),
  };
});
const { compass } = await import('../src/services/phone/compass.ts');

const go = (state: string): void => {
  phone.state = state;
  for (const hear of phone.hearState) hear(state);
};
const listening = (): number => phone.motion.size + phone.field.size;
/** Turned to the right by so many degrees, flat on the palm. */
const turn = (degrees: number): void => {
  for (const hear of phone.motion) hear({ rotation: { alpha: (-degrees * Math.PI) / 180, beta: 0, gamma: 0 } });
};

beforeEach(() => {
  phone.hasGyroscope = true;
  go('active');
});

it.each([
  ['with a gyroscope', true, 1],
  ['with gravity and magnetic field', false, 2],
])('%s: rests while the app is away, and goes on when it comes back', async (_, hasGyroscope, sensors) => {
  phone.hasGyroscope = hasGyroscope;
  const stop = compass.watch(() => undefined);
  await vi.waitUntil(() => listening() === sensors);
  // the control centre of an iPhone, or a question of the system
  go('inactive');
  expect(listening()).toBe(sensors);
  go('background');
  expect(listening()).toBe(0);
  go('active');
  go('active');
  expect(listening()).toBe(sensors);
  stop();
  expect(listening()).toBe(0);
  go('background');
  go('active');
  expect(listening()).toBe(0);
});

it('does not begin when the app has left before the phone has answered', async () => {
  const headings: number[] = [];
  const stop = compass.watch((heading) => headings.push(heading));
  go('background');
  await new Promise((resolve) => setTimeout(resolve, 5));
  expect(listening()).toBe(0);
  go('active');
  turn(90);
  expect(headings).toEqual([expect.closeTo(90, 3)]);
  stop();
});

it('hears nothing any more when nobody wanted to know before the phone has answered', async () => {
  compass.watch(() => undefined)();
  await new Promise((resolve) => setTimeout(resolve, 5));
  expect(listening()).toBe(0);
  expect(phone.hearState.size).toBe(0);
});
