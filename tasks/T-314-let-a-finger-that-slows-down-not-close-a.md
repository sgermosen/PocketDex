---
id: T-314
title: Let a finger that slows down not close a sheet or spin the globe back
phase: 1
tier: sonnet
size: S
area: app
status: taken
since: 2026-12-30 14:22
by: 2026-12-30-a
needs: []
files: [apps/mobile/src/ui/surfaces/Sheet.tsx, apps/mobile/src/ui/shell/Toasts.tsx, apps/mobile/src/stage/hands.ts, e2e/tray.spec.ts]
verify: npx vitest run --project mobile ui/ stage/ && npm run e2e -- tray
parts: []
---

## Goal
Nothing goes the other way than the finger. Today a sheet may close although it was pushed up, a note may leave although it was pulled down, and the globe may spin back after a turn.

## What is known (30 December, 14:20 UTC, found while building T-301)
- The speed at the end of a gesture is no proof of its direction. The gesture library lays a parabola through the last points (`LeastSquareSolver.ts` in its web part; the tracker of Android does the same by default). For a finger
  that runs and slows down before it leaves the glass, that parabola already comes back: 200 points in 40 ms and then 32 ms of slowing down give 2,900 points a second **backwards** (calculated with the code of the library). The album lost pages by it
- Three more places trust the sign of the speed. **Read in the code only, nobody has seen them fail:**
  - `Sheet.tsx`, `event.velocityY > 900` closes: also after a quick push upwards that slows down
  - `Toasts.tsx`, `event.velocityY < -400` sends the note away: also after a pull downwards that slows down
  - `stage/hands.ts`, `letGo` gives `velocityX` to `rig.fling`: the globe spins back
- The album has the repair: `follow` and `goesOver` in `features/album/turning.ts`. The way of the finger over the glass says where it goes, the speed only how quick it was

## Read first
- `apps/mobile/src/features/album/turning.ts`, and in `e2e/album.spec.ts` the test *a finger that slows down before it lets go ...*: it tells the gesture the times of a real finger, so it says the same on every computer

## Steps
1. Show each of the three with such a finger first. What cannot happen is written down here and left alone
2. Move `follow` to a place in `ui` that all of them can use (the album as well), and let the way decide
3. `Sheet.tsx` and `Toasts.tsx` are used by every screen: change nothing for a finger that is quick and does not slow down

## Done when
- [ ] A sheet that is pushed up stays, a note that is pulled down stays, and the globe never spins against the finger, each with a test that was red before
- [ ] A quick finger still closes a sheet, sends a note away and spins the globe
- [ ] `npm run check` is green

## Where it stands
Just started.
