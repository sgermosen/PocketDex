---
id: T-268
title: Keep every browser test green on the slow machines of GitHub
phase: 1
tier: sonnet
size: M
area: app
status: taken
since: 2026-12-30 05:47
by: 2026-12-30-a
needs: []
files: [e2e/album.spec.ts, e2e/cosmetics.spec.ts, e2e/garden.spec.ts, e2e/photo.spec.ts, e2e/shell.spec.ts, e2e/store.spec.ts, e2e/support/game.ts, e2e/support/family.ts, apps/mobile/src/features/store/Doors.tsx, apps/mobile/src/features/album/use-turning.ts, apps/mobile/src/features/album/turning.ts (new), apps/mobile/src/features/garden/use-arrival.ts, apps/mobile/src/features/garden/GardenScreen.tsx, apps/mobile/src/state/session/store.ts, apps/mobile/test/session.test.ts, apps/mobile/test/features/album.test.ts]
verify: npm run look -- album cosmetics garden photo shell store
parts: []
---

## Goal
*CI* plays all 437 browser tests on eight machines, one run after the other. On 30 December one run came to its end for the first time (52682067668, commit `d047480`, 04:50 UTC): 389 green, 23 red, 25 never begun, because four of the eight machines reached their limit of 45 minutes.
All of the 23 are green on a quicker computer. A phone of 100 euros is as slow as these machines, so each of them is either a fault that a family with a cheap phone meets, or a test that measures time. Find out which, and repair the right one.

## What was red
| Test | What was on the screen | A first look |
|---|---|---|
| `album:138` leafs with quick fingers | Three quick touches on "next", page 4 never came | Is a touch lost while the page before still turns? Then it is the app |
| `cosmetics:66, 79, 111, 138` | The globe was there, `g.stage(40_000, true)` said no | A whole globe takes longer than 40 s to draw there. `PATIENCE` in `e2e/support` knows how slow a machine is |
| `garden:159, 225` | **The app.** The celebration ended when the garden fell asleep, a moment after it was left. Whoever came back before that found it again, and on a slow machine everybody does | `use-arrival.ts` ends it when somebody comes back to the front. The test turns round on the doorstep now |
| `garden:440`, with the 3D picture | 12 minutes, then the end. *Open the pot* is still there | The finger did not find the pot, or the picture was not ready |
| `photo:526` three friends and a heart | "Your picture" is there, the name “Wandering Noodle” is not | Belongs to one of the first questions of the test, see line 315 |
| `shell:51` the second touch of a quick finger | The sheet of the bag is there; its ground was read before it had a colour | Most likely the test looks one frame too early |
| `store:536` a father in Mexico | **Twice out of twice.** The phone of the father says "Our letter is waiting" although the link of the letter was opened, for seven minutes | See below |

Not here: `outing:160` and `globe:34` held two thumbs for a number of milliseconds (repaired: `game.hold(names, () => game.at('globe'))` holds until something has happened), `encounter:285` (T-033), `settings` seven times (T-073), `match:234` (T-051), `pairing:96` (T-061), `creature:262` (T-041).

## What is known about the father
`confirm()` in `e2e/support/family.ts` opens the link, waits for the answer of the server and asks once more who this is (`GET /v1/me`). `Closed` in `Doors.tsx` asks again when it appears, and never after that. So both answers were lost or old. Two ideas: an older question that is still on its way is answered last (`refresh()` in
`state/session/store.ts` takes whatever comes last), or a question that failed is forgotten quietly. In both cases a parent who confirms the address on another machine sits in front of a closed door. `account/Letter.tsx` and `pairing/Letter.tsx` listen for the app coming back to the front, `Doors.tsx` does not.

## Steps
1. One file after the other: `npm run look -- <file> -g "<title>"` plays it on such a machine and brings back what it said and all pictures. Reproduce it first, here with a slow processor (`Emulation.setCPUThrottlingRate`, see `e2e/support`) if that is quicker
2. Decide: the app or the test. A test must never be made patient where a child would have to be
3. Repair, with a unit test where it was the app
4. Then all six files in one go

