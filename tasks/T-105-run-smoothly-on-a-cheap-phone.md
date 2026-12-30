---
id: T-105
title: Run smoothly on a cheap phone, stay cool for a whole walk, and have numbers that say so
phase: 2
tier: sonnet
size: L
area: app
status: taken
since: 2026-12-30 14:11
by: 2026-12-30-a
needs: [T-029, T-039, T-099]
files: [apps/mobile/src/stage/quality.ts, apps/mobile/src/stage/use-quality.ts, apps/mobile/src/stage/speed.ts (new), apps/mobile/src/stage/globe/work.ts, apps/mobile/src/stage/globe/MapLayer.tsx, apps/mobile/src/features/gallery/Gallery.tsx, apps/mobile/src/features/gallery/pages/Speed.tsx (new), packages/globe/src/map/build.ts, apps/mobile/src/state/world/store.ts, apps/mobile/src/contracts/services.ts, apps/mobile/src/services/phone/*, apps/mobile/test/stage/quality.test.ts (new), .github/workflows/native.yml, apps/mobile/README.md (new), docs/ARCHITECTURE.md, apps/mobile/src/features/welcome/*]
verify: npx vitest run --project mobile stage && npx vitest run --project globe && npm run typecheck
parts: []
---

## Goal
In most families the child gets the old phone. Everything was built and looked at on fast computers, nobody has seen the game on a phone for 100 euros, and no document says what "fast enough" means. This task sets numbers, gives a real phone a page that measures them, and repairs what can be seen in the code already.

## Read first
- `apps/mobile/src/stage/quality.ts` (all of it), `use-quality.ts`, `loop.ts` (`watch`, `limit`)
- `packages/globe/README.md`, "The 3D map"; `packages/globe/src/models/plan.ts` (`PlanOptions`), `apps/mobile/src/stage/globe/work.ts` (`plan`)
- `apps/mobile/README.md`, the sheet for real phones (T-099)

## What is there already
- Three levels `low`, `normal`, `high`: shadow, bloom, particles, `lively` (figures that move), `fps`. The battery saver lowers them (30 pictures a second). Every start begins with `normal`; `createMeter` looks at 150 frames, takes the slowest tenth, and changes the level **once** (T-029 calls it at last)
- It counts only while the globe or the garden is open and in front and nothing is being loaded or built (`useMeter(running, undisturbed)`), and warms up again after every model that arrives. Before the handshake nobody is out yet, so the first answer may be a level too high: step 5 repairs that
- **`viewM` is written down for each level and used by nobody:** `work.ts` calls `mapModelSteps` without `maxTriangles` and `detailM`, so the cheapest phone gets the same 150,000 triangles of houses and trees as the best one
- **`buildGlobeMap`** runs in one go, on the thread that also answers the fingers, at every start and whenever the globe is placed (`mapOf` in `state/world/store.ts`). The test allows two seconds for the largest globe on a fast computer; the JavaScript of a cheap phone is many times slower
- `mapModelSteps`: the pattern for work in slices of a few milliseconds
- The gallery and `__game` are part of every build with `EXPO_PUBLIC_HARNESS=1`, also of a release build for a real phone: there it has pretended sensors and everything else real. A debug build is no use for measuring, it is several times slower
- **The slowest phones are measured, also in the first minutes (T-265, 30 December 10:22 UTC).** Until then every frame longer than half a second was thrown away, so a phone that needs that for *every* picture never got its 150 together and kept shadows and glow for ever, and nobody was measured before the globe. Now eight frames in a row of a fifth of a second or
  more answer *low* at once, in every set (`CRAWLS`, `IN_A_ROW` in `quality.ts`). A phone that is only a little too slow is still found out on the globe: whether the attic and the first meeting should say more than that is open, and the numbers of step 1 decide it
- **The battery saver does not reach what costs most** (review of the app, 30 December). Its `fps: 30` halves only our own steps (`loop.limit`); the engine draws every picture of the screen all the same: on Android `ViroViewScene` sets `GLTextureView.setRenderMode(1)`, react-viro 3.6 has no property for the speed, and on iPhones the engine sets its display link itself. A phone that was measured as `normal` keeps its shadow with the saver. So let the saver, and step 7 with it, work through what the engine draws: the level `low` (no pass for the shadow, seven lively figures), and `multisamplingEnabled` as a field of `Quality` (today it is always on, in `Stage.tsx` and `ar/RealRoom.tsx`). Measure on a real phone whether 30 steps save anything beside that. If not, take `fps` out: figures that jump would be all that a family gets for it. The text in the settings says *"A little less smooth, for a longer walk."* and has to say what is true then
- **The compass rests in the background already** (`services/phone/compass.ts`), and the copies that the engine makes of every model are thrown away (`leftovers.ts`): two points less for step 8
- **Rounder models are waiting for your numbers** (T-166): 12,000 triangles for each creature in place of 7,000, and half as much again to download. Today a globe has 16.6 to 18.5 MB of the 20 below, `core` 22.7 MB. Write down how the weak phone does with eight creatures at the same time
- React Native: `performance.rnStartupTiming`, `performance.memory`. `expo-battery` (T-039): `isLowPowerModeEnabledAsync()`, `addLowPowerModeListener`

## Steps
1. **The numbers.** Proposals, because there are none. *Weak* = Android 8 to 10 with 3 GB, about 2019; *middle* = three years old. Write them into `docs/ARCHITECTURE.md` 9; the first measurement may correct them, with a reason:

   | What | Weak | Middle |
   |---|---|---|
   | From the touch on the sign to the first button that answers | 5 s | 3 s |
   | Slowest tenth of the frames: globe, encounter, garden, Cheer-Off | 40 ms | 20 ms |
   | Longest moment without an answer to a finger, while a scene opens | 300 ms | 150 ms |
   | A scene opens (curtain) | 4 s | 2 s |
   | Ten minutes of globe on a warm day: level falls at most | one step | none |
   | Battery for an outing of 25 minutes | 10 % | 7 % |
   | Download from the store / pack of one globe | 120 MB / 20 MB | the same |
2. **`speed.ts`**, pure and tested: `summary(frames)` → `{ slowTenth, middle, long }` (`long` = frames above 100 ms). **Page `speed`** in the gallery (`whole: true`): the scenes one after the other for 20 seconds each, with the walk of the simulation on the globe, `buildGlobeMap` for an invented town of 500, 1000 and 2000 m, start time, memory, level before and after. The result is a few lines of text to read and to copy into the sheet. Nothing is sent.
3. **The map.** Hand `detailM: quality.viewM` and `maxTriangles` (150,000 / 110,000 / 60,000, a new field `mapTriangles` in `Quality`) to `mapModelSteps`; `createMapWork` learns the level with `show`. A change of level plans again, like a walk of `REPLAN_M`.
4. **The globe without a stop.** `buildGlobeMap` becomes the short form of a generator `globeMapSteps(globe, packs)` that yields between packs, unions and rows of cells; the world store runs it in slices of about 8 ms and shows the old map until it is ready (`region: 'loading'`). Same input, exactly the same map: `packages/globe/test/map.test.ts` stays as it is and proves it.
   Do not keep the finished map on the phone: it would be one more thing that says where the home is.
5. **Hot phones.** After the first answer, `useMeter` looks again every three minutes while a full scene is in front, and may only go **down**, after two bad samples in a row. Never up again before the next start: up and down would be seen.
6. **Remember** the level under `quality` in `services.local`, with the version of the app: the next start begins right, a new version measures anew.
7. **The phone saves power by itself:** `DeviceService.onLowPower(listener)` beside the battery of T-039; `useQuality` treats it like the battery saver. In the settings (T-073) the switch then says *"Your phone asks for this."*, as calm pictures do.
8. **What runs in the pocket.** Go through everything that has a timer or a sensor (`state/world/*`, `services/phone/*`, `useSignsOfLife` in `nav/Screens.tsx`): with the screen off only the step counter works, with the app in the background nothing of ours does. Write the list into `docs/ARCHITECTURE.md` 5.
9. **Sizes, watched by a machine:** `native.yml` writes the size of the package into the summary and fails above 120 MB; `tools/release/play-upload.mjs` is not touched.
10. **A person** with three phones opens the page `speed` in a release build (`EXPO_PUBLIC_HARNESS=1`, how: step 7 of T-099), before and after ten minutes of globe, and fills in the sheet. Without phones: write that into *Where it stands* and leave the task; steps 1 to 9 are pushed anyway.
11. **Nobody is asked about somebody who has not come yet.** On a slow phone the stage opens its curtain after 8 seconds, whatever is missing, and the question comes after 9 (`PATIENCE_MS` in `features/welcome/use-curtain.ts`). In the real Android app on a slow emulator (`npm run look -- finger`, 30 December) four pictures in a row stood empty: *Is this you?* without the keeper,
   *How does it feel?* in front of Mist with nobody in it, the door with an empty podium, the first garden without the friend. As long as the model is missing, its painted portrait stands at the same place (the encounter without a 3D picture does it already: `meet/Painted.tsx`; the keeper has its picture in `ui/game`), and the model takes over when it is there, without a jump.
   `stage.ready()` alone does not say who is there: the actor has to tell it. Places: `FirstMeeting.tsx`, `TheKeeper.tsx`, `Door.tsx`, `JoinsUs.tsx`, the garden with its first friend, and
   the guardian of a globe whose pack is still on its way (`features/story/StoryScreen.tsx`: it draws a portrait only without a 3D picture).
   Half of it is there since T-033 (30 December): `features/encounter/Meeting.tsx` draws the friend over the 3D scenery as long as its **file** is not on the phone (`meet/use-model-missing.ts`, `painted` of the encounter scene, `EncounterScene.tsx`
   leaves the cast out). What is missing: the seconds in which the file is there and the engine still reads it. `EncounterCast` knows that moment (`onReady`), but it has to be mounted for it.

## Easy to get wrong
- **The curtain has the colour of nobody.** A phone that needs more than 3.5 seconds for the first 3D picture sees a light, sandy page with one button between the dark opening and the dark attic of the first start (Android emulator in run
  52651852451, `1-start.png`). `apps/mobile/src/nav/Opening.tsx` (`PATIENCE_MS`) opens it. The curtain should take its colour from the scene that is coming, or the opening should wait as long as the scene is still loading
- Never measure while the curtain is closed or the map is being built: every phone looks slow then
- Fewer triangles must not take away what one needs: roads, water, the well, the creatures and the way home stay on every level. Look at pictures of the globe on `low` (`g.quality('low')`)
- 30 pictures a second that are even look better than 45 that jump. When `low` still misses 40 ms on the weak phone, give `low` a limit of 30
- `g.quality(level)` fixes the level for tests (`fixed: true`): steps 5 to 7 respect that
- No report about slow phones to us, not even a number without a name: we ask families instead (T-004)

## Done when
- [x] Tests: the meter goes down after two bad samples and never up; the level survives a restart and not a new version; low power means 30 pictures
- [x] `quality.test.ts` proves that every field of `Quality` is used: a level with other numbers changes what is handed to the stage
- [x] The largest globe is built without a slice above 20 ms in the test, and the result is the same as before
- [x] The numbers stand in `docs/ARCHITECTURE.md`, and three real phones have a filled column in the sheet, or the task says that it waits for them
- [x] A model that never comes (test: its file is held back) leaves no question alone: a portrait stands there in the welcome, at the door and in the first garden

**Seen from outside** (2026-12-29-a, 09:21 UTC, by the builder of the games): while the *statue* is played, two sheets of Mist as large as the screen are painted at once, the one of the meeting and the one of the game (`games/toys/Statue.tsx`). Measure that moment first on a cheap phone: one of the two could wait.

**Done already** (30 December, 13:00 UTC): the time for building the map in one picture is no fixed 3 ms any more (`sliceMs` in `apps/mobile/src/stage/globe/work.ts`): 15 % of the last picture, at least 3 ms and at most 150 ms, behind the curtain 30 % and at least 14 ms. The meter of the quality does not count these pictures. On the emulator of GitHub (13:07 to 13:11 UTC, one picture a second or less) the first square of the streets was there 26 seconds after the start of the scene and the last of 49 after 197 seconds, the nearest first; when the screen is opened again all of them come from the cache within two seconds. The thread that builds is not the one that draws, so try 25 or 30 % on the cheap phone, too.
Measure on the cheap phone how many seconds pass from "Start our walk" until seams and grass are there, and whether walking stutters meanwhile.

## Where it stands
Steps 1 to 9 and 11 are built. The columns of the three real phones are still empty: step 10 needs a person, that is [T-315](T-315-measure-the-speed-on-three-real-phones.md) now, and lines V16 and V17 of the sheet are its way.

- **Map (3, 4):** `mapOf(quality)` hands 60,000 / 110,000 / 150,000 triangles and `viewM` to the builder, a new level plans again. `globeMapSteps` in `packages/globe` yields between small pieces, `drawMap` in the world store runs them in slices of 8 ms
- **Level (5, 6, 7):** `createCare`, `recallLevel`, `settleLevel` and `onLowPower`; `viewOf(quality)` is all that the engine hears. Smooth edges change only with the next view, react-viro cannot do it otherwise
- **Who is there (11):** `stage/actors/arrivals.ts` and `useStandIn`. Used by `OnStage` for every showcase with `instead`, by `useModelMissing` (meeting, first meeting, story) and by the garden. Tests that hold the models back: `e2e/slow-phone.spec.ts`
- **Numbers (1, 2, 8, 9):** ARCHITECTURE 5 and 9, `stage/speed.ts`, the page `speed` of the gallery, `.github/scripts/package-size.sh`

Look at this first: nothing here was seen on a real phone.

**Seen from outside** (2026-12-30-a, 14:35 UTC): your new `packages/globe/test/steps.test.ts` was written over a file of that name with eleven tests of `StepWalker` (T-295 and older: the steps of a family, houses, the river, the compass). They are back as `packages/globe/test/walk-steps.test.ts`, yours stays where it is. Both are green together. Before a new file: `ls` first.
