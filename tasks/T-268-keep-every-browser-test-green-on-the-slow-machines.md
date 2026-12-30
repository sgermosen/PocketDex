---
id: T-268
title: Keep every browser test green on the slow machines of GitHub
phase: 1
tier: sonnet
size: M
area: app
status: done
needs: []
files: [e2e/album.spec.ts, e2e/cosmetics.spec.ts, e2e/garden.spec.ts, e2e/photo.spec.ts, e2e/shell.spec.ts, e2e/store.spec.ts, e2e/support/game.ts, e2e/support/family.ts, apps/mobile/src/features/store/Doors.tsx, apps/mobile/src/features/album/use-turning.ts, apps/mobile/src/features/album/turning.ts (new), apps/mobile/src/features/garden/use-arrival.ts, apps/mobile/src/features/garden/GardenScreen.tsx, apps/mobile/src/state/session/store.ts, apps/mobile/test/session.test.ts, apps/mobile/test/features/album.test.ts, apps/mobile/src/nav/hooks.ts, apps/mobile/src/nav/index.ts, packages/i18n/src/en/album.ts, packages/i18n/src/es/album.ts, apps/mobile/src/features/album/AlbumScreen.tsx, apps/mobile/src/features/album/StickerPlace.tsx, apps/mobile/src/features/album/book.ts, apps/mobile/test/features/album-turning.test.ts (new), apps/mobile/test/ui/rows-that-wrap.test.ts]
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
| `garden:159, 225` | "Hello, Grandoze!" of the newcomer stands there and stays | Did the pot open with a finger that came too early, or did the touch on "Hello" get lost? |
| `garden:440`, with the 3D picture | 12 minutes, then the end. *Open the pot* is still there | The finger did not find the pot, or the picture was not ready |
| `photo:526` three friends and a heart | "Your picture" is there, the name “Wandering Noodle” is not | Belongs to one of the first questions of the test, see line 315 |
| `shell:51` the second touch of a quick finger | The sheet of the bag is there; its ground was read before it had a colour | Most likely the test looks one frame too early |
| `store:536` a father in Mexico | **Twice out of twice.** The phone of the father says "Our letter is waiting" although the link of the letter was opened, for seven minutes | See below |

Not here: `outing:160` and `globe:34` held two thumbs for a number of milliseconds (repaired: `game.hold(names, () => game.at('globe'))` holds until something has happened), `encounter:285` (T-033), `settings` seven times (T-073), `match:234` (T-051), `pairing:96` (T-061), `creature:262` (T-041).

## What is known about the father
`confirm()` in `e2e/support/family.ts` opens the link, waits for the answer of the server and asks once more who this is (`GET /v1/me`). `Closed` in `Doors.tsx` asks again when it appears, and never after that. So both answers were lost or old. Two ideas: an older question that is still on its way is answered last (`refresh()` in
`state/session/store.ts` takes whatever comes last), or a question that failed is forgotten quietly. In both cases a parent who confirms the address on another machine sits in front of a closed door. `account/Letter.tsx` and `pairing/Letter.tsx` listen for the app coming back to the front, `Doors.tsx` does not.

**Answered at 06:09 UTC, by the lead:** nobody had opened his letter in the test, neither idea was true. Three fathers were listened to on a machine of GitHub, every question and every answer (code of 05:47 UTC, with `confirm()`): the server says `emailVerified: true`, the phone believes it in the same second, and the store is there 0.7 seconds
after the mother has switched it on. Three of three.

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
- [x] All six files are green twice in a row on machines of GitHub
- [x] Every fault of the app has a test that is red without the repair
- [ ] `npm run check` is green

**From the lead, 06:02 UTC.** `ci.yml` plays the browser part only two hours after the last time, or when a commit message says `[whole game]`: twelve machines behind every push left nobody else a place. Your twelve parts stay. For six files twice in a row use `npm run look`, and
at the very end one commit with `[whole game]` in its message.

**So that we do not repair the same thing twice** (2026-12-29-a, 06:24 UTC): minus zero in `sysSeeds` was repaired by both of us within two minutes, yours stayed. From now on the red runs of *CI* are yours, I only look at files of my own tasks. If something red belongs to one of them, a line under "Seen from outside" there is enough.

