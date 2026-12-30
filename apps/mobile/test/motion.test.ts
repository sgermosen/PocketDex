/** Steps and compass of an Android phone that has our own lines of Kotlin (modules/motion). Without them: steps.test.ts and compass.test.ts. */
import { BALANCE } from '@game/core';
import { emptyGlobeMap } from '@game/globe';
import { beforeEach, expect, it, vi } from 'vitest';
import { createGuide } from '../src/state/world/guides.ts';

type Hear = (event: never) => void;
type Sense = 'pushes' | 'turned';

/** A tablet without a step counter: our module, and the library beside it. */
const phone = vi.hoisted(() => ({
  hasCounter: async () => false,
  has: { pushes: true, turned: true },
  /** What Android switches on when it is asked. */
  works: { pushes: true, turned: true },
  hearState: new Set<(state: string) => void>(),
  ours: { pushes: new Set<Hear>(), turned: new Set<Hear>() },
  library: { acceleration: new Set<Hear>(), motion: new Set<Hear>(), field: new Set<Hear>() },
  hasMotion: true,
  hasAccelerometer: true,
  /** The library has one for everybody who listens to the accelerometer: whoever asks last decides. */
  intervals: [] as number[],
}));
vi.mock('react-native', () => ({
  Platform: { OS: 'android' },
  AppState: {
    currentState: 'active',
    addEventListener(_: string, hear: (state: string) => void) {
      phone.hearState.add(hear);
      return { remove: () => void phone.hearState.delete(hear) };
    },
  },
}));
vi.mock('expo', () => ({
  requireOptionalNativeModule: (name: string) =>
    name === 'Motion'
      ? {
          hasPushes: () => phone.has.pushes,
          hasTurns: () => phone.has.turned,
          addListener(sense: Sense, hear: Hear) {
            const all = phone.ours[sense];
            all.add(hear);
            // the answer of Android comes from another thread, and only to the first who listens
            if (all.size === 1 && !phone.works[sense]) queueMicrotask(() => feel(all, { values: null }));
            return { remove: () => void all.delete(hear) };
          },
        }
      : null,
}));
vi.mock('expo-sensors', () => {
  const sensor = (all: Set<Hear>, is = () => true, setUpdateInterval: (ms: number) => void = () => undefined) => ({
    isAvailableAsync: async () => is(),
    setUpdateInterval,
    addListener(hear: Hear) {
      all.add(hear);
      return { remove: () => void all.delete(hear) };
    },
  });
  return {
    Pedometer: { isAvailableAsync: () => phone.hasCounter() },
    Accelerometer: sensor(
      phone.library.acceleration,
      () => phone.hasAccelerometer,
      (ms) => void phone.intervals.push(ms),
    ),
    DeviceMotion: sensor(phone.library.motion, () => phone.hasMotion),
    Magnetometer: sensor(phone.library.field),
  };
});

function feel(all: Set<Hear>, event: object): void {
  for (const hear of [...all]) hear(event as never);
}
const library = (): number => Object.values(phone.library).reduce((sum, all) => sum + all.size, 0);
/** Everything that was promised has happened. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5));

/** Steps of so many milliseconds each, as bundles of half a second: time of the sensor, size, time, size … */
function walk(count: number, stepMs: number, from = 5_000): number[][] {
  const pushes = Array.from({ length: Math.floor((count * stepMs) / 40) }, (_, i) => [
    from + i * 40,
    1 + 0.35 * Math.sin((2 * Math.PI * i * 40) / stepMs),
  ]);
  return Array.from({ length: Math.ceil(pushes.length / 12) }, (_, i) => pushes.slice(i * 12, i * 12 + 12).flat());
}
const feelWalk = (bundles: number[][]): void => {
  for (const values of bundles) feel(phone.ours.pushes, { values });
};
/** Flat on the palm, turned to the right by so many degrees. */
const turnTo = (degrees: number, t: number): void =>
  feel(phone.ours.turned, { values: [t, (-degrees * Math.PI) / 180, 0, 0] });
const go = (state: string): void => {
  for (const hear of [...phone.hearState]) hear(state);
};

let steps: typeof import('../src/services/phone/steps.ts').steps;
let compass: typeof import('../src/services/phone/compass.ts').compass;
let counted = 0;
const count = (event: { steps: number }): void => {
  counted += event.steps;
};

