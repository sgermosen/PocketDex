---
id: T-265
title: Let a finger play the first day in the real Android app, exactly as it is installed
phase: 2
tier: opus
size: M
area: tools
status: taken
since: 2026-12-30 05:16
by: 2026-12-30-a
needs: [T-261]
files: [tools/finger/Finger.java (new), tools/finger/hand.ts (new), tools/finger/legs.ts (new), tools/finger/body.ts (new), tools/finger/games.ts (new), tools/finger/play.ts (new), tools/finger/command.ts (new), e2e/support/finger.ts (new), e2e/first-day.spec.ts (new), tools/test/finger.test.ts (new), tools/parade.mjs, tools/look.mjs, .github/workflows/look.yml, AGENTS.md]
verify: npx vitest run --project tools finger look
parts: []
---

## Goal
The browser tests touch every button, but in a browser. The parade (T-261) shows the scenes of the real app, but nobody touches anything: the app is told what to do. What no machine has tried yet is the thing that a family will do on its first day: install the app,
touch the lantern, draw a ribbon with a finger, put two thumbs on the glass, walk with real steps, close the app and find everybody still there.

After this task `npm run look -- finger` does exactly that with the app **without test controls**, as it is installed: real storage, real sound, real sensors, real questions of the system. It says where it got stuck, takes a picture of every step and lists everything
that can be touched and has no name for a screen reader.

## How it works
- The last app of "Native apps" gets the JavaScript of this commit, like in the parade, but without `EXPO_PUBLIC_HARNESS`. So it is what a store would get, only signed by nobody
- **Eyes and fingers:** `Finger.java` runs beside the app as the user of `adb shell`, like Google's `uiautomator`. That one waits until nothing on the screen moves, and in this game something always moves. Ours reads what a screen reader reads, whenever it is asked, and
  puts as many fingers on the glass as it is told, each on its own line
- **Legs:** the emulator has no step counter, like many tablets. The app counts with the accelerometer then (`services/shared/step-meter.ts`), and the console of the emulator can shake that: `sensor set acceleration x:y:z`
- Everything is found by its `testID`, which React Native hands to Android as the name of the view. The words are never compared: the same play works in Spanish

## Steps
1. `Finger.java`: `look` answers with every node of every window, `draw <ms> <points> / <points>` moves one finger for each line. A tap is a line with one point.
2. `hand.ts` starts it and offers `see`, `tap`, `draw`, `hold`; `legs.ts` walks. What can be said without a phone is a pure function with a test: where the middle of a button is, who has no name, how the acceleration of a step looks.
3. `play.ts`: the attic, the first friend, the two thumbs, the walk, a meeting, the campfire, the tabs, the end of the app and its new start, Spanish.
4. The job: the one of the parade, with another word. A line in `AGENTS.md`.
5. Every fault that it finds becomes a repair or a task.

## Easy to get wrong
- The emulator draws 3D on the processor and translates every ARM instruction. Nothing here may depend on speed: wait for what has to appear, never for a time
- At night the globe sleeps. The phone gets a time zone in which it is morning
- No line in the log may name a position, and none does: the walk goes without a map

## Done when
- [ ] One command plays the first day in the real app, from the attic to the new start, and is green
- [ ] Everything that can be touched on the way has a name for a screen reader
- [ ] Of the steps that were walked the app has counted nearly all

## Where it stands
**Seen from outside** (2026-12-29-a, 11:05 UTC, on the way to T-085), because the file is in your hands: `tools/test/parade.test.ts` has pretend programs for `adb`, `ps` and the emulator, but not for `sudo`, so `obituary()` (`tools/parade.mjs:173`) reads the kernel log of the machine that runs the tests. Where that has an old line with "out of memory", as here, three tests are red and with them `npm run check`. One more line in `beforeEach` is enough, tried in a copy (7 of 7): `tool(join(phone, 'bin', 'sudo'), '#!/bin/sh\n');`

**Seen from outside** (2026-12-29-a, 10:20 UTC), because `tools/look.mjs` is in your hands: GitHub had no free Mac for `npm run look -- iphone` this morning (asked at 09:21, given up at 10:07: *"The job was not acquired by Runner of type hosted even after multiple attempts"*). Such a job is `completed` and `cancelled`, has no step and no log, so
`answer()` ends with a bare *HTTP 404*. One line before `readLog` says what to do: `if (!steps?.length) throw new Error(\`GitHub had no free machine for ${name} and has given up. Ask for it again.\`);` with `steps` taken from `await job(name)`.