**Seen from outside** (2026-12-29-a, 05:58 UTC): I played six of them again on a machine of GitHub with the code of 05:39, before I saw that you have them (nothing of mine is in these files).
- `outing:160` and `shell:51` are green. `album:138` is red again, at *Page 3 of 5*: two of the three pulls counted, so one is lost, twice out of twice
- `cosmetics`, four times red: **nothing hangs there.** `g.awaited()` every eight seconds, on my computer: 35, 24, 15, 0, then the scene is ready, after 33 s here. Since T-093 and T-094 the whole globe has all its scenery, and there it takes longer than 40 s. A real wait for more files, so `40_000 * PATIENCE` is honest
- `ci.yml` has twelve parts since 05:40, and each ends by itself after 54 minutes, so it also says *why* something was red. Before, a part that was cut off told nothing
- The other six, 06:09 UTC (`garden-my9ph3wr`, code of 05:42): **green** are `match:234`, `pairing:120`, `photo:526` and `store:537` (the father in Mexico, 30 s). **Red** are `garden:159` and `:225` (the newcomer and *"Hello, Grandoze!"* stay after the touch on it, for 45 s), `garden:443` with the 3D picture (*Open the pot* is still there after twelve minutes, `back-to-garden` never comes)
  and `creature:262` (picture `left-handed`: something is cut or covered at the end, T-041 is being played by somebody else at the moment)

**Seen from outside** (08:18 UTC, two reports of other builders), red by chance and not from their work:
- `e2e/encounter.spec.ts:285` (*it needs a little walk when the last round was not enough*), found by the review of the rules. Play it ten times in a row before you believe that it is green
- `e2e/match.spec.ts:262` expects two chairs that are taken and gets three: after the touch on the first friend everybody moves up, and for 0.4 seconds no chair answers (`rests` in `features/match/TeamTable.tsx`). **Played five times in a row here at 08:22 and 08:29 UTC: green each time**, so it needs a machine that is much slower. What it means: one of the two touches
  at the beginning (`seat-plumpo`, `seat-snoozle`) was lost, because the helper comes as number three. Make the test say which one: after each of them expect one chair less (`match-seat-(?!free)`, 2 and then 1). When it is red again, the line tells whether the screen had just come or the chair was still resting

## Where it stands
**Looked at by 2026-12-30-a** (second pair of eyes, from 08:53 UTC). What was found and repaired:
- **The app: an arrow and then a finger got the book stuck** on a busy phone. The app heard of the arrow only after the finger had pulled; the page of the finger was stopped for ever, the line below said another page than the one that was seen, and stickers did not answer. Three quick touches on the arrow could count as one,
  because it reckoned from the last picture. Now every message of a finger says how many arrows it knew of (`heard` in `use-turning.ts`), and arrows turn with `turnBy()`. A browser has one thread and cannot show it: `album-turning.test.ts` gives fingers and app a queue each (four of its tests were red before)
- **The app:** on the smallest phone long names below the stickers touched each other and the seam of the page ("Mallowink Muchocolate"). `wide()` in `book.ts` knows now that an M needs three times the room of an i, and 4 points stay free
- **Left out silently, done now:** the two lines about `game.ts` below (07:05 UTC: 700 ms after a picture in several sizes, and the first line of the error in `✘ When "..." stopped`), and the row `who` in the garden (07:53 UTC, below the table)
- **Every repair of the app was taken away once in a copy, and its test was red:** the end of the celebration (`garden:225`), the first wrong repair of it (`garden:196`), the door that looks again (`store:107`), the old gesture (`album:141` and `album:168`). So no longer wait covers a fault
- **Up to five fingers drummed** on the album (12 times) and on a garden with three ready pots (10 times), on a processor eight times slower: the line below the book always named the page that was seen, every open pot had exactly one friend and one hello, and nothing got stuck. On the closed door of the store nothing went wrong either
- **On machines of GitHub, 08:54 to 09:46 UTC, all green:** `photo`, `shell` and `store` (58), `cosmetics` (8), `album` (13, twice), `garden` (17, twice in one run), `store` with the new wait (21). `offer-pass`, `offer-thanks` and `offer-rides` show the right shelf now
- Parts of `npm run check` that touch these files are green: types of mobile and e2e, biome, unit tests of album, garden, store, session, worklets, rows and i18n. The whole check and the commit with `[whole game]` are for the lead
**Seen from outside (07:05 UTC), two things for `e2e/support/game.ts`:**
- After `picture(name, { also: [...] })` the helper waits 300 ms, but a list takes every movement within 500 ms after a change of the size for the phone's own and goes back (`HANDS_BUSY_MS` in `apps/mobile/src/ui/surfaces/same-place.ts`). So `offer-pass`, `offer-thanks` and `offer-rides` of `e2e/store.spec.ts` show the suits at the top of the store, and the
  tests are green all the same. `await this.settled(also.length ? 700 : 300)` at the end of `picture()` repairs it (proven with a scratch test). Look at those three pictures afterwards