## Easy to get wrong
- A longer wait hides a lost touch. First find out whether the touch arrived
- Other people work in `garden` and `creature`: read the file again right before you change it, and keep the change small
- Do not touch `ci.yml`, it belongs to T-089. When this is done the sum is about 290 minutes, so eight machines need 37 each

## Done when
- [ ] All six files are green twice in a row on machines of GitHub
- [ ] Every fault of the app has a test that is red without the repair
- [ ] `npm run check` is green

**From the lead, 06:02 UTC.** `ci.yml` plays the browser part only two hours after the last time, or when a commit message says `[whole game]`: twelve machines behind every push left nobody else a place. Your twelve parts stay. For six files twice in a row use `npm run look`, and
at the very end one commit with `[whole game]` in its message.

**Seen from outside** (2026-12-29-a, 05:58 UTC): I played six of them again on a machine of GitHub with the code of 05:39, before I saw that you have them (nothing of mine is in these files).
- `outing:160` and `shell:51` are green. `album:138` is red again, at *Page 3 of 5*: two of the three pulls counted, so one is lost, twice out of twice
- `cosmetics`, four times red: **nothing hangs there.** `g.awaited()` every eight seconds, on my computer: 35, 24, 15, 0, then the scene is ready, after 33 s here. Since T-093 and T-094 the whole globe has all its scenery, and there it takes longer than 40 s. A real wait for more files, so `40_000 * PATIENCE` is honest
- `ci.yml` has twelve parts since 05:40, and each ends by itself after 54 minutes, so it also says *why* something was red. Before, a part that was cut off told nothing
- `garden creature photo store match pairing` play there since 05:42 (`garden-my9ph3wr`), I write the result here

## Where it stands
What each of them was, and what was done. Green twice on GitHub is still missing for all of them: its machines had a long queue.

| Test | Whose fault | What was done |
|---|---|---|
| `album:138` | **The app.** The gesture knew the page of the last picture. Three fingers before the next picture all pulled at page 1 | `turning.ts` counts what has happened in its order, `use-turning.ts` keeps the aim on the thread of the fingers. Unit tests in `album.test.ts`, and a browser test in which the app cannot draw between three fingers |
| `cosmetics` | The test: 40 s for a picture without a graphics card | `game.everythingOnStage()` in `e2e/support/game.ts` knows how slow a machine is |
| `garden:440` | The test: whoever does nothing for 20 s gets the whole meadow back, and the machine drew the picture of the friend for longer. The button "back" was gone then | The test waits for the meadow to come back by itself, which nothing had tested before |
| `photo:526` | The test: the name in its log is that of another test. The picture was there, but a minute was over | `PATIENCE` |
| `shell:51` | **The app**, repaired already in `FirstMoments.tsx`: the shield counted from the moment when it was made, and was gone before a slow phone had drawn the sheet | Nothing left to do, see the test "a slow phone counts from the first picture" |
| `store:536` | The test: in that commit nobody opened the letter of the father. The same evening `store.spec.ts` got its `confirm()` | Nothing left to do for it. What the search found is better now all the same: `refresh()` keeps the answer to the newest question, and the closed door looks again when the app comes back and every ten seconds, with a unit test and a browser test |
| `garden:159, 225` | "Hello, Grandoze!" of the newcomer stands there and stays | Did the pot open with a finger that came too early, or did the touch on "Hello" get lost? |
| `garden:440`, with the 3D picture | 12 minutes, then the end. *Open the pot* is still there | The finger did not find the pot, or the picture was not ready |
| `photo:526` three friends and a heart | "Your picture" is there, the name “Wandering Noodle” is not | Belongs to one of the first questions of the test, see line 315 |
| `shell:51` the second touch of a quick finger | The sheet of the bag is there; its ground was read before it had a colour | Most likely the test looks one frame too early |
| `store:536` a father in Mexico | **Twice out of twice.** The phone of the father says "Our letter is waiting" although the link of the letter was opened, for seven minutes | See below |

Not here: `outing:160` and `globe:34` held two thumbs for a number of milliseconds (repaired: `game.hold(names, () => game.at('globe'))` holds until something has happened), `encounter:285` (T-033), `settings` seven times (T-073), `match:234` (T-051), `pairing:96` (T-061), `creature:262` (T-041).

