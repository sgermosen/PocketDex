---
id: T-172
title: Let a new walk ask again for steps and position when the phone would show its question
phase: 1
tier: sonnet
size: S
area: app
status: taken
since: 2026-12-30 03:39
by: 2026-12-30-a
needs: [T-031, T-069]
files: [apps/mobile/src/services/phone/permission.ts, apps/mobile/src/services/phone/steps.ts, apps/mobile/src/services/phone/location.ts, apps/mobile/src/contracts/services.ts, apps/mobile/src/contracts/state.ts, apps/mobile/src/state/world/store.ts, apps/mobile/src/features/globe/use-sensors.ts, apps/mobile/src/features/globe/Trouble.tsx, packages/i18n/src/en/home.ts, packages/i18n/src/es/home.ts, apps/mobile/test/permission.test.ts, apps/mobile/test/world-loop.test.ts, e2e/globe.spec.ts]
verify: npx vitest run --project mobile world-loop permission && npm run e2e -- globe
parts: []
---

## Goal
A careful grown-up answers *Only this time* when Android asks for the position. On the next day the live map says that it cannot walk with us and shows the way into the settings of the phone, although one touch would be enough: the phone would simply ask again.
The same happens to the steps after a single *Don't allow*. The camera had this mistake too, and T-069 has repaired it there. Walking needs a little more, because it begins by itself.

## Read first
- `apps/mobile/src/services/phone/permission.ts` with its test: `permissionOf` (every "no" counts) and `permissionOnTouch` ("no" only counts when the phone would not ask any more). `canAskAgain` of Expo is exactly that on Android; on an iPhone it is false after every "no".
- `start` in `apps/mobile/src/state/world/store.ts`: `'unasked'` leads to `request()`. `apps/mobile/src/features/globe/use-sensors.ts`: who calls `start`, and when.
- `WaysOut` and `TroubleLine` in `apps/mobile/src/features/globe/Trouble.tsx`.

## Steps
1. `steps.ts` and `location.ts` answer with `permissionOnTouch`. `permissionOf` stays for the reminders.
2. `start(mode, { ask: boolean })` in the store: with `ask: false` it takes `'unasked'` as `'denied'` and never calls `request()`.
3. `useSensors`: the first start of a walk asks, once. `again()`, which runs whenever the app comes back to the front, starts with `ask: false`. `choose` in `useWay` is a touch, so it asks.
4. While somebody said "no" but the phone would ask again, the big button of `WaysOut` is *"Ask once more"* / *"Pregunta otra vez"* (`choose(mode)`), and the settings stay the quiet way below it. When it would not: as today.
5. The live map has words of its own. Today it says *"The phone asks if I may feel your steps"* and *"I cannot feel your steps"* while it is about the position: *"The phone asks if the map may see where we are."* and *"The map cannot see where we are."*, with the sign `map` instead of `steps`.

## Easy to get wrong
- On Android the question of the phone puts the app into the background for a moment. If `again()` asks, it asks after every "no", until the phone never shows the question again.
- A second "no" is for good on Android. So nobody is asked twice in one walk without a touch.
- The position is only asked for when a grown-up has switched the live map on. Nothing of it goes into a log.

## Done when
- [ ] A test with a phone that says "no, but ask me again": one question at the beginning of a walk, none when the app comes back, one more after a touch, none after the final "no".
- [ ] Both walking modes were looked at in both languages, before and after a "no".
- [ ] `npm run check` is green.

## Where it stands
Just started.