- The line `✘ When "..." stopped` should also say the first line of the error (`testInfo.error?.message`): a run that is cut off never prints its list of errors. `stage:77` was red twice more, on both kinds of machines: *the globe should be ready*, as you have guessed. Its owner knows the one line that repairs it

**From the lead: the complete run on GitHub with the code of 05:36** (run 52688011950, eight machines). All eight parts are read: 419 green, 29 red, and five parts were cut off after 45 minutes, so nobody knows about the rest (since 05:49 there are twelve parts, and they say what they know before they are stopped).
- `reminder:226` (*fingers that drum on everything*): `dblclick()` on `remind-switch` came while the shield of the first moments still lay on the new sheet. It took the first touch, the second one counted, and the switch stayed on. Tests cannot all think of that: let `settled()` in `e2e/support/game.ts` wait until `first-moments` is gone, because *still* means that a touch counts. **Done**
- `settings:258`: the same reason, repaired by its owner since then
- `outing:160`: a hand that stays for 2.6 seconds was too short for a slow machine. Repaired at 05:46, it stays until the lantern is awake
- Seven of `place-globe` (T-071), five of `everybody` (T-104) and `festival:252` (T-053): being written at that hour
- `garden:159, 225`, `album:138`, `cosmetics:66, 79, 111, 138`: in your table already, that code was older than your repairs
- `encounter:285` (*goes on where it was after the game was closed*): needed more than its six minutes for three starts. Its owner has made the way shorter since then
- **`stage:77`** (*globe-walk and globe-overview*): red after 1.4 minutes, the machine was stopped before it could say why. It has the same reason as `cosmetics`: `stroll()` in `stage.spec.ts` line 39 gives the globe 60 s, and there it needs more. That file is in work in T-042 and T-180, so it is not changed here: `await game.everythingOnStage({ seconds: 60 })` instead of the `expect` is the whole repair
- `story:103` and `story:127`: written into T-036, both are the test. `wardrobe:161` and `wardrobe:193`: written into T-045, the second one is repaired

What each of them was, and what was done. The lines at which the garden stopped on GitHub (193, 254, 467) say the same. The new tests were played here in a copy with the old code as well: red there, green with the repair (album, garden, door of the store).
On GitHub so far: `cosmetics` whole (8 of 8), and green again are `garden:159, 225, 440`, `album:138`, `photo:526`, `store:536`. **All six files were green twice in a row as whole files there**, each with the code of its hour, because everybody goes on changing the app (names for `npm run look -- --answer`):
- `garden` (17): web-garden-my9saffb, web-garden-my9tk63k
- `cosmetics` (8): cosmetics-my9qcy8m, cosmetics-my9rddc6
- `store` (20): store-my9r6bp3, web-shell-my9tiwvz
- `album` and `photo` (28): web-album-my9uxd4u, web-photo-my9v6lbb
- `shell` (20 and 22): web-shell-my9vshjz, web-shell-my9w2ijc

**Still open**
- `npm run check` was not played as a whole. Its parts that touch these files are green: types of mobile and e2e, biome, and the unit tests of i18n, album, garden, store, session, nav and the worklets
- The commit with `[whole game]` in its message, which plays all files at once
- `stage:77`, `encounter:285` and `match:262` (above) were not touched: their files are in other hands
- **For the second pair of eyes:** open a pot from its tray, look at the celebration, lay the settings over it, leave with "Hello" and turn round at once. That is where the first repair was wrong. Then leaf through the album with three fast fingers on a real phone

`album:138` also touched the book before the shield of the first moments was gone, and so the first finger was lost on purpose: the test waits for it now.