**Written and tried on this computer:** everything in `tools/finger/`: eyes and fingers (`Finger.java`, `hand.ts`), steps for the sensor of the emulator (`legs.ts`), somebody who plays (`player.ts`), the ribbon and the charms (`meeting.ts`), the phone (`phone.ts`) and the day (`play.ts`): attic, first
friend, two thumbs, a walk, somebody in the Mist, campfire, opened again, garden, five tabs, Spanish. Unit tests: `npx vitest run --project tools finger`. `npm run look -- finger` starts it.

**On GitHub it has not played yet.** Each try costs about 25 minutes, because the machines are busy:
1. `The finger is gone (137)`, without a reason. 137 = killed. Android does that to a program itself when one of its threads has an accident, and tells it only to its own log
2. `adb: device offline`: a phone hangs up when somebody asks for more rights. `phone.ts` waits until it answers again
3. (05:48 UTC, `finger-my9proay`) 137 once more, before its first word. The question for the reason read the last 60 lines of a log in which hundreds are written in a second

**Since then:** the finger is an ordinary guest of the cable and not root (only the clock needs that, for a moment, `turnTheClock`), an accident in a helper thread is printed and ends nothing, the first word is tried three times, and `lastWords()` reads the whole log for the tags that matter.

**Found before the finger could find it (06:20 UTC):** a phone without a step counter gets its steps from the accelerometer (`services/phone/steps.ts`), and we asked *our* clock when a push had happened. While a busy phone draws, a second of walking arrives in one bunch: every step but one was thrown away as shaking. Now the
clock of the sensor counts (`test/steps.test.ts`). The emulator has such a sensor, too.

4. (06:22 UTC, `finger-my9qf3rf`) Now it said why, with everything that the third try had changed: Android's eyes (`AccessibilityInteractionClient`) look for the letter box of the *main* thread, and a program of the shell has none by itself. The tools of Android make one first. `Finger.main` does the same now, and obeys in a thread of its own

**Written while the fifth try stood in the queue (06:41 UTC), so it is only in the sixth one:** a touch that waits for five seconds means "not responding", and Android would take the app away for it: `am set-debug-app` lets it take its time. The day ends by itself after 34 minutes, before the machine is taken away. Two thumbs that were
not seen stay longer the next time. A walk that counts nothing after 120 steps stops there.
**It cannot walk yet:** the emulator gives the accelerometer only every 200 ms to an app without `HIGH_SAMPLING_RATE_SENSORS`, and then `AccelerationSteps` counts nothing (found by the review of the app, true for every phone without a step counter from Android 12 on). The two lines are asked for in T-099; they need a new native build.
**Seen from outside (review of the app, 07:02 UTC): it can walk now, without a new native build.** `AccelerationSteps` counts in time and not in events any more: the legs of `legs.ts`, read every 200 ms, give 593 to 600 of 600 steps (before: 0). Real people are counted less exactly there (72 to 99 %), so the two lines of T-099 stay worth it.
**The copies of the 3D engine:** it copies every model before it reads it (about 40 for one globe) and forgets the copy; `services/phone/leftovers.ts` throws them away. At the end of the play `phone.copies()` counts what is older than twelve minutes, and more than none is red.

5. (06:41 UTC) It hung after the lantern, and its machine was taken away after 50 minutes with everything it knew
6. **(07:26 to 08:03 UTC, `finger-my9sl3hu`, the app of 07:24 UTC) It has played.** The whole attic, then the first friend up to the Mist, in the app as a family has it: lantern, who plays, keeper, story, three friends, three feelings, three charms. No crash, no question of the system, every screen complete. Then the 34 minutes of its
   day were over: 17 of them went into the story. The reason is a guess, nothing had measured it: every look asked the phone for one thing after the other, and a phone answers only between two pictures. The seventh try measures.
   Seen in its pictures: the old fault of the camera (T-261, repaired at 07:54): the page of the keeper shows only the podium, the story only the legs of the lamp. `wake` answered to the third touch only, `friend-snoozle` to the second