beforeEach(async () => {
  vi.resetModules();
  Object.assign(phone, {
    has: { pushes: true, turned: true },
    works: { pushes: true, turned: true },
    hasCounter: async () => false,
    hasMotion: true,
    hasAccelerometer: true,
    intervals: [],
  });
  for (const all of [phone.hearState, ...Object.values(phone.ours), ...Object.values(phone.library)]) all.clear();
  counted = 0;
  ({ steps } = await import('../src/services/phone/steps.ts'));
  ({ compass } = await import('../src/services/phone/compass.ts'));
});

it.each([
  ['a running child', 350],
  ['quick little feet', 400],
  ['a stroll', 1_000],
])('counts nearly every step of %s, and asks for no permission', async (_, stepMs) => {
  expect(await steps.status()).toBe('granted');
  const stop = steps.watch(count);
  await settle();
  // all of it arrives in the same moment: only the clock of the sensor knows when it was
  feelWalk(walk(200, stepMs));
  expect(counted).toBeGreaterThanOrEqual(194);
  expect(counted).toBeLessThanOrEqual(200);
  expect(library()).toBe(0);
  stop();
});

it('says "unavailable" only when neither we nor the library feel anything', async () => {
  phone.has.pushes = false;
  expect(await steps.status()).toBe('granted');
  phone.hasAccelerometer = false;
  expect(await steps.status()).toBe('unavailable');
});

it('goes on counting when the phone was away for a while', async () => {
  const stop = steps.watch(count);
  await settle();
  feelWalk(walk(20, 500));
  const before = counted;
  // while the app is away the module is silent, and it goes on with the clock of the sensor
  feelWalk(walk(20, 500, 600_000));
  expect(before).toBeGreaterThanOrEqual(18);
  expect(counted - before).toBeGreaterThanOrEqual(18);
  expect(counted).toBeLessThanOrEqual(40);
  stop();
});

it('never begins for somebody who has stopped before the phone knew whether it counts steps', async () => {
  let answer: (has: boolean) => void = () => undefined;
  phone.hasCounter = () => new Promise((resolve) => (answer = resolve));
  const stop = steps.watch(count);
  stop();
  answer(false);
  await settle();
  expect(phone.ours.pushes.size + library()).toBe(0);
});

it('hears nothing any more after somebody has stopped', async () => {
  const stop = steps.watch(count);
  await settle();
  expect(phone.ours.pushes.size).toBe(1);
  stop();
  expect(phone.ours.pushes.size).toBe(0);
  feelWalk(walk(20, 500));
  expect(counted).toBe(0);
});

it('takes the library when Android does not switch the accelerometer on, now and the next time', async () => {
  phone.works.pushes = false;
  const stop = steps.watch(count);
  await settle();
  expect([phone.ours.pushes.size, phone.library.acceleration.size]).toEqual([0, 1]);
  for (const [t, size] of walk(20, 500).flatMap((b) => Array.from({ length: b.length / 2 }, (_, i) => b.slice(i * 2))))
    feel(phone.library.acceleration, { x: 0, y: size, z: 0, timestamp: t! / 1000 });
  expect(counted).toBeGreaterThanOrEqual(18);
  stop();
  expect(library()).toBe(0);
  steps.watch(count)();
  const again = steps.watch(count);
  await settle();
  expect([phone.ours.pushes.size, phone.library.acceleration.size]).toEqual([0, 1]);
  again();
});

it('leaves nothing behind when somebody stops in the same moment in which Android refuses', async () => {
  phone.works.pushes = false;
  const { onPush } = await import('../src/services/phone/motion.ts');
  const heard: number[] = [];
  let stopSecond = (): void => undefined;
  // whoever hears of it first closes the page, and with it the second one, who is told all the same
  phone.ours.pushes.add(() => stopSecond());
  stopSecond = onPush((size) => heard.push(size));
  feel(phone.ours.pushes, { values: null });
  expect(library()).toBe(0);
});