| Test | Whose fault | What was done |
|---|---|---|
| `album:138` | **The app.** The gesture knew the page of the last picture. Three fingers before the next picture all pulled at page 1 | `turning.ts` counts what has happened in its order, `use-turning.ts` keeps the aim on the thread of the fingers. Unit tests in `album.test.ts`, and a browser test in which the app cannot draw between three fingers |
| `cosmetics` | The test: 40 s for a picture without a graphics card | `game.everythingOnStage()` in `e2e/support/game.ts` knows how slow a machine is |
| `garden:440` | The test: whoever does nothing for 20 s gets the whole meadow back, and the machine drew the picture of the friend for longer. The button "back" was gone then | The test waits for the meadow to come back by itself, which nothing had tested before |
| `photo:526` | The test: the name in its log is that of another test. The picture was there, but a minute was over | `PATIENCE` |
| `shell:51` | **The app**, repaired already in `FirstMoments.tsx`: the shield counted from the moment when it was made, and was gone before a slow phone had drawn the sheet | See the test "a slow phone counts from the first picture". The test itself measured the lantern in the HUD while the bar was still sliding in: `atRest()` waits for it |
| `store:536` | The test: in that commit nobody opened the letter of the father. The same evening `store.spec.ts` got its `confirm()` | Nothing left to do for it. What the search found is better now all the same: `refresh()` keeps the answer to the newest question, and the closed door looks again when the app comes back and every ten seconds, with a unit test and a browser test |
| `garden:159, 225` | **The app.** The celebration ended when the garden fell asleep, a moment after it was left. Whoever came back before that found it again, and on a slow machine everybody does | `use-arrival.ts` ends it when somebody comes back to the front. The test turns round on the doorstep now |
| `garden:196` | **My own first repair of the line above**, on every phone from 06:01 to about 07:00 UTC: it took the tray of a pot for a way out of the garden, so whoever opened a pot from its tray saw no celebration. The whole file on GitHub found it | `useLeft()` in `src/nav/hooks.ts` knows only full screens. `garden:225` now also lays the settings over the celebration |
| `garden:225`, once more | The test: two questions to the page before the finger that must not count, and on a busy machine the 0.7 s were over | All fingers come in one breath |

