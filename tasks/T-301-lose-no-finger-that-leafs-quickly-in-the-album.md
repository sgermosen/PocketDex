---
id: T-301
title: Lose no finger that leafs quickly in the album
phase: 1
tier: sonnet
size: S
area: app
status: taken
since: 2026-12-30 14:01
by: 2026-12-30-a
needs: []
files: [apps/mobile/src/features/album/use-turning.ts, apps/mobile/src/features/album/turning.ts, apps/mobile/src/features/album/TurningLeaf.tsx, apps/mobile/src/features/album/AlbumScreen.tsx, apps/mobile/test/features/album-turning.test.ts, e2e/album.spec.ts]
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
- [x] It is known why the page is lost, and it stands here
- [x] 48 repetitions on a busy machine are green

## Where it stands
**Finished at 14:22 UTC on 30 December, waits for a second pair of eyes.**

**Why the page was lost.** The guess was right, and a real finger can meet it. In 60 rounds (a third at full speed, a third with the processor slowed down 4 times, a third 10 times) 5 lost a page, one of them at full speed, and every time one finger was said to fly backwards although it had only ever gone forwards:

| Finger | `translationX` | `amount` | `aim` before | `velocityX` | |
|---|---|---|---|---|---|
| 1 | -179 | 0.54 | 0 | -17,612 | goes over |
| 2 | -179 | 0.54 | 1 | **+206,152** | taken for a change of mind |
| 3 | -179 | 0.54 | 1 | -438,550 | goes over |

The gesture library reckons the speed with a parabola through the last points. When the finger runs and then slows down, or when the computer hesitates before the last point, the end of that parabola already comes back. For fingers with a point every 8 ms:
200 points in 40 ms, then 32 ms of slowing down, are 2,900 points a second backwards; 600 were enough to lose the page. The tracker of Android fits the same parabola by default, so a child can meet this on a phone. That is calculated with the code of the browser part and with what is known about Android, not seen on a real phone.

**What works now.** The way of the finger over the glass says where it is going, the speed only whether it was quick (`follow` and `goesOver` in `turning.ts`). Whoever comes back 14 points or more has turned round; less is a finger that rolls when it lets go.
A short, quick finger that slows down turns its page now as well. Whoever comes back quickly keeps the page, as before.

**Checked**
- `three fingers`: 48 of 48 green on this computer with a load of 12 on 4 processors. Not on GitHub, because `npm run look` cannot repeat a test. Before the repair 5 of 60 were lost (measured with a scratch script)
- New in `album.spec.ts`: *a finger that slows down before it lets go ...*. It tells the gesture the times of a real finger. With the old rule it is red (+2,225 points a second for all three fingers), and the speed of the computer plays no part in it
- New in `album-turning.test.ts`: four tests; the two that play whole fingers are red with the old code
- All 15 tests of `album` on GitHub, after the last change

**Looked at by 2026-12-30-a (15:30 UTC):** played with real touches of the browser, 38 stories on a quick phone, one 6 times and one 20 times as slow, in calm mode, with a keyboard, with the largest letters on the smallest phone and on a tablet. Eight stories went wrong, all repaired:
- **The phone took the finger away, and a page turned** ("back" from the edge, a letter that comes in). `onDeactivate` asks `canceled` now
- **A finger was lost when a slow phone heard of it only once or twice on its way.** The way was counted from the moment when the gesture was sure; now it counts from the touch
- **A finger that trembled at its beginning was lost:** one point back decided for the wrong side. Whoever goes 14 points beyond its beginning gets the page on the other side now, also at the first and the last page
- **A thumb that rests on the page halved every pull, and of two hands that drum one lost its page.** Each finger is followed for itself now (`fingers` and `held` in `use-turning.ts`). Two fingers that pull together turn one page
- **After a finger that had begun on a falling page and left the book at its side, the next one was lost** (only in a browser). While a page turns, the stickers of both pages hear nothing, the book does
- A finger or a mouse that pulled quickly, rested and then let go was called quick (only in a browser). `speedNow`, together with T-314
- On a tablet the page flew over the title and the globes: a larger book is looked at from further away now (`distance`)

**Checked:** 64 times *three fingers* and 63 times *two hands* on this computer with a load of 11 to 15 on 4 processors, no page lost. Two new tests in `album.spec.ts`, seven new ones in `album-turning.test.ts`, where the glass tells of its fingers as the library does. All 17 tests of `album` on GitHub.
The turning looked at in pictures: forwards, backwards, calm, small, tablet.

**Only a real phone can say:** line V4 of the sheet in `apps/mobile/README.md` (quick and lazy fingers, two hands, a thumb that rests, "back" from the edge). The order in which Android and iPhones tell their touches is read from the code of the library, not seen.
