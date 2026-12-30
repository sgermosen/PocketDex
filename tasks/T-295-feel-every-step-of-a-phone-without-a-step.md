---
id: T-295
title: Feel every step of a phone without a step counter, and ask for no permission
phase: 2
tier: sonnet
size: M
area: app
status: taken
since: 2026-12-30 11:48
by: 2026-12-30-a
needs: []
files: [apps/mobile/modules/motion/ (new), apps/mobile/src/services/phone/motion.ts (new), apps/mobile/src/services/phone/steps.ts, apps/mobile/src/services/phone/compass.ts, apps/mobile/test/steps.test.ts, apps/mobile/test/compass.test.ts, apps/mobile/test/motion.test.ts (new), docs/ARCHITECTURE.md, docs/COMPLIANCE.md, tasks/T-119-settle-what-only-the-owner-can-settle.md]
verify: npm run typecheck -- mobile && npx vitest run --project mobile steps compass motion && node apps/mobile/scripts/check-privacy.mjs
parts: []
---

## Goal
Walking is the engine of this game, and a tablet is what many children have. Most tablets and some cheap phones have no step counter, so the app listens to the pushes of the ground (`AccelerationSteps`). There, **every step counts as well as on any other phone**, also while the phone is busy drawing, and the globe turns smoothly in the hand. No permission more than today: the question in part
A of T-119 (`HIGH_SAMPLING_RATE_SENSORS`) disappears, because nobody needs it.