**Seen from outside** (2026-12-29-a, T-099, 07:53 UTC), one word in `features/garden/GardenScreen.tsx`, which you hold: on a real phone the row `who` never wraps, so the name of a friend is cut to what level and hearts leave of the line, also with usual letters: on a small phone *Dozibel* needs 68 points and gets 49, on one of 390 every name from about 13 letters on is too long (calculated with Yoga and our own fonts). A row never wraps there when exactly one thing in it may both grow and shrink
([ADD_A_SCREEN, 15](../docs/guides/ADD_A_SCREEN.md#15-the-flow-in-the-browser)). `style={styles.level}` on the words with the level and `level: { flexShrink: 1 }` repairs it, and the browser shows what it shows today. Then delete its line in `WAITS` of `apps/mobile/test/ui/rows-that-wrap.test.ts`.
| `album`, seven tests at 07:50 | Four times **the app**: since 06:22 the line between the arrows of the smallest phone is one line, and "Here is room for all your friends" and "368 Brumigos live in your album" were cut there. Three times the test: it made the name of a friend from its id, and Snoozle is called Dozibel now | Shorter words in both languages. The test reads names from the content |

**The complete run of 09:09 UTC (52718295866, commit `3fdb727`), read by the lead as its parts end.** Green: parts 4, 7 and 9. Red:
- `album.spec.ts:168` (part 1): *Page 4 of 5* never came. That is the fault that the second pair of eyes has repaired here since (`album-turning.test.ts`)
- `account.spec.ts:63` (part 1): *What we store* never came: a touch on "back" was lost on a slow phone. Repaired with T-068 since (every touch is one page now)
- `everybody.spec.ts:276` (part 3): when a phone is unfolded, the list of the Cheer-Off jumps from 288 to 0. In the hands of T-104
- `rest.spec.ts:47` (part 8): nothing hung, 270 seconds were just not enough. It takes pictures of the 3D globe in three sizes, and two other tests of that file end 6 and 12 seconds before their limit. **Every test has 120 seconds now instead of 90, so 360 on GitHub** (`e2e/playwright.config.ts`)
- `less-motion.spec.ts:13` (part 5): *first-moments* never became 0. They end by the clock of the pictures (`FirstMoments.tsx`), and the test had already stopped it with `holdTime`. **Repaired by the lead at 09:57 UTC:** it waits for them before it stops the clock. The same trap waits for everybody who calls `holdTime` right after a page has come
- `gifts.spec.ts:43` (part 5): 450 seconds were not enough, it stood at the picture in line 86. In the hands of T-062
- `sizes.spec.ts:64`, part 1 of 4 (part 10): the friends in the garden were others, and the lantern in the attic swings. In the hands of T-274, which has the same dice for both phones since 09:30

- `coop.spec.ts:337` (part 2): `stopTime` had also stopped the call to the server every 25 seconds. After 75 the server closed the line, and the new line said that there is no Cheer-Off. **Repaired** in `e2e/support/meet.ts`: what takes longer than 21 seconds is no beat
- `coop.spec.ts:589` (part 2): the child of four drummed on when the last page had been there for seconds, touched *Done* and was gone. **Repaired:** the hand looks before every touch. The whole file is green on GitHub since 11:20 UTC, twelve of twelve, with the ring that counts what was seen
- `creature-people.spec.ts:58` (part 2): from outside, three taps took more than the second in which the button rests, so the second level was right. **Repaired:** this finger lives inside the page.
  And then it found a real one (10:29 UTC): the rest of a second was counted from the touch. While a slow phone is busy with the new page, the touches of a drumming finger wait, come after that second, and buy a second level. Now the rest counts from the picture in which the new level was seen (`features/creature/rest.ts`, with a test)
- `creature-people.spec.ts:95`, *drumming through a Glow-Up* (red at 10:47 UTC, only on GitHub): the same fault once more, two pages later. The time to look at the new form and to read its words began with the change of the page and not with the picture in which they could be seen, so 60 ms after the words there was already the button that ends it.
  **Repaired** in `GlowUpScreen.tsx` (`onceSeen` in `rest.ts`), and the test looks once in every picture now. Green on GitHub at 10:57 UTC
- `welcome.spec.ts:369` (part 12): in the hands of T-030, which knows why

- `match.spec.ts:186` (part 6): the same trap as `less-motion`: the shield of the first moments ends by the clock that this test has stopped. **Repaired** (10:43 UTC): it lets time pass until the shield is gone
- `match.spec.ts:453` (part 6): **the app.** The ring of the Cheer-Off went on by the clock, so a phone that was stuck for half a second took it from "nearly closed" to "gone", and the child got a miss for a ring that nobody had seen close. **Repaired** in `features/match/ClosingRing.tsx`: like the clock of the games, one picture takes it on by a tenth of a second at most.
  The new test keeps the phone stuck for two seconds. The whole file on GitHub with it (10:44 to 11:01 UTC): 15 of 16 green, both tests of the ring among them
- `match.spec.ts:321`, *with the 3D picture* (the sixteenth): three new friends are three notes one after the other, and with the 3D picture on a machine without a graphics card they need more than 40 seconds to go by. **Repaired:** `notesAreGone` stands once in `e2e/support/journey.ts` and has the patience of all other waits. Green there at 11:14 UTC, and the eight tests of the journey with it
- `pairing.spec.ts:618` (part 6): the test. A page that is covered before its first moments are over keeps its shield as long as it sleeps, and the test counted that one, too. **Repaired** since in `settled()` of `e2e/support/game.ts`: only shields that can be seen count

**Twelve parts are not enough any more.** Parts 2, 3, 8 and 11 were stopped after 54 minutes, and 39 tests were never played. Nine parts have 6.2 hours of tests in them. The longest files: `stage` 41 minutes, `everybody` 35, `room` 27, `bag` 19, `games` 18, `gifts` 18, `rest` 17, `garden` 17. The request for sixteen parts lies with T-089, which has `ci.yml`.

**Seen from outside** (2026-12-29-a, lane "friends", 11:15 UTC): **most of the slowness was one switch of ours, and it is gone since 10:56 UTC** (commit `62cae31`). `e2e/playwright.config.ts` started the browser with `--use-angle=swiftshader`. Chromium then draws *every page* with the slow stand-in for a graphics card, letters and all, and not
only the 3D picture. Nobody could see it here: the browser of our containers takes that switch out by itself (its start script says so). On a page where something moves, one picture took a quarter of a minute there; that is why `gifts.spec.ts:43` stood at 7.6 minutes in two complete runs and `gifts.spec.ts:99` at 4.3, with 57 and 19 seconds here.
Measured here, with the switch left in and without it:

| | With it | Without it |
|---|---|---|
| Six pictures of a parcel with a moving hand on it | not ready after 100 seconds | 7 seconds |
| A new account on one phone (`signUp`) | 11 seconds | 2 seconds |
| A garden with the 3D picture (`garden.spec.ts:516`), patience of GitHub | 3.2 minutes | 2.4 minutes |

WebGL works as before, with the same SwiftShader (`SystemInfo.getInfo`: compositing and raster in software, the canvas by SwiftShader). So read the times of the first complete run after that commit before anything is divided further or gets more time: sixteen parts and some of the longer limits may not be needed any more.
The browser of GitHub can be had here, for whoever looks for a fault that is only seen there: `CI=1 CHROMIUM_HEADLESS_SHELL=playwright CHROMIUM_KEEP_GL_SWITCHES=1 CHROMIUM_WEBGL_RENDERER=swiftshader CHROMIUM_WEBGL_RENDERER_FIRST=swiftshader npm run e2e -- <file>`.
