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

**For the second pair of eyes:** a finger that goes to and fro several times before it lets go; a left hand; a page that is pulled back beyond the place where the finger began. On a real phone: drum through the album with quick and with lazy fingers.

**Not looked at:** two hands that drum so quickly that the second finger is down before the first has left. The gesture takes both for one finger, so they turn one page.

**Beside the way:** sheets, notes and the globe trust the same speed: T-314.
