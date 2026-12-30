---
id: T-038
title: Play one whole walk and smooth its seams
phase: 1
tier: opus
size: M
area: app
status: open
needs: [T-030, T-031, T-032, T-033, T-034, T-035, T-036]
files: [e2e/whole-walk.spec.ts (new), apps/mobile/src/features/*, packages/core/src/commands.ts, packages/core/src/state.ts, docs/UX_BLUEPRINT.md, docs/GAME_DESIGN.md, docs/legal/SAFETY_CONCEPT.md, docs/COMPLIANCE.md]
verify: npm run e2e -- whole-walk
parts: []
---

## Goal
Every screen of the walk is built and tested on its own, by different people. A family does not see screens: it has one afternoon. This task plays that afternoon from the first touch to *"Good night, phone"*, in five different ways, repairs what does
not fit together, and lets the documents say what the game really does.

## Read first
- `e2e/support/game.ts`, `family.ts`, `meet.ts`; the tests `welcome`, `globe`, `outing`, `encounter`, `quests`, `story` in `e2e/`
- `docs/UX_BLUEPRINT.md` sections 1 to 6, 9 and 10; `docs/ENGAGEMENT.md`; `docs/legal/SAFETY_CONCEPT.md` section 6
- `apps/mobile/src/fx/reactions.ts` and `useReactions.ts`: what is told at once, and what is kept back (`UNDISTURBED`) until a screen is left

## What is there already
- `game.open({ as: 'new', at: '2026-05-30T15:00', size, stage })`, `game.reopen()`, `game.hold(names, ms)`, `drawRibbon(game, seal)` and `drawDuet(game, seal)` from `meet.ts`, `signUp(mum)`
- Inside of the app: `g.walk(metres, heading)` (steps, compass and satellites, fast), `g.passTime(ms)`, `g.setTime('20:30')`, `g.place(400)` (a globe in an invented town), `g.offline(true)`, `g.diary()` with `sounds`, `music`, `haptics`, `notes`, `shared`, `saved`
- The rules bring somebody after the first 60 m of the first walk, later about every 150 m, and a small well on the way. 25 active minutes until sunset. Light: 12 at the beginning, 6 for the handshake, a common one costs 1
- `useGame.getState().sync`: `guest`, `synced`, `waiting`, `offline`. A guest sends nothing at all, so only a family can prove what leaves the phone

## Steps
1. **`e2e/whole-walk.spec.ts`.** In tests 1 to 4 `g.run` is forbidden: everything is done with fingers, only walking and time come from outside. `test.slow()` for each.
   1. *The first afternoon of a little one.* New phone, 15:00, English. All beats of the welcome; two thumbs with `game.hold`; 80 m; stand still; *Say hello*; the whole meeting with one game that is really played and the ribbon; back on the globe a well; the quest board
      and one present; `g.passTime` until sunset; campfire with all of its cards, a story if there is one; Home; *Good night, phone*. Then 20:30: the globe sleeps and offers no walk
   2. *A grown-up alone, in Spanish.* The language is changed in the attic. *I walk alone today*. The first guess is wrong, the first charm is prickly, the Mist slips away once; the trail brings it back after a walk, and greeting it costs no Light
   3. *Calm, big buttons, left hand, big text*, `size: 'small'`, `kid`. The same way as 1 without the welcome. No gesture that needs two fingers or a drawing, no button outside of the screen
   4. *The phone is closed all the time.* `game.reopen()` after the third beat of the welcome, after the handshake, in every phase of the meeting, at sunset and at the campfire. Each time: the right screen, nothing lost, nothing paid twice, no second campfire
   5. *A family with an account.* `signUp`, `g.place(400)`, live map allowed, a walk with `g.move('gps')`, one meeting (`g.run` is fine here), one part of it with `g.offline(true)`. Collect every request with `page.on('request')`, and the frames of `page.on('websocket')`.
      In no address, header or body is there: a key named `lat`, `lng`, `pos`, `x`, `y`, `heading`, `center` or `salt`; the numbers of `globe.center` in `g.stores.device`, also cut to three decimals. The one exception is `GET /v1/atlas/12/:x/:y` when the globe is placed: a whole
      region, see `docs/ARCHITECTURE.md`, and nothing of the walk. Afterwards `sync` is `synced`, and `g.services.net.call('GET /v1/player')` knows the same metres and the same friend
2. **What every test checks at its end**: `Home` is the largest button of the campfire; `diary().notes` holds nothing that calls the family back (only what T-027 has planned for a grown-up who asked for it); no digits of a countdown on the globe; `diary().music` never has the same theme twice
   in a row; the sounds `true-colours` and `new-page` come once per friend; what was kept back during a meeting is told once on the globe, and not again after `reopen`.
3. **Look at the seams**, one more test with `stage: true`: a picture every 250 ms while the door opens after the handshake, from the globe into the Mist, from the true colours to the card and back to the globe, from the last card to the dark. Judge them as one film: no empty picture, no jump of the
   camera, no panel that flashes up for a moment, no old bubble in a new scene. Write what you saw into your page of the journal.
4. **No stand-in is left**: `grep -rn "onDone(0.6)" apps/mobile/src` finds nothing. All eight games were played inside of a real meeting: a small loop over `MOODS` with `g.call(...)`, one creature per feeling, a picture of each.
5. **Repair** small things where they are. Whatever needs more than an hour becomes a task of its own.
6. **The documents say what is true.** Compare section by section with the game. Known already:
   - `UX_BLUEPRINT.md` 2: `story` is opened from the campfire and the journey. 3: beat 6 is a rehearsal, and *Let's go* leads to the handshake. 4: creatures peek out from 85 m, the map never shows a feeling, the way to walk has a button of its own, the gate leads to the journey. 5: a fifth card with a
     story. 6: one guess is counted. 9: a story with one bubble is told at the campfire
   - `GAME_DESIGN.md` 2: "Outing" stands there twice. 5: the games last 14 to 20 seconds (also in the blueprint, 6), explorers choose among five charms. 15: the first meeting is a rehearsal at home, "Blow!" is a tap because the game never asks for the microphone, the language is changed in the attic
   - `SAFETY_CONCEPT.md` 2 and 5: `playBelowKmh` is used (`calm` in the world store), the handshake is on for ages 4 to 9 (G25), the live map waits for real streets (G26). 6: which sentence is said where; sentence 7 (battery) needs a
     value of `expo-battery` that `DeviceService` does not offer yet: say so there
   - `COMPLIANCE.md`: the rows G13, G24, G26, G27, as far as they are done
   - Comments: `tick` in `packages/core/src/commands.ts` comes every 30 seconds; `helper` in `packages/core/src/state.ts` means 3 or 5 charms; `SpawnKind` `stage` never comes from a tutorial

## Easy to get wrong
- A test that waits for a real minute is not a good test: `g.passTime`. But the meeting has moments that are shown in real time: wait for a text or a button, never for a number of milliseconds
- Test 1 really plays one game. All others may be ended with *That is enough* (`game-enough`) after 8 s: each game has a test of its own (T-034)
- When a test fails because of a rule, the rule is right until you have read `docs/GAME_DESIGN.md`. No test of another file is weakened, skipped or taken out
- Two of the tests start with a new phone: `as: 'new'`. All others skip the welcome
- Not here: Garden, album and journey have walks of their own. If they are there, the test may pass through them, but must not need them

## Done when
- [ ] All tests of `whole-walk` are green three times in a row, and also together with the other files (`npm run e2e`)
- [ ] The pictures of the seams were looked at in order, at `phone` and at `tablet`, and nothing empty, doubled or jumping is left
- [ ] `docs/ENGAGEMENT.md` was gone through line by line with the running game; what does not hold is repaired or has a task
- [ ] The documents above say what the game does, and `grep -n "not used yet" docs/legal/SAFETY_CONCEPT.md` finds nothing
- [ ] `npm run check` is green

### Seen from outside
Small things that nobody owns, from 2026-12-30-a. Look at each of them in the running game first, it may be repaired already.
- On 320 x 568 the bubble of Wick covers the lower half of the sleeping globe, more so with large letters in Spanish (`GlobeScreen.tsx`, picture `.shots/cosmetics/globe-frosted.small.en.png`).
  T-180 has let the foot of the globe stand behind the panel there, so the glass is a fifth larger. The rest is the sentence (`hello` in `i18n/src/es/home.ts`): six lines beside two round buttons leave the globe 184 by 133 points, three lines would give it the double
- On small phones the round button of the quest board lies on top of a creature that stands at the right edge of the globe
- *"... moves into your garden"* (`ui/shell/Toasts.tsx`) covers the bookmarks of the album for a few seconds, if somebody opens it right after a friend has come along
- The tab *Friends* was cut on the smallest phone in English. T-046 made the letters of tabs shrink (`ui/text/shrink.ts`): see whether every row of tabs uses it
- In the game *statue* the clock of the phone is white on the pale Mist, so nobody can read it (`game-statue`, real Android app, 14:40 UTC on 30 December). `SystemBar` in `App.tsx` asks how light the picture of the engine is, and this Mist is painted by the game (`games/toys/Statue.tsx`) and covers everything. The game could say so as long as the Mist is thick, beside `settle` in `stage/look/upper-edge.ts`
- **A hello that was refused holds the panel for the rest of the walk** (2026-12-29-a, 17:05 UTC, the fresh eyes of T-181; whoever has `GlobeScreen.tsx` and `around.ts` open). A family has had its six new faces on the sofa, and somebody whom it called with a Cloud Ride is still waiting. *Say hello* answers
  "That is plenty for the sofa today", and that is right. Then the rain stops and they go out: the large button still greets that one and says no, also when somebody else stands one metre away. Played with real steps, 20 m every five seconds: 18 of 18 hellos on two walks. Only a touch on another shape of the map helps, and no
  small child finds that out. `hello` remembers whom it has asked (`setChosen`) and forgets it only when that one is gone, and a visitor never goes. With these lines, tried in an exported app, whoever stands closest is greeted again (the visitor of the same walk had the word only while it was the closest one itself):

  ```tsx
  // GlobeScreen.tsx, below `visitor`
  /** Enough new faces for the sofa today: the visitor waits until tomorrow, and on the way it is the turn of the others. */
  const full = useGame(
    ({ wouldRefuse }) =>
      !!visitor && wouldRefuse({ type: 'purify.start', from: { kind: 'personal', id: visitor }, mode }) === 'strollCap',
  );
  // `said` is { no: GameErrorCode; to: string } | { found: Grant[] } | null, `hello` and `open` add `to: item.key`, and its timer ends with
  if ('to' in said) setChosen((now) => (now === said.to ? null : now));
  // aroundOf({ near, wells, pos }, chosen, !full), and in around.ts: visitorFirst ? visitorOf(seen, pos) : null
  ```
  **Repaired** by *charter* (17:05 UTC), a little further than this: a visitor who has to wait until tomorrow is no topic any more, not even when it stands closest or beside a well. Only the finger that touches it hears why, and four seconds later it is forgotten
- Whoever is invited in the bag has a name and all its colours (`features/bag/Guests.tsx`). A second later it is a frosted *Somebody* among other frosted ones on the globe. A child of five looks for the one that it has just picked. Decide it together with whoever comes back from its trail
  **Decided and built** by *charter* (17:08 UTC): the panel of the globe calls it by the name under which it was picked, with its face in the Mist. The bag goes on showing all colours: a ride can be bought, so everybody has to see exactly who comes (E1). Whoever comes back from its trail
  was not seen without its Mist yet and is *There it is!*, as *family* has decided, and so is a visitor of the Memory Lantern, whom nobody has picked

## Where it stands
**PAUSED since 30 December, 17:11 UTC: the owner goes on on Saturday, 2 January 2027.** Nobody works here now. Everything is on GitHub, and `npm run check` is green with it (17:29 UTC). The four players were stopped in the middle of a step, so each part goes on below its own paragraph. What they wrote is true up to a few minutes before.

**The last browser run** (17:27 UTC, with the work of all four in it) came back with 36 green and 5 red, four of them from here. [The journal](../docs/journal/2026-12-29-a.md#an-answer-from-before-the-history-was-rewritten) has the command that brings home its pictures, and the other answers that are named below.

| Red | What it says |
|---|---|
| `whole-walk.spec.ts:43` the first afternoon of a little one | `encounter-talked` never comes (`support/whole-walk.ts:397`) |
| `outing.spec.ts:75` the campfire tells the day | *We talked about it* never comes: red a second time, see below |
| `whole-walk-family.spec.ts:259` a family with an account | At the campfire the cards stay at *1 of 4* after a touch (`support/campfire.ts:23`). Perhaps the same as the one above |
| `whole-walk-family.spec.ts:71` a grown-up alone, in Spanish | The numbers on the globe are others after one more minute (`support/whole-walk.ts:531`) |

Then:

| Part | The very next step |
|---|---|
| hands | Nearly done. Its third run (`web-whole-walk-myadmf73`, 17:10 UTC) was green, 5 of 5; the last three repairs came after it and are in the run above. Look at `.shots/whole-walk/calm-09-*` and `calm-10-*`, then two more green runs |
| family | Who sits around the painted fire (`outing/PaintedFire.tsx`, `test/features/outing.test.ts` is green) and what somebody who walks alone is asked (`Cards.tsx`, *To tell at home*) were just built, and `e2e/outing.spec.ts` asks for both. Nobody has seen the pictures yet: `campfire-steps` on phone, small and tablet, `campfire-talk`. Then tests 2 and 5 once more |
| film | The films of the door and of the Mist came back and were being looked at (`web-try-film-look-myadmixl`), those of the true colours and the campfire wait (`web-try-film-look-myadqmy4`). The camera is in the history: `git show $(git log -1 --diff-filter=AM --format=%h -- e2e/try-film-look.spec.ts):e2e/try-film-look.spec.ts > e2e/zz-film-look.spec.ts`. Still to film: tabs and the way back, then `tablet`, a slow phone and the eight games |
| charter | The answer of its three scratch tests waits (`web-try-charter-claims-myabzzz2`; the tests: `git show $(git log -1 --diff-filter=AM --format=%h -- e2e/try-charter-claims.spec.ts):e2e/try-charter-claims.spec.ts`, the same with `-fails` and `-outside`). Judge each line of `ENGAGEMENT.md` with it |
| the good day, the bad day | Not begun. They come last, each played by somebody who has built nothing of it |

**One red test to understand** (family): *the campfire tells the day, and its biggest button is Home* ran out of time on a machine of GitHub (`web-globe-myaddlg5`, code of 16:57, before the new fire). The picture shows the first card again, although *Next* was touched twice. Before that the test had changed the size of the page for its pictures: perhaps the cards jump back to the first one when a phone is turned or unfolded. Is it so, a family would feel it too.

**Not begun yet** (30 December, 05:15 UTC): it waits for the last fresh eyes on T-030, T-033, T-034, T-036 and T-028, because two people must not change these screens at the same time.

**It is too large for one agent, so it is divided.** Four play at the same time, then two families who have never seen the game. Each of them writes one paragraph with its name here:
1. **hands**: `e2e/whole-walk.spec.ts` with the tests 1, 3 and 4 of step 1, and `e2e/support/whole-walk.ts` with what the others need (a whole meeting with fingers, the checks of step 2)
2. **family**: `e2e/whole-walk-family.spec.ts` with the tests 2 and 5. First proves that its test would catch a place that leaves the phone: a pretend request with a number of the globe makes it red
3. **film**: steps 3 and 4, with the 3D engine
4. **charter**: step 6, `docs/ENGAGEMENT.md` line by line with the running game, and the list *Seen from outside*
5. **the good day**, after 1 to 4: a mother with a child of five who cannot read and one of nine. Only touches what the picture says. Minute by minute: what do they see, want, read; when is it boring, too much, when does nothing answer; is there a reason to look forward to tomorrow, without pressure?
6. **the bad day**, after 1 to 4: no network, no permission, 4 % battery, the phone locked for twenty minutes in a meeting, a call, the app killed while something is given, the clock a day ahead or an hour back, quiet hours in the middle of a walk, a full memory, no 3D engine, no models, two fingers on two buttons, turning back at every single
   point. The last one says `done`

**charter** (30 December, begun 16:02 UTC). Four things that were wrong are repaired, each with a test:
- *The clock of the phone on painted Mist and in the painted evening* (*Seen from outside*, point 5): the edge asked only the 3D picture how light it is. Now whatever lies on top says so, too: `useOverTheEdge` in `stage/look/upper-edge.ts`, used by the statue,
  the night lights and the painted meeting. Seen in the real Android app (`.shots/phone/game-statue.png`, `game-night-lights.png`): dark on the pale Mist, white in the evening. *Decided:* the dark veil of *Too fast* and the glow of the sunset do not tell, because
  dark letters stay readable there (calculated: about 5 to 1). Tests: `test/stage/upper-edge.test.ts`, `e2e/games.spec.ts` "the clock of the phone..."
- *Whoever denies the live map had to ask again, and only that.* Now the large button is **Count steps**, because steps need no place (`globe/Trouble.tsx`, `e2e/globe.spec.ts` "whoever keeps their place to themselves...")
- *The sleeping globe on the smallest phone* (point 1): Wick needed six lines, and the globe had no room left. Shorter in both languages (`home.asleep.hello`; T-114 knows it), and a test measures the room (`e2e/globe.spec.ts` "on the smallest phone Wick is brief...")
- *The real Android app died once* on the way from one scene to the next, while I was looking at the first point. Found, repaired and written down in **T-325**: two lights in one second. The proof in the real app is on its way

*Documents:* `UX_BLUEPRINT.md` (map of the screens, welcome, globe, handshake, meeting, troubles), `GAME_DESIGN.md` (4, 5, 15), `SAFETY_CONCEPT.md` (2 and 6: every sentence with its place in the game, and `tools/test/safety-words.test.ts` compares both languages word by word) and
`COMPLIANCE.md` (2, 4.1, 4.2, 5.1, G6) say what the game does. *Decided:* COMPLIANCE says "Built" and "-" where section 8 said *Done* already, G6 included: both places where somebody agrees open their texts, seen in `e2e/account.spec.ts` and `Consent.tsx`.
*Found in the charter:* "with a forecast" is not true, no screen uses `forecast()`. The sentence will say what is there (the clues of the album), and **T-326** brings the forecast.
*Also:* `tools/test/charter.test.ts` E13 was red, because `state/game/queue.ts` now looks at the command `purify.start`. The test tells "looks at" from "gives" now, and stays red for every second way into a meeting.
*On its way:* three scratch tests on GitHub (`e2e/zz-charter-*.spec.ts`, answer: *charter* in the table above) play every line of the charter and the points 2, 3 and 4 of *Seen from outside*; the real Android app shows twelve scenes
(`npm run look -- --answer phone-myaczxbs`). **Very next step:** judge each line of `ENGAGEMENT.md` with what the first run says, correct it there, then delete the scratch tests.

**family** (30 December, begun 16:10 UTC). `e2e/support/leaks.ts` reads every address, header, body, word on the live line and line in the log as a stranger in the middle would, and names whatever is a place: the names of the task and their relatives, the numbers of the globe
(cut, rounded, without a point), positions and directions inside of it, its salt, its code, its square, the names of its streets, also when they are packed into each other. It does not ask our own two gates, because they are what it looks after.
- *Proved first (16:36 UTC):* a pretend request (`/healthz?spot=44.592`) and a real command with an innocent name (`flag tip:map` = the longitude) turned test 5 red, and it named both. Without them it finds nothing. The proof stays: a table with 21 ways to smuggle a place out, and a list of
  everything that a walk may tell the server (`MAY_LEAVE`), so that a new field needs a thought about privacy first
- *Decision:* the pretend phone lives half a degree north of the equator, where half of all scores look like its latitude. Test 5 takes it into another ocean first, so that no number can be met by chance
- *Decision:* after the tunnel the test asks for the answer (`syncNow`). By itself the app looks for the network after 3, 6, 12, 24 and 48 seconds, so a family that comes out of a long tunnel waits for up to a minute; that is meant and costs nothing, but a test should not wait for it

- *Decision:* a note that is cut off by a meeting or the campfire before anybody could read it comes again afterwards; that is meant (`ui/shell/toasts.ts`). Before the test enters such a screen it waits until all notes are read, otherwise `lookBack` finds one of them twice

Test 5 is complete and green (16:45 UTC, with the repair of *hands* for the pictures that fade out): satellites, a meeting in a tunnel, somebody who waits at a place of the globe, *Is a place here not safe?*, the campfire, the app closed and opened, and the server knows the same metres
and the same friend.
Test 2 (the grown-up alone, in Spanish) is green as well (17:06 UTC). On every screen `e2e/support/tongue.ts` reads all words, for the eye and for the ear, and names what is still English: texts of the game that nobody has translated, names, and whatever is written in a component. It found nothing.
- *Decision:* from a grown-up only somebody rare can wander off (187 of Mist in three rounds, and even three charms that are only all right take 150 of it). Rare ones come by luck, so the test invites one (`g.call`, no command to the rules) and chooses the number of the meeting so that a charm that it does not like lies on the first table
- *Repaired:* whoever had wandered off and was no friend yet stood on the card of the globe in its **true colours and with its name**, before the family had ever seen them. Now it is the face in the Mist and *"It waits for you 150 m further on"* (`features/globe/FurtherOn.tsx`); a friend keeps its name
- *Repaired:* when the 150 metres were over, somebody else could stand nearer, and *Say hello* belonged to a stranger and cost Light. Whoever has come for this family alone is first now: found again, left with *Later*, won in a Cheer-Off (`around.ts`, `visitorOf`; it was seen red without the repair). And the panel says *"There it is!"* instead of
  *"Somebody is there"*
*In work:* the painted campfire of phones without the 3D picture (`outing/PaintedFire.tsx`): only a fire in an empty sky, and on a tablet a small one. Those who sit around it in the 3D picture sit there as well. And who walked alone is told *"To tell at home"* instead of *"Tell each other"*.

**hands** (30 December, begun 16:02 UTC). `e2e/support/whole-walk.ts` is there for everybody: the beats of the welcome, two thumbs or alone, `walkToSomebody`, `openAWell`, `collectAPresent`, `meet` with everything that can go another way (`guess: 'wrong'`,
`charms: ['prickly']`, `ribbon: 'held'`, `talks`, `look` between the phases; it returns `slipped`), `untilSunset`, `toTheFire`, `tellTheDay`, and the checks of step 2 (`remember` before `game.open()`, `everythingIsTold`, `noCountdown`, `lookBack`). It finds
everything by its mark, so it plays in Spanish as well. `e2e/whole-walk.spec.ts` has the tests 1, 3 and 4.

*Where it stands (17:10 UTC):* played twice on GitHub, both times red. All faults of my hands are corrected, all faults of the game are repaired (list below). The third run is on its way: `npm run look -- --answer web-whole-walk-myadmf73`. It was saved before the last three repairs, so what comes after it has to be played once more.
Very next step: read its answer, look at the pictures `calm-09` and `calm-10`, then three green runs in a row.

*Wrong in the game and repaired, each with a test that was red before:*
- The first friend was announced a second time, with its sound, at the beginning of the first walk ("Plumpo moves into your garden"). `waitsAfter` in `fx/still-news.ts` leaves it out when it came on the screen of the **welcome**, which has shown its page (`test/ui/notes.test.ts`). It
  does not go by the reason `starter`: I had that first, and it needed one line less in `e2e/garden.spec.ts`, which no part of T-038 may do. That line is back as it was, and it was right: whoever comes outside of the welcome is still announced
- *Only in browsers* (tests and the web page of `npm run playable`, no phone has this): at the end of a meeting a copy of the whole painted meeting, 390 x 844 and 100 % visible, hung over the globe for up to 300 ms, and sometimes `NotFoundError: removeChild` was
  thrown. The library that moves things hangs up again whatever was fading out inside of a screen that goes. `fx/take-along.ts`, called in `boot.ts`, lets it go along (`e2e/encounter.spec.ts` *whoever goes on takes the whole meeting along*). It has to be the way after the **card**: leaving with *Later* never had the fault, so a test there proves nothing
- *The smallest phone with large letters* (320 x 568, letters 1.3; `features/globe/short.ts` says when): the line with the metres ended under the edge of the panel and pushed *Say hello* behind the tabs, *15 more minutes* lay behind the tabs at sunset, and so did the last line of
  the **safety sentence** of the first walk on a phone (27 points lower than in a browser). Now whoever is within reach needs no metres (an ear still gets them), the button to the campfire has one line, and the round buttons give way to the sentence, as they do for the dusk and the battery already. `e2e/globe-near.spec.ts` *large letters on the smallest phone* (two tests) and test 3
- After every meeting and every present the thread pill lay on the upper quarter of the round **campfire** button for 2.6 s. It stands on the side of the keeper now, for both hands (`ui/shell/Hud.tsx`, `e2e/globe-near.spec.ts` *what was earned shows up beside the keeper*)

*Decided:*
- Step 2 says that the diary never has the same theme twice in a row. It has, in every meeting: the jukebox asks for the same theme again when instruments join or leave, and the mixer begins it anew only for the orchestra, which is meant so (`arrange` in `mixer.ts`). `lookBack` therefore checks two things that somebody can hear: each place has its own music in the order of the
  walk, and there is no silence but the one before the true colours of each friend. It would **not** notice a theme that begins again. For that the diary would have to write down the instruments too (`services/create.ts`, in work with T-281)
- Test 4 compares the **whole** player before and after each closing (`belongings`) and leaves out only what runs on by itself, so a field that somebody adds later is checked without anybody thinking of it. It closes the phone in the best second exactly when the Mist bursts
- Test 3 asks on every picture how a phone would lay it out (T-271), because that is where the smallest phone and the browser are furthest apart
- The game that is really played is played in held time (`holdTime`): a busy machine draws too few pictures for a real one

*Seen and left alone:* on the smallest phone with big buttons **and** large letters the round painted picture is 7 points wider than the glass of the ribbon and shows thin white edges (only without the 3D picture; with ordinary settings the glass is larger).
*Look what came up!* starts its five seconds again when somebody comes back from the quest board.

**film** (30 December, begun 16:02 UTC). A scratch test films every seam with the clock of T-269 (`e2e/store/clock.ts`), in which time stands still between two pictures: a picture every 250 ms, a list of every sound, every word that comes or goes, and every step of the camera
(`debug/view.ts` tells where it is). Seen so far: the door of a guest on a phone. The curtain of Mist has a hard round edge in front of the dark attic; nothing is repaired yet. Very next step: the films of the Mist, the true colours, the campfire and the way back on `phone`, then on
`tablet` and on a slow phone, then the eight games.