**Since then (08:15 UTC):** `Finger.java` asks for fifty things with one question (Android 13 and later) and forgets what it saw before, so that nothing is old. Each chapter says how many looks it took, how long one takes and who keeps the processor busy. The day may last 75 minutes, the machine stays for 95 (`look.yml`).

7. **(08:17 to 08:40 UTC, `finger-my9v1dnx`, the first one with the repaired camera)** The whole attic in 647 seconds (118 looks of 5.1 seconds), then the first friend up to its game, 622 seconds with 23 looks of 26.6 seconds. No crash, no question of the system, every picture right. It got stuck in *Lullaby*: *"Rock the moon, very slowly."*, and
   the finger only knew how to draw circles. The 3D engine had left 12 copies of models, none of them for too long. `busy()` named three idle programs, because `top` sorts by a column that it was not told

**Since then (08:52 UTC):** `games.ts` plays by what a screen reader hears. It knows the toy of six games by its label and what to do with it, tries again with twice the patience (a phone counts at most a tenth of a second for each picture), watches the two games that want eyes (lanterns, a dance) until *That is enough* is there, and gives up after
that. `finger.test.ts` rocks the moon to sleep on phones with a picture every 16 ms, 100 ms, half a second and second. It looks less often (what was seen once is used for the picture and the next touch), a meeting may last 20 minutes, the screen has a third of the points in each direction, and the emulator gets all four processors
of its machine (`cores: 4` in `look.yml`, two are usual). `busy()` asks `top` for threads and sorts them.

**In the log of the seventh try: commands for nodes that are gone.** 31 lines `Unable to find viewState for tag … for commandId setScale|setRotationEuler|setPosition`, at three moments. Each time a scene had just been closed: the flame of Wick and its glow (scale and turn of one node, scale of another) and once a node that only moves. React Native tries
such a command a second time and then drops it. Nobody sees it, the nodes are leaving. The other way round it would matter: `stage/place.ts` remembers what it has sent and never says it twice, so a command that is dropped for a node that is still *coming* would leave it in a wrong place for ever. That can only happen when the command is
sent in the same moment in which React makes the node. All callers of `place`, `turn` and `size` run in the frame loop, one picture later at the earliest; whoever calls them from a layout effect breaks that

**Since 09:00 UTC the same day is played in the browser too** (`e2e/first-day.spec.ts`): what a player needs from the world stands in `body.ts` (eyes, fingers, legs, a phone), `hand.ts`, `legs.ts` and `phone.ts` offer it for Android, `e2e/support/finger.ts` for the browser. There a try costs minutes, so whatever is wrong in the play itself (a button with
another name, a game without an end, a page that waits for somebody) is found there first, and whoever moves a button hears of it before the next emulator does.
- First try there (09:02 UTC, three minutes): stuck at the ribbon, because my eyes did not see a pane whose wrapper has no box of its own. Repaired in `e2e/support/finger.ts`
- Second try (09:08, four minutes): from the attic over the first friend, the door, two thumbs and a walk of 84 steps (46 m, and the app said 45) into the first meeting outside, stuck in the game with the bubbles. A screen reader finds one button for all of them in the middle, and that is what the finger touched, two of twelve were there by
  chance. It touches the bubbles themselves now, and a game is given up after a time and not after a number of touches. The same holds for the emulator, so the eighth try will be stuck there, too, if it meets the giggles
- Whoever got stuck on the walk goes home by *Later* and the campfire when the app is opened again, so the rest of the day is played all the same
- **Third day there (09:33 to 09:38 UTC, `web-first-day-my9x7ogw`, still with the finger of 09:16): the whole day, from the attic to Spanish after a new start, in four and a half minutes.** 104 steps were 57 m, and the app said 56. Every chapter is green, and one thing has no name for a screen reader: *something at 0,8*. That says nothing to
  anybody, so the report names the closest `testID` around such a thing now, its size and the pictures (`whereabouts` in `reading.ts`). In the Android app nothing was without a name in eight tries, so it is probably one that only a browser stops at (`accessible={false}` keeps a screen reader away from it, not the Tab key)
