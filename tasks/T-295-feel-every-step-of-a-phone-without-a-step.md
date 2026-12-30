---
id: T-295
title: Feel every step of a phone without a step counter, and ask for no permission
phase: 2
tier: sonnet
size: M
area: app
status: done
needs: []
files: [apps/mobile/modules/motion/ (new), apps/mobile/src/services/phone/motion.ts (new), apps/mobile/src/services/phone/steps.ts, apps/mobile/src/services/phone/compass.ts, apps/mobile/test/steps.test.ts, apps/mobile/test/compass.test.ts, apps/mobile/test/motion.test.ts (new), apps/mobile/src/services/shared/step-meter.ts, apps/mobile/test/sensors.test.ts, apps/mobile/src/state/world/guides.ts, packages/globe/src/walk/steps.ts, packages/globe/test/steps.test.ts, docs/ARCHITECTURE.md, docs/COMPLIANCE.md, tasks/T-119-settle-what-only-the-owner-can-settle.md]
verify: npm run typecheck -- mobile && npx vitest run --project mobile steps compass motion sensors && npx vitest run --project globe steps && node apps/mobile/scripts/check-privacy.mjs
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
- [x] The finished app asks for no permission more than before (`node apps/mobile/scripts/check-privacy.mjs`, and `tools/native-privacy.mjs` in the native build)
- [x] A native build is green, and the finger walks with it: the metres on the globe are what was walked

## Seen from outside
**Seen from outside** (2026-12-29-a, T-099, 13:01 UTC): your native run 52754700017 is the first one with the stricter checks of the finished apps (backups, screens, encryption, the questions of the iPhone). When its step *What the finished app asks for, contains and tells the store* is red,
that is ours and says nothing about your module: we read this log anyway and repair it at once. We start no build of our own as long as yours is under way, because a second `[native]` would end it.

## Where it stands
**Built on 30 December 2026, 12:00 UTC, looked at and repaired at 12:20. What is missing is the native build and the finger.** A build that was sent before 12:20 has the older Kotlin and loses metres when it is busy. Next step: a commit message with `[native]`, then `npm run look -- finger`.

**(12:46 UTC, the lead)** The first native build with the module is green on Android (run 52746772567, code of 12:08, before the repairs of the Kotlin), and `native-privacy` found no new permission in the finished app: fourteen as before, none for sensors. The thirteenth try of the finger plays with it and with the repaired TypeScript. The iPhone half ended green at 12:56 UTC. The next `[native]`, sent at 12:58 UTC, brings the repaired Kotlin.

**(14:09 UTC, the lead)** The thirteenth try of the finger walked with this module, still with the Kotlin from before the repairs: **167 steps are 92 m, and the app says 91 m; 32 steps are 18 m, and it says 16 m.** The library counted nothing for 20 steps in the eleventh try. The newer Kotlin is in the native builds of 12:57 and 13:26 UTC (run 52759565744, green in all four
jobs, fourteen permissions as before), and the tries fourteen and fifteen play with them. What `pushes()` writes was not in the log of the thirteenth try, so point 2 below is still open.

**(12:09 UTC, the lead)** The native build is on its way. `pushes()` in `tools/finger/phone.ts` looks for `package=game.` and `package=expo.` as well now, so the log of the finger will say how often we listen. The finger follows as soon as the build is there.

**What is there**
- `apps/mobile/modules/motion`: `MotionModule.kt`, 185 lines, no permission. Its thread begins with the first wish and ends with the module. Every change of a sensor happens on that thread; only the thread itself and the end are behind a lock, so nothing is said to a JavaScript that is being taken apart. Events `pushes` and `turned` carry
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

**Looked at by 2026-12-30-a (12:20 UTC, somebody who did not build it).** Read as the compiler and as Android would, compiled and played again with the stand-ins, five things repaired. What is TypeScript has a test that was seen red without the repair; the Kotlin was played with the stand-ins, 24 situations and 200 ends in the middle of a word:
- **The steps arrived, but the globe threw their metres away.** `StepWalker` judged each second by itself. When the phone draws for three seconds, the steps of these seconds come in the next one, and that looked like 20 km/h: of 200 steps of 400 ms, 60 % became metres with a pause of 3 seconds in every 10, and 31 % with 6 seconds.
  It now keeps the seconds that no metre has used, at most 20, and never claims more time than has passed (the server adds it up). It also knows since when it counts, so the steps of the first second are not lost. Every phone gains from this, also one whose own step counter speaks only every few seconds
