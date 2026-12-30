---
id: T-205
title: Keep the code of the globe out of the list of open apps and out of screenshots
phase: 2
tier: sonnet
size: S
area: app
status: taken
since: 2026-12-30 09:23
by: 2026-12-30-a
needs: [T-071]
files: [apps/mobile/package.json, package-lock.json, apps/mobile/plugins/unwanted-permissions.json, apps/mobile/src/contracts/services.ts, apps/mobile/src/services/phone/device.ts, apps/mobile/src/services/create.ts, apps/mobile/src/nav/hooks.ts, apps/mobile/src/nav/index.ts, apps/mobile/src/features/place-globe/CopyGlobe.tsx, e2e/place-globe.spec.ts, docs/legal/SAFETY_CONCEPT.md]
verify: npm run typecheck -- mobile && node apps/mobile/scripts/check-privacy.mjs && npm run e2e -- place-globe
parts: []
---

## Goal
The code on the page *For another phone* contains the place of the globe: it says where a family lives. It covers itself as soon as the app is not in front any more (`ShowCode` in `apps/mobile/src/features/place-globe/CopyGlobe.tsx`). **On Android that comes too late for the picture in the list
of open apps:** the phone takes it in the moment in which somebody leaves the app, before a line of ours has run. There the code stays, large enough to be scanned, until the app is opened again. And nothing stops a screenshot, which then lies in the photos of the phone and in their backup.

## What is there already
- `ShowCode` knows when the code can be seen (`shown`) and gives it to `useAwake(shown)` (`apps/mobile/src/nav/hooks.ts`). On an iPhone it covers the code already when the app is *inactive*: that is before the picture is taken. Nobody has looked at that on a real iPhone yet (T-261).
- Android has a switch for the window: `FLAG_SECURE`. As long as it is on, the list of open apps shows an empty page and a screenshot is refused.
- `expo-screen-capture` (58.0.6 on 30 December 2026, by Expo, no dependencies, nothing in it uses the network) sets it: `preventScreenCaptureAsync(key)`, `allowScreenCaptureAsync(key)`. On an iPhone the same call hides the window from screenshots.
  **It brings three permissions along** that we do not want: `READ_EXTERNAL_STORAGE`, `READ_MEDIA_IMAGES` and `DETECT_SCREEN_CAPTURE`. The first two are in `plugins/unwanted-permissions.json` already, the third one is not. Its Android part also registers a listener for screenshots when the app starts.
  Is that too much for a flag? A module of our own is about 20 lines of Kotlin.

## Steps
1. `DeviceService.hidden(on: boolean)` beside `keepAwake`: the phone, and the pretend phone in `create.ts` that writes it into its diary (`write('hidden', on)`), so that a test can see it.
2. `useHidden(on)` in `nav/hooks.ts`, like `useAwake`. Only this page uses it: nobody shall wonder why no picture can be taken of the rest of the game, and `npm run look -- phone` lives from pictures.
3. `useHidden(shown)` in `ShowCode`. The flag goes off with the cover, and also when the page is closed.
4. `DETECT_SCREEN_CAPTURE` into the unwanted permissions, with the reason. `docs/legal/SAFETY_CONCEPT.md`, the line *Learn where home is*: one sentence more.
5. The browser test of the code asks the diary: on with the code, off with the cover. Then `npm run look -- finger` or a real phone: open the code, press the button for the open apps, look.

## Easy to get wrong
- The flag has to be on **before** the code is drawn, and may only go off after it has gone.
- On Android 14 and newer the phone tells the family that this app hides its page. That is right here, and wrong everywhere else.

## Done when
- [ ] A screenshot and the list of open apps of an Android phone show no code.
- [ ] The finished app asks for no permission more than before (`tools/native-privacy.mjs`).
- [ ] Every other page can be photographed as before.

## Where it stands
Just started.