- **Fourth day there (10:00 to 10:05 UTC, `web-first-day-my9yqqxq`, on GitHub): every chapter green again, 4.7 minutes,** 48 steps were 26 m, and the app said 26. The nameless thing was the page of the story: the whole picture turns the page there, and only `accessible={false}` said that it is no button. It carries `focusable={false}` and
  `aria-hidden` now, like the veil of a sheet, so neither a screen reader nor a keyboard stops at it on any system

8. **(08:56 to 09:31 UTC, `finger-my9wd9iz`) The first friend is made in the real Android app.** Attic (572 seconds), then the friend from the Mist to the first page: feeling, charm, *Lullaby*, ribbon, true colours, page, door (512 seconds, 39 looks of 11.2 seconds). Two thumbs woke the lantern, and the globe came. The app was closed and opened again
   and remembered everything: garden, thread, buttons, the friend with its level. No crash, no question of the system, every picture right, no copy of a model left for too long (102 there, 0 too old). **All three red chapters were faults of the finger:**
   - *two thumbs*: from the last heartbeat to the globe a busy phone needs more than 20 seconds. The finger wanted to hold the thumbs once more, and they were gone. It waits for a third of its patience now, and never holds what is not there
   - *everybody in the garden* wanted two friends, although the walk with the second one was never played. It counts the friends that were made
   - *the five tabs* and *in Spanish* touched the tabs behind the sheet of the garden, which was still open. Every chapter closes what the one before has left open
   Seen in its pictures: the podium at the door is still empty when the page is there already, and the garden after a cold start as well, because the models of the friend take their time on this machine. The four processors made the attic no faster (5.1 seconds for a look, as with two)

9. **(09:42 to 10:18 UTC, `finger-my9xtujr`)** The attic (897 seconds, 121 looks of 7.0), then feeling, charm, *Lullaby*, ribbon, and Dozibel stands there in its true colours with its page. Then the finger believed that the ribbon is still to be drawn: its look was half a minute old, and it waited for a pane that had gone. **Repaired:** what goes by itself
   may be gone (`stillThere`, with a test that pretends such a phone). No crash, every picture right, no copy of a model left for too long.
   **A look took 32.4 seconds during the meeting** (11.2 in the eighth try), and the processors of the phone were idle: all threads together below 10 %. The phone waits for its picture, which a machine without a graphics card paints. The first idea of below was right, and the reason is a fault of **the game**: `createMeter` threw away every frame longer than half a
   second, and it measured only on the globe and in the garden, so the slowest phones of all kept shadows and glow for ever, and nobody was measured in the first minutes. **Repaired (10:22 UTC):** eight pictures in a row that take a fifth of a second each, in whatever set, and the answer is *low* at once (`stage/quality.ts`, two tests). In a browser without a
   graphics card *low* paints the globe two and a half times as fast (T-180)

10. **(10:25 to 10:32 UTC)** The emulator switched itself off after six minutes, in the attic. Since then `tools/parade.mjs` and `tools/finger/command.ts` switch it on again, three times at most, and the day begins anew

11. **(10:41 to 11:34 UTC, `finger-mya05igu`) Seven of eight chapters are green in the real Android app:** the attic, the first friend from the Mist to its page, two thumbs, opened again, everybody in the garden, the five tabs, and Spanish after a new start. No crash, no copy of a model left for too long, no thing without a name. The repair of `stage/quality.ts` helped:
   a look during the meeting took 23 seconds instead of 32. **Red is the walk: 20 steps are 11 m, and the app says 0 m.** That is a fault of the game and not of the finger. A phone without a step counter gives us every push of the ground through `expo-sensors`, and its part for Android leaves out what is handed over less than 40 ms after the push before it, *by our clock and
   in the moment in which it hands it over* (`SensorSubscription.kt`). A phone that is busy drawing hands over a whole second at once, so only the first push of it arrived, and out of one push in a second nobody can hear steps. **Repaired (11:39 UTC)** in `services/phone/steps.ts`: on Android nothing is left out any more. `apps/mobile/test/steps.test.ts` pretends that library and that phone
   now: 0 of 40 steps without the repair, all of them with it. When steps are missing the finger writes down what the sensor felt and who listens to it (`pushes` in `phone.ts`)