- A sensor whose clock stands still made a bundle that grew without an end: at most 100 pushes now. A clock that jumps back silenced the compass and the step meter until the old time came round again: a new beginning now
- Android's `getOrientation` takes the arc sine of a rounded number: a phone that stands exactly upright can answer *not a number*, and `HeadingFilter` would never have forgotten it. `compass.ts` leaves it out (with the library as well)
- Expo tells an event to everybody who listened when it began. Whoever stopped in the moment of a refusal would have left the accelerometer of the library on
- An app that only went away and came back began our thread although nobody had wished for anything

**What arrives now**, computed with the real step meter, guide and walker: walks of 200 steps whose length varies by 6 %, a second bump in every step and a sensor that hisses. Steps: 40 walks for each number. Metres: one walk each, in bundles of 480 ms. `motion.test.ts` plays 400 ms with 3 seconds through all files from the module to the globe:

| A step of | 350 ms | 400 ms | 450 ms | 500 ms | 600 to 1,000 ms |
|---|---|---|---|---|---|
| steps, every 200 ms (before): mean, worst walk | 70, 68 % | 80, 62 % | 91, 88 % | 98, 96 % | 98 to 100, 98 % |
| steps, every 40 ms (now): mean, worst walk | 99, 99 % | 100, 100 % | 100 % | 100 % | 100 % |
| metres, busy for 3 of every 10 seconds: before, now | 60, 99 % | 60, 99 % | 60, 100 % | 60, 100 % | 78 to 100, 100 % |
| metres, busy for 6 of every 10 seconds: before, now | 30, 99 % | 31, 100 % | 30, 100 % | 31, 100 % | 29 to 36, 100 % |

In the browser on GitHub (12:15 to 12:35 UTC): `outing` 12 of 12, and the whole first day; 56 steps are 31 m, and the app says 31 m.

**What the next one should look at first**
1. `tools/native-privacy.mjs` in the native build: no new permission (second box above, its other half)
2. In the log of the finger, the last pushes: `ts` 0.04 apart instead of 0.2. In *Previous Registrations*, the line with `samplingPeriod=40000us batchingPeriod=500000us` is ours. Look for these numbers and not for a name: Android writes down the class that listens, and the finished app has short names for its classes (R8), so
   `package=game.motion.MotionModule` may read like `package=a1.b`. `pushes()` in `tools/finger/phone.ts` recognises us by the number of the app since 12:46 UTC. If `samplingPeriod=200000us` is there for the accelerometer instead, the library was taken: then `Motion` is missing in the app or Android has refused
3. The metres of the walk on the globe: at least 95 of 100 of what the legs walked, also on this slow machine, and no *You are hurrying* on the way. Then the picture of the globe while the phone is turned: no jerks, north stays north
4. The app goes away and comes back in the middle of the walk, and is ended: no crash in a thread called `game.motion`

**(15:45 UTC, the lead) Seen in the real Android app; this task is done.** Run 52759565744 (code of 13:26 UTC) is green in all four jobs, with the same 14 permissions as before. The fifteenth try of the finger (run 52767000701) walked with that app on a machine that needed 22 seconds for one look at the screen:
1. No new permission, see above
2. The pushes come 0.040 s apart (`ts=3477.016`, `.056`, `.096`, ...), and Android has written down `samplingPeriod=40000us batchingPeriod=500000us`: ours, not the library
3. 159 steps are 87 m, and the globe said 88 m, with *Plenty of daylight* and no word about hurrying. (The program of the finger had looked a few seconds too early, at 61 m, and called that red. It gives a busy phone time to draw now.)
4. The app was ended and opened again twice: not one line about `game.motion` in the log, and no crash

What no machine shows is in the sheet for real phones (`apps/mobile/README.md`): how many of 100 steps a phone feels in a hand, a pocket and a bag (H3), and whether the globe turns as the hand does (H4).