## What is there already
- `apps/mobile/src/services/phone/steps.ts` and `services/shared/step-meter.ts`. The counter itself is good: with a push every 20 to 100 ms it finds 97 to 100 % of the steps, from a running child (350 ms for a step) to a stroll (1,000 ms)
- **With a push every 200 ms it does not:** 99 % of the steps of 500 ms, 91 % of 450 ms, 80 % of 400 ms and 70 % of 350 ms, and in the worst moment of 400 ms none at all (40 walks of 200 steps each, computed on 30 December). Small children take quick steps
- **Why it is 200 ms.** `node_modules/expo-sensors/android/.../SensorSubscription.kt` registers with `SENSOR_DELAY_NORMAL` (200,000 microseconds) as long as the permission is missing. It took the limit of Android for 200 *milliseconds*. It is 200 *Hertz*: "If you call the `registerListener()` method, the sensor sampling rate is limited to 200 Hz"
  ([Android, sensor rate-limiting](https://developer.android.com/develop/sensors-and-location/sensors/sensors_overview), read on 30 December 2026). So a push every 40 ms needs no permission at all. The same page: the period may be given in microseconds; a `SecurityException` comes only above 200 Hz, which includes `SENSOR_DELAY_FASTEST`
- **The same file loses pushes.** It leaves out what is handed over less than `updateInterval` after the one before, by the clock of the wall and in the moment of the handing over, on the main thread. A phone that is busy drawing hands over a whole second at once, so one push in a second was left, and no step was counted (seen in the real app at 11:20 UTC, `finger-mya05igu`). Since 11:39 UTC `steps.ts`
  asks for an interval of -1 on Android, so nothing is left out. That is a repair for today, and it goes away with this task
- The compass (`services/phone/compass.ts`) hears `DeviceMotion`, which registers five sensors through the same file: 5 times a second instead of 20. `HeadingFilter` smooths that, so the picture turns in small jerks. Phones without a gyroscope use accelerometer and magnetic field
- A module of our own is there as a pattern: `apps/mobile/modules/hidden-window` (Kotlin, linked by Expo by itself), its caller in `services/phone/device.ts` with `requireOptionalNativeModule`, and what the first build found in it stands at the end of T-205

## Steps
1. **`apps/mobile/modules/motion/`**, only for Android, Kotlin, about 120 lines, name `Motion`. One `HandlerThread` of its own, so that a busy main thread loses nothing. Two things to listen to, each with its own event and only while somebody listens (`OnStartObserving("…")`):
   - `pushes`: `TYPE_ACCELEROMETER`, every 40,000 microseconds, and up to half a second of them may arrive together (`maxReportLatencyUs`), which saves battery. One event for about half a second: a flat list of numbers, time of the sensor in milliseconds and size of the push in units of gravity
   - `turned`: `TYPE_ROTATION_VECTOR`, without a gyroscope `TYPE_GEOMAGNETIC_ROTATION_VECTOR`, every 50,000 microseconds, no waiting. The same three angles that `DeviceMotion` gives today (read how its Kotlin makes them), so that `headingOf` in `services/shared/heading.ts` with its tests stays as it is
   - Away from the front both stop, as the library does it, and go on afterwards. When the module ends, the listener and the thread are gone
   - `hasPushes()` and `hasTurns()`, so that nobody has to guess
2. **`services/phone/motion.ts`** is the only door to it. With the module: the module. Without it (iPhone, iPad, or an app that was built before it was there): `expo-sensors` as today. An iPad has no step counter either, and there the library does what it says
3. `steps.ts` and `compass.ts` take their pushes and turns from there. `steps.ts` pushes every number of a bundle into `AccelerationSteps` with the time of the sensor. The step counter of a phone that has one stays with `Pedometer`
4. Tests: `steps.test.ts` and `compass.test.ts` go on pretending the library, `motion.test.ts` pretends the module: bundles, a phone that is away and comes back, somebody who stops listening before the sensor was found, two who listen to the same sensor (steps and a compass without a gyroscope)
5. Documents: the line in `docs/ARCHITECTURE.md` about our own Kotlin; the row *One more permission on Android* in T-119, part A, goes away with one sentence that says why nobody has to answer it any more; look for `HIGH_SAMPLING_RATE_SENSORS` in `docs/`
6. There is no Android SDK in a cloud session, so the Kotlin is compiled on GitHub (workflow *Native apps*, only for a commit message with `[native]`). Read every signature in the sources of Expo (`node_modules/expo-modules-core/android`) before, and look at every line as a compiler would. The leader sends the build, and then the finger walks with it (`npm run look -- finger`, T-265)

## Easy to get wrong
- `sendEvent` from our own thread is allowed, touching the activity is not
- `maxReportLatencyUs` needs a queue in the sensor. Without one Android hands over at once, and nothing breaks
- `registerListener` answers `false` when it did not work. Then the old way has to be taken, and not silence
- The time of a push is the one of the sensor (`event.timestamp`, nanoseconds since the start of the phone), never ours
- The same event object is used again by Android: copy the numbers at once
- Nothing of this may ever leave the phone, and nothing is written down: only the count goes on, as today

## Done when
- [x] `motion.test.ts`, `steps.test.ts` and `compass.test.ts` are green, and each of the ways above has a test
- [ ] The finished app asks for no permission more than before (`node apps/mobile/scripts/check-privacy.mjs`, and `tools/native-privacy.mjs` in the native build)
- [ ] A native build is green, and the finger walks with it: the metres on the globe are what was walked

## Where it stands
**Built on 30 December 2026, 12:00 UTC. What is missing is the native build and the finger.** Next step: a commit message with `[native]`, then `npm run look -- finger`.

**(12:09 UTC, the lead)** The native build is on its way. `pushes()` in `tools/finger/phone.ts` looks for `package=game.` and `package=expo.` as well now, so the log of the finger will say how often we listen. The finger follows as soon as the build is there.

**What is there**
- `apps/mobile/modules/motion`: `MotionModule.kt`, 170 lines, no permission. Its thread begins with the first wish and ends with the module. Every change of a sensor happens on that thread; only the thread itself and the end are behind a lock, so nothing is said to a JavaScript that is being taken apart. Events `pushes` and `turned` carry
  `{ values: number[] }`, or `{ values: null }` when Android did not switch the sensor on
- `turned` begins with the time of the sensor and then has the three angles of `DeviceMotionModule.kt`. Some phones tell more often than they were asked: whatever comes less than 38 ms after the last one is left out, by the clock of the sensor
- `services/phone/motion.ts` is the only file that touches the accelerometer, the magnetic field and `DeviceMotion`. `steps.ts` keeps `Pedometer` for phones with a step counter
- The interval of -1 on Android lives on there, only for the library (an app from before the module, or a sensor that was refused)

**How it was tried without an Android SDK**
- Types: Kotlin 2.2.0 (the version of React Native 0.88.2) with the classes of Android 15, the sources of the installed `expo-modules-core` and the `bridge` of React Native. No complaint about `MotionModule.kt`; a copy with seven planted mistakes was found out at all seven places. It found one real mistake: Kotlin has no `firstNotNullOfOrNull` for a list of `Int` from `vararg`
- Behaviour: the same file compiled with small stand-ins for the sensors, the thread and Expo, and played in Java: bundles of 12 with their own numbers although the event object is used again, away and back, wished for while away, both kinds of refusal, no gyroscope, no sensor, and 200 ends in the middle of a word without a thread left behind. The stand-ins are ours: they say nothing about a real sensor
- `motion.test.ts` (13 tests), `steps.test.ts`, `compass.test.ts`: 200 steps of 350, 400 and 1,000 ms give at least 194
- `expo-modules-autolinking resolve` names the module for Android and not for Apple. `check-privacy.mjs` is green
- The browser app still starts: two tests of `e2e/shell.spec.ts` green on GitHub at 12:05 UTC. It never loads these files

**What the next one should look at first**
1. `tools/native-privacy.mjs` in the native build: no new permission (second box above, its other half)
2. In the log of the finger, the last pushes: `ts` 0.04 apart instead of 0.2. The line with `samplingPeriod` will be missing: Android writes the class that listens there (`package=game.motion.MotionModule`, for the library `package=expo.modules.sensors.SensorSubscription` or alike) and not the name of the app, and `pushes()` in
   `tools/finger/phone.ts` (T-265) looks for the name of the app. With `|| line.includes('game.motion')` it would say 40000us. Read in `SystemSensorManager` of Android 15
3. The metres of the walk on the globe, and the picture of the globe while the phone is turned
