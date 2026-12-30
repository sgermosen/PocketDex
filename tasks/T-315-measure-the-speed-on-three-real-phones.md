---
id: T-315
title: Measure the speed on three real phones
phase: 2
tier: human
size: S
area: app
status: open
needs: [T-105]
files: [apps/mobile/README.md, docs/ARCHITECTURE.md, apps/mobile/src/stage/quality.ts]
verify: node tools/tasks.mjs check
parts: []
---

## Goal
T-105 set limits for a cheap phone and built a page that measures them, but no real phone was there. Three of them say whether the limits are right and which numbers of the game have to change: an iPhone, a good Android phone, and one with Android 8 to 10 and 3 GB of memory.

## Steps
1. Build app D for each phone, a release build with the test controls: [`apps/mobile/README.md`](../apps/mobile/README.md#c-and-d-release-builds). A debug build is several times slower and says nothing.
2. Line V16 of [the sheet](../apps/mobile/README.md#the-sheet): ⋮, *Speed*, *Measure*, ten minutes of globe, and once more. Nothing is sent. The lines can be copied with a long touch, and with a cable they stand in the log of the phone behind `[speed]`.
3. Lines H2, V8 and V17, with app A or C.
4. Compare with [the limits](../docs/ARCHITECTURE.md#fast-enough). Where a phone misses one, look here first:
   - `low` still needs more than 40 ms: give `low` a limit of 30 pictures (`fps` in `qualityFor`), because an even 30 looks better than a 45 that jumps
   - 30 pictures save no battery beside the level `low` itself: take `fps` out of `quality.ts`
   - streets and grass come late after *Start our walk*: try 25 or 30 % for `sliceMs` in `apps/mobile/src/stage/globe/work.ts`
   - the statue among the soothing games stutters: two sheets of Mist lie above each other there (`games/toys/Statue.tsx`), and one of them could wait
5. **The first start after installing.** Three of three looks at the Android app on an emulator without a graphics card (30 December, 13:36, 14:13 and 14:34 UTC) met *Input dispatching timed out* while the globe was opened for the very first time: 251 pictures were missing in a row, over four seconds. The second start was always quick. Install the app anew on the cheap phone, open it, and touch the picture all the time:
   does it ever stand still for more than a second, or does Android ask whether to wait? If so, write down what was on the screen, and read `adb logcat -d | grep -E "Skipped|ANR"`.
6. *Eight friends at the fire* decides whether the rounder models of T-166 (12,000 triangles in place of 7,000) are possible: write one sentence into that task.

## Done when
- [ ] Three phones have a filled column in the sheet, and the six answers of the page stand below its table
- [ ] Each limit in `docs/ARCHITECTURE.md` that was wrong is corrected, with its reason
- [ ] What a phone has missed is repaired, or has a task of its own
