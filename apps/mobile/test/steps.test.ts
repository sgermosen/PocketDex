import { beforeEach, expect, it, vi } from 'vitest';

type Push = { x: number; y: number; z: number; timestamp: number };
/** An Android phone without a step counter, and whoever listens to its accelerometer. */
const phone = vi.hoisted(() => ({ feels: (_push: Push): void => {}, listening: false, everyMs: 100 }));
// without our own lines of Kotlin, as on an iPhone. With them: motion.test.ts
vi.mock('expo', () => ({ requireOptionalNativeModule: () => null }));
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('expo-sensors', () => ({
  Pedometer: { isAvailableAsync: async () => false },
  Accelerometer: {
    isAvailableAsync: async () => true,
    setUpdateInterval: (ms: number) => void (phone.everyMs = ms),
    addListener: (listener: typeof phone.feels) => {
      // SensorSubscription.kt: it looks at our clock, in the moment in which it hands a push over
      let last = 0;
      phone.feels = (push) => {
        const now = Date.now();
        if (now - last <= phone.everyMs) return;
        last = now;
        listener(push);
      };
      phone.listening = true;
      return { remove: () => void (phone.listening = false) };
    },
  },
}));

const { steps } = await import('../src/services/phone/steps.ts');

/** One step in 550 ms, felt every 40 ms or less often. Seconds since the phone was switched on, as both systems count them. */
const walk = (count: number, everyMs = 40): Push[] =>
  Array.from({ length: Math.floor((count * 550) / everyMs) }, (_, i) => ({
    x: 0,
    y: 0,
    z: 1 + 0.35 * Math.sin((2 * Math.PI * i * everyMs) / 550),
    timestamp: 5_000 + (i * everyMs) / 1000,
  }));

let counted = 0;
let stop = (): void => {};
beforeEach(async () => {
  counted = 0;
  stop = steps.watch((event) => {
    counted += event.steps;
  });
  await vi.waitUntil(() => phone.listening);
});

it('needs no permission where the phone only feels that it moves', async () => {
  expect(await steps.status()).toBe('granted');
  stop();
});

it('counts every step of a busy phone, which hears of a whole second at once', () => {
  // nothing in between: for our own clock, all of it happens in the same moment
  for (const push of walk(40)) phone.feels(push);
  expect(counted).toBeGreaterThan(36);
  expect(counted).toBeLessThan(42);
  stop();
});

it('counts on a phone that tells only five times in a second what it feels, too', () => {
  // Android 12 and newer do that to an app without HIGH_SAMPLING_RATE_SENSORS, whatever interval it asks for
  for (const push of walk(40, 200)) phone.feels(push);
  expect(counted).toBeGreaterThan(30);
  expect(counted).toBeLessThan(42);
  stop();
});

it('says nothing any more after somebody has stopped listening', () => {
  stop();
  expect(phone.listening).toBe(false);
  for (const push of walk(20)) phone.feels(push);
  expect(counted).toBe(0);
});
