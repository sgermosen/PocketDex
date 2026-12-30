---
id: T-301
title: Lose no finger that leafs quickly in the album
phase: 1
tier: sonnet
size: S
area: app
status: taken
since: 2026-12-30 14:00
by: 2026-12-30-a
needs: []
files: [apps/mobile/src/features/album/use-turning.ts, apps/mobile/src/features/album/turning.ts, apps/mobile/test/features/album-turning.test.ts, e2e/album.spec.ts]
verify: npm run e2e -- album
parts: []
---

## Goal
A child that drums through the album gets one page for every finger, always. Today one of three is lost now and then.

## What is known (30 December, 13:30 UTC, second look at T-274)
- `e2e/album.spec.ts`, *three fingers that come before a slow phone has drawn once turn three pages*, was red once in a longer run: the book stood at *Page 3 of 5* instead of 4. Four repetitions right after it were green
- It is older than T-274: the app of 08:36 UTC (commit `39fffcb`) was red 3 times of 24 on a busy machine
- Repeat it with `npm run e2e -- album -g "three fingers" --repeat-each 24` while other tests run on the same machine
- **Not known: whether a real finger can meet this.** The test sends all three fingers within the same moment, so the speed that the gesture reckons with may be anything. A guess that nobody has checked: `onDeactivate` in `use-turning.ts` takes a speed against the way of the page (`flick < -FLICK`) for a change of mind

## Steps
1. Write down `velocityX`, `translationX`, `amount` and `aim` of every finger in a run that fails, and find out where the third page is lost
2. If it can happen on a phone, repair it in `turning.ts` or `use-turning.ts` with a unit test. If only the test can do it, give its fingers a time as real ones have, and say so in the test

## Done when
- [ ] It is known why the page is lost, and it stands here
- [ ] 48 repetitions on a busy machine are green

## Where it stands
Just started.
