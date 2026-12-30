---
id: T-325
title: Keep the Android app alive when two lights come one after the other
phase: 1
tier: opus
size: S
area: app
status: taken
by: 2026-12-29-a
since: 2026-12-30 16:31
needs: [T-096]
files: [apps/mobile/src/stage/look/next-light.ts (new), apps/mobile/src/stage/look/StudioLight.tsx (new), apps/mobile/src/stage/look/Weather.tsx, apps/mobile/src/stage/Root.tsx, apps/mobile/test/stage/next-light.test.ts (new)]
verify: npx vitest run --project mobile next-light && npm run look -- phone -g "globe-asleep|encounter|game-statue|game-night-lights|campfire|garden"
parts: []
---

## Goal
On an Android phone that is busy the game disappears without a word when the globe wakes up, or when somebody goes from one scene into another. It happens only sometimes, so a family would call it "it crashes".

## What happens
Seen once, in the look `phone-myacb6h5` of 30 December (16:25:33 UTC, on the way from the little game *statue* to *night lights*):

```text
16:25:32.511  Viro : Loading Radiance HDR file [.../studio-sleep-cozy-hollow.1dnxq8o.hdr]
16:25:33.356  Viro : Loading Radiance HDR file [.../studio-out-mini-cozy-hollow-6.12q4g1z.hdr]
16:25:33.881  libc : Fatal signal 11 (SIGSEGV), code 1 (SEGV_MAPERR), fault addr 0xce500000000 in tid 3829 (GLThread 69)
    #01 pc 00000000003d3894  libviro_renderer.so
    #02 pc 000000000040460c  libviro_renderer.so (VROPlatformRunTask(int)+456)
```

The address `3d3894` lies in the task that `PortalScene.setLightingEnvironment` gives to the drawing thread (`llvm-objdump -d` of `viro_renderer-release.aar`, ViroReact 3.6.0: it calls `VROPortal::setLightingEnvironment` a few lines later). `javap -c` of `VRTLightingEnvironment` shows the rest:
1. A light from all sides is loaded: `completed()` hands the **number of its memory** to the drawing thread, and nobody holds the memory
2. The next light is loaded: `completed()` first calls `dispose()` for the last one, and its memory is free at once
3. The drawing thread was busy with a new set (one picture took more than a second) and only now reads what the number points to. The app is gone

The same happens when the light itself goes away, `onTearDown()`: every set had a light of its own, so each change of scene did that. The iPhone holds the picture (`std::shared_ptr` in `VRTLightingEnvironment.mm`) and is safe.

## Steps
1. One lamp for all sets (`StudioLight.tsx`, in `Root.tsx`), so that a light never goes away with its set
2. The next light waits until the last one is loaded and the engine has drawn three pictures with it (`next-light.ts`). The beat of `ViroGameLoop` comes from the drawing thread itself, once for each picture, after everything that waited there
3. In a browser nothing changes: there every light of a set stays as long as the set does

## Easy to get wrong
- A pause of some seconds would only make it rare. The pictures that were really drawn are the proof
- An engine that says neither "loaded" nor "failed" would keep the first light for ever. Both engines always say one of them (`onLoadEnd`, on Android also `onError`)

## Done when
- [x] A test holds the order: loaded, three pictures, then the next light. And only the newest wish counts
- [x] The scenes of the first look and some more have their picture in the real Android app, and its log has no `Fatal signal`
- [ ] The real iPhone app has the right light in the globe, the meeting, the garden and at the campfire

## Where it stands
**PAUSED since 30 December, 17:11 UTC: the owner goes on on Saturday, 2 January 2027.** Nobody works here now. Everything is on GitHub, and `npm run check` is green with it (17:29 UTC).

**The proof on Android is there** (look `phone-myaczxbs`, read at 17:20 UTC): twelve scenes one after the other in the real app, twelve lights loaded, no `Fatal signal` in the log, and the pictures have the right light in the globe asleep, on the walk and in the evening, in the meeting with and without Mist, in *statue* and *night lights*, at the campfire and in the garden.
**The very next step:** the iPhone, the last open box: `npm run look -- iphone -g "globe-asleep|encounter-clear|globe-walk|campfire|garden"`. GitHub had no free Mac three times on 30 December, so try it in the morning (UTC).

Found and repaired by **charter** of T-038, 16:39 UTC on 30 December. The code and its test are there. On its way: the real Android app with twelve scenes and many changes of light (`.shots/phone/log.txt`). **Very next step:** read that log. Look for `Fatal signal`, and compare the times of the lines `Loading Radiance HDR file`:
two of them within one second are fine now, because the drawing thread has taken the first one. Then the same scenes on the iPhone: `npm run look -- iphone -g "globe-asleep|encounter-clear|globe-walk|campfire|garden"`.

**Decided**
- *Pictures are counted, not seconds.* A light that waited for seconds would arrive visibly late on a good phone, and too early on a bad one
- *One lamp for all sets,* instead of a longer life for each: with the old way the light from all sides was off from the moment a set went until the next one had loaded its own
- *No patched engine,* for the reason that T-140 gives