12. **(11:42 to 13:05 UTC, `finger-mya2byiq`) The walk is green, too: 171 steps are 94 m, and the app says 89 m** (still with `expo-sensors`, repaired at 11:39). The attic, the first friend and two thumbs were green once more. Then the 75 minutes of the day were over in the middle of the second friend, who stood there half out of the Mist:
   the emulator had ended after ten minutes and began anew, and this machine was slow (a look took 35 seconds during the meeting, 23 the time before). Every picture of `life-2/` was looked at and is right. **The day may last 125 minutes since 13:06 UTC** (`DAY_MS` in `player.ts`, `look.yml`, `MINUTES` in `tools/look.mjs`)

13. **(12:46 to 14:09 UTC, `finger-mya4hqmm`) For the first time somebody is met on the walk and becomes a friend.** With our own step module (T-295) 167 steps are 92 m, and the app says 91 m. The attic, the first friend, two thumbs, the walk, then *Fortling* from the Mist to its page. Then the emulator ended, and the second start ran out of its 75 minutes. No crash of ours

**The emulator that ends (14:31 UTC, the lead).** It ends by itself now and then, at any picture, and so far a second start always worked and a third one never (three of three looks). The most probable reason, played with a pretend phone and not proven on GitHub: our own program was asleep while it waited (`Atomics.wait`), so the ended emulator, by then its child, was still in the list of processes, and the
new one took the phone for taken. `revive` in `tools/parade.mjs` waits awake now, tries three times, and keeps what the emulator says in `emulator.txt` beside the pictures. `tools/test/parade.test.ts` has a phone that ends before it is awake. The tries fourteen and fifteen began before this repair.
**14:53 UTC: the repair works.** In the look `phone-mya8gkzu` the emulator ended three times and came back twice, which is all that `LIVES` allows. Each end came in the moment in which a new screen made its Skia surfaces: 7 minutes after the start, then 24 and 38 seconds after it. Neither the emulator nor the kernel says why. Since now `tools/last-words.mjs` reads the file that the emulator leaves behind (signal, thread, libraries) and writes it behind *"The phone itself has ended"*, in the parade and in the finger's day. The look `phone-mya985u6` (15:01 UTC) is the first one that can say it. If it is the drawing, try another `-gpu` in `look.yml`.

**Next step:** read the fourteenth try (sent 13:22 UTC, native build of 12:57 with the repaired module) and the fifteenth (14:10 UTC, build of 13:26 without media sessions), both with 125 minutes. The campfire and *opened again* after it are what no try has shown yet.

**Seen from outside (T-275, 13:05 UTC):** the finger now also counts the media sessions of the game, which take the buttons of the headphones away from a podcast. Until a native build with `plugins/repair-sound.gradle` is there, this one line is red ("the phone knew N media sessions of ours") although every chapter may be green. That is the fault of the old app and not of your play.

**(15:45 UTC, the lead) Tries fourteen and fifteen: every chapter except one has been green in the real app now.** Both on machines that need ten to thirty seconds for one look at the screen.
- *Fourteen* (app of 11:35 UTC): attic, first friend, two thumbs, the walk (101 steps are 56 m, and the app says 56 m), **somebody in the Mist** for the first time (*Tinpostor*, a new page in the album), opened again, everybody in the garden. When the album opened the pretend phone itself ended. Its second life came to the Mist again when the 125 minutes were over
- *Fifteen* (app of 13:26 UTC): attic, first friend, two thumbs, opened again, the garden, the five tabs, Spanish and still Spanish after a new start; no media session of ours, no crash. Its walk was called red by mistake: 159 steps are 87 m, the finger read 61 m, and a few seconds later 88 m stood there
- **The campfire is what is left**, and in try fourteen it was the finger that could not find the way: the meeting had taken 23 minutes, the light of the walk was used up, and *To the campfire* was the big button of the sunset. The finger touched the small fire in the ribbon instead, which asks first. The question comes slowly there, the finger touched again,
  and a touch beside a question means "no". Now it takes the big button when it is there (`campfire` in `play.ts`), touches only once what opens a question (`tapOnce` in `player.ts`), and gives the count of the walk the time that a busy phone needs to draw it (`countedOf`). Try seventeen plays with that since 15:43 UTC