## What is known about the father
`confirm()` in `e2e/support/family.ts` opens the link, waits for the answer of the server and asks once more who this is (`GET /v1/me`). `Closed` in `Doors.tsx` asks again when it appears, and never after that. So both answers were lost or old. Two ideas: an older question that is still on its way is answered last (`refresh()` in
`state/session/store.ts` takes whatever comes last), or a question that failed is forgotten quietly. In both cases a parent who confirms the address on another machine sits in front of a closed door. `account/Letter.tsx` and `pairing/Letter.tsx` listen for the app coming back to the front, `Doors.tsx` does not.

## Steps
1. One file after the other: `npm run look -- <file> -g "<title>"` plays it on such a machine and brings back what it said and all pictures. Reproduce it first, here with a slow processor (`Emulation.setCPUThrottlingRate`, see `e2e/support`) if that is quicker
2. Decide: the app or the test. A test must never be made patient where a child would have to be
3. Repair, with a unit test where it was the app
4. Then all six files in one go

## Easy to get wrong
- A longer wait hides a lost touch. First find out whether the touch arrived
- Other people work in `garden` and `creature`: read the file again right before you change it, and keep the change small
- Do not touch `ci.yml`, it belongs to T-089. When this is done the sum is about 290 minutes, so eight machines need 37 each

## Done when
- [ ] All six files are green twice in a row on machines of GitHub
- [ ] Every fault of the app has a test that is red without the repair
- [ ] `npm run check` is green

**From the lead, 06:02 UTC.** `ci.yml` plays the browser part only two hours after the last time, or when a commit message says `[whole game]`: twelve machines behind every push left nobody else a place. Your twelve parts stay. For six files twice in a row use `npm run look`, and
at the very end one commit with `[whole game]` in its message.

**Seen from outside** (2026-12-29-a, 05:58 UTC): I played six of them again on a machine of GitHub with the code of 05:39, before I saw that you have them (nothing of mine is in these files).
- `outing:160` and `shell:51` are green. `album:138` is red again, at *Page 3 of 5*: two of the three pulls counted, so one is lost, twice out of twice
- `cosmetics`, four times red: **nothing hangs there.** `g.awaited()` every eight seconds, on my computer: 35, 24, 15, 0, then the scene is ready, after 33 s here. Since T-093 and T-094 the whole globe has all its scenery, and there it takes longer than 40 s. A real wait for more files, so `40_000 * PATIENCE` is honest
- `ci.yml` has twelve parts since 05:40, and each ends by itself after 54 minutes, so it also says *why* something was red. Before, a part that was cut off told nothing
- `garden creature photo store match pairing` play there since 05:42 (`garden-my9ph3wr`), I write the result here

## Where it stands
What each of them was, and what was done. Green twice on GitHub is still missing for all of them: its machines had a long queue.

| Test | Whose fault | What was done |
|---|---|---|
| `album:138` | **The app.** The gesture knew the page of the last picture. Three fingers before the next picture all pulled at page 1 | `turning.ts` counts what has happened in its order, `use-turning.ts` keeps the aim on the thread of the fingers. Unit tests in `album.test.ts`, and a browser test in which the app cannot draw between three fingers |
| `cosmetics` | The test: 40 s for a picture without a graphics card | `game.everythingOnStage()` in `e2e/support/game.ts` knows how slow a machine is |
| `garden:440` | The test: whoever does nothing for 20 s gets the whole meadow back, and the machine drew the picture of the friend for longer. The button "back" was gone then | The test waits for the meadow to come back by itself, which nothing had tested before |
| `photo:526` | The test: the name in its log is that of another test. The picture was there, but a minute was over | `PATIENCE` |
| `shell:51` | **The app**, repaired already in `FirstMoments.tsx`: the shield counted from the moment when it was made, and was gone before a slow phone had drawn the sheet | Nothing left to do, see the test "a slow phone counts from the first picture" |
| `store:536` | Not proven yet | `refresh()` believes the newest question and not the last answer; the closed door asks again when the app comes back and every ten seconds |
| `garden:159, 225` | Not known yet: the finger on "Hello" arrived, and the page of the friend did not open | |
