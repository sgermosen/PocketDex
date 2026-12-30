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
- [ ] `motion.test.ts`, `steps.test.ts` and `compass.test.ts` are green, and each of the ways above has a test
- [ ] The finished app asks for no permission more than before (`node apps/mobile/scripts/check-privacy.mjs`, and `tools/native-privacy.mjs` in the native build)
- [ ] A native build is green, and the finger walks with it: the metres on the globe are what was walked

## Where it stands
Written on 30 December 2026, 11:45 UTC. **Next step:** step 1.