it('brings every step to the globe, also when the phone draws for three seconds and hears nothing meanwhile', async () => {
  const stepMs = 400;
  let now = 5_000;
  let meters = 0;
  let ms = 0;
  const guide = createGuide('steps', emptyGlobeMap(), { x: 0, y: 0 }, {
    clock: { now: () => now },
    steps,
    compass: { watch: () => () => undefined },
    ageBand: 'kid',
    moved: (step: { meters: number; ms: number }) => {
      meters += step.meters;
      ms += step.ms;
    },
    heading: () => undefined,
  } as unknown as Parameters<typeof createGuide>[3]);
  await settle();
  /** Three seconds of every ten the JavaScript cannot do anything. What was due waits, and is done in one go. */
  const free = (due: number): number => ((due - 5_000) % 10_000 < 3_000 ? due - ((due - 5_000) % 10_000) + 3_000 : due);
  let [beatAt, lastBeat] = [6_000, now];
  const beatUntil = (due: number): void => {
    while (beatAt < due) {
      now = Math.max(now, free(beatAt));
      guide.beat(now, now - lastBeat);
      [beatAt, lastBeat] = [now + 1_000, now];
    }
  };
  for (const values of walk(200, stepMs)) {
    const handedOver = values.at(-2)!;
    beatUntil(handedOver);
    now = Math.max(now, free(handedOver));
    feel(phone.ours.pushes, { values });
  }
  beatUntil(now + 2_500);
  guide.stop();
  expect(meters / BALANCE.movement.strideM.kid).toBeGreaterThanOrEqual(194);
  expect(ms).toBeLessThanOrEqual(now - 5_000);
});

it('forgets an answer that is no number, instead of the way north', async () => {
  const headings: number[] = [];
  const stop = compass.watch((heading) => headings.push(heading));
  await settle();
  turnTo(10, 1_000);
  turnTo(Number.NaN, 1_050);
  for (let i = 2; i <= 20; i++) turnTo(90, 1_000 + i * 50);
  expect(headings.every(Number.isFinite)).toBe(true);
  expect(headings.at(-1)).toBeGreaterThan(85);
  stop();
});

it('turns with the clock of the sensor, also when a busy phone hears of a whole second at once', async () => {
  const headings: number[] = [];
  const stop = compass.watch((heading) => headings.push(heading));
  await settle();
  turnTo(10, 1_000);
  for (let i = 1; i <= 20; i++) turnTo(90, 1_000 + i * 50);
  expect(headings[0]).toBeCloseTo(10, 3);
  expect(headings.at(-1)).toBeGreaterThan(85);
  expect(library()).toBe(0);
  stop();
  expect(phone.ours.turned.size).toBe(0);
});

it('rests while the app is away, and goes on when it comes back', async () => {
  const headings: number[] = [];
  const stop = compass.watch((heading) => headings.push(heading));
  await settle();
  go('background');
  expect(phone.ours.turned.size).toBe(0);
  go('active');
  expect(phone.ours.turned.size).toBe(1);
  turnTo(200, 90_000);
  expect(headings).toEqual([expect.closeTo(200, 3)]);
  stop();
  expect(phone.ours.turned.size + phone.hearState.size).toBe(0);
});

it.each([
  ['the library', true, { motion: 1, field: 0, acceleration: 0 }],
  ['gravity and magnetic field', false, { motion: 0, field: 1, acceleration: 1 }],
])('takes %s when Android does not switch our compass on', async (_, hasMotion, expected) => {
  Object.assign(phone, { hasMotion });
  phone.works.turned = false;
  const stop = compass.watch(() => undefined);
  await settle();
  const { motion, field, acceleration } = phone.library;
  expect({ motion: motion.size, field: field.size, acceleration: acceleration.size }).toEqual(expected);
  expect(phone.ours.turned.size).toBe(0);
  go('background');
  expect(library()).toBe(0);
  go('active');
  expect(library()).toBeGreaterThan(0);
  stop();
  expect(library()).toBe(0);
});

it('lets a compass without a gyroscope and the steps listen to the same sensor', async () => {
  // without our lines, both ask the library for the accelerometer
  Object.assign(phone, { has: { pushes: false, turned: false }, hasMotion: false });
  const stopSteps = steps.watch(count);
  const headings: number[] = [];
  const stopCompass = compass.watch((heading) => headings.push(heading));
  await settle();
  expect(phone.library.acceleration.size).toBe(2);
  // nothing may be left out for the steps, whatever the compass would be content with
  expect(phone.intervals).toEqual([-1, -1]);
  const bundles = walk(20, 500);
  const half = (from: number, to: number): void => {
    for (const values of bundles.slice(from, to))
      for (let i = 0; i < values.length; i += 2)
        feel(phone.library.acceleration, { x: 0, y: 0, z: values[i + 1]!, timestamp: values[i]! / 1000 });
  };
  half(0, 10);
  feel(phone.library.field, { x: 0, y: 20, z: -40 });
  expect(headings).toEqual([expect.closeTo(0, 3)]);
  // the page with the compass is closed, the walk goes on
  stopCompass();
  expect(phone.library.acceleration.size).toBe(1);
  half(10, bundles.length);
  expect(counted).toBeGreaterThanOrEqual(18);
  stopSteps();
  expect(library()).toBe(0);
});
