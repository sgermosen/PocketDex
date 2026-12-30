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
files: [apps/mobile/src/ui/course.ts (new), apps/mobile/src/ui/index.ts, apps/mobile/src/ui/surfaces/Sheet.tsx, apps/mobile/src/ui/shell/Toasts.tsx, apps/mobile/src/stage/hands.ts, apps/mobile/src/stage/Fingers.tsx, apps/mobile/src/features/album/turning.ts, apps/mobile/src/features/album/use-turning.ts, apps/mobile/src/debug/controls.ts, apps/mobile/test/ui/course.test.ts (new), apps/mobile/test/stage/hands.test.ts (new), apps/mobile/test/features/album-turning.test.ts, e2e/tray.spec.ts, e2e/support/slide.ts (new)]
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
- [x] A sheet that is pushed up stays, a note that is pulled down stays, and the globe never spins against the finger, each with a test that was red before
- [x] A quick finger still closes a sheet, sends a note away and spins the globe
- [ ] `npm run check` is green

## Where it stands
Just started.

## Where it stands
**Built, 15:10 UTC on 30 December. Waits for a second pair of eyes.** All seven tests of `tray` are green on GitHub after the last change, and so are all of `album` and `shell` and those of `stage` and `on-stage` in which a finger touches the picture (after the repair, before the last corrections of the new tests).
Unit tests of `ui/`, `stage/` and `features/album` are green. The box about `npm run check` is open because nobody ran the whole of it here: several others were writing in the same folder.

**All three could happen**, each was seen in the browser before the repair, with a finger that runs 210 points in 40 ms and then slows down for 24 ms: a sheet that was pushed up closed, a note that was pulled down left, and the globe came back by 101 degrees after the finger had turned it the other way.

**What works now**
- `ui/course.ts` knows the way of a finger (`setOut`, `follow`), and what a finger means that lets go (`quickWay` for sheets and notes, `swing` for the globe). The album uses the same `follow`; its rule `goesOver` stayed where it was
- The way counts from the touch and not from the moment when the gesture begins. Otherwise a twitch that rolls back by 2 points has the wrong direction
- Limits as before: a sheet closes after a third of its height or 160 points, or above 900 points a second; a note leaves after 18 points, or above 400
- New for a finger that slows down: a sheet that was pulled down quickly closes although its speed says the opposite, as in the album. The globe gets no swing from such a finger, it stays where it was left
- `g.yaw()` in the test controls: how far fingers have turned the picture

**For the second pair of eyes:** two fingers on the globe where one leaves earlier; a finger that goes to and fro on the handle; calm mode; a finger on a real phone (the speeds are those of the browser part of the library, Android is known only from its code).

**Left alone on purpose:** a sheet that was pulled down by more than a third closes, also when the finger is on its way back up by then. That is a finger that does not slow down, and it was so before.

**Seen from outside** (2026-12-30-a, T-271, 15:50 UTC), one word for `ui/shell/Toasts.tsx`: `press` needs `maxWidth: '100%'`. On every phone a note with two lines is wider than the screen, up to 29 points on each side, and its first and last letters lie outside. The reason: a row in a box that stands in the middle is as wide as
its picture and its words together, and the words alone were asked how wide they are (tried with the engine of React Native 0.88 itself, compiled here). Eleven browser tests see it. Whoever repairs it deletes the line of T-314 in `e2e/support/phone-layout/waits.ts`; then every picture with a note proves it.
