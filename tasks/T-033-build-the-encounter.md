---
id: T-033
title: Build the encounter, from the Mist to the true colours
phase: 1
tier: opus
size: L
area: app
status: done
needs: [T-021, T-047]
files: [apps/mobile/src/features/encounter/* (new), apps/mobile/src/meet/* (new), apps/mobile/src/features/index.ts, apps/mobile/test/features/encounter.test.ts (new), apps/mobile/test/meet/* (new), packages/i18n/src/en/encounter.ts, packages/i18n/src/es/encounter.ts, apps/mobile/src/games/* (new), e2e/encounter.spec.ts (new), e2e/support/meet.ts (new), docs/legal/RELEASE_CHECKLIST.md, docs/COMPLIANCE.md]
verify: npx vitest run --project mobile features/encounter test/meet && npm run e2e -- encounter
parts: [screens/encounter, texts/encounter]
---

## Goal
The heart of the game. Somebody sits in the Mist; a child looks at it, names its feeling, finds out what it needs, soothes it with a small game, draws a ribbon on the glass, and the colours come back. Two people
should talk while they do it. Nothing depends on luck, and nothing can be lost.

## Read first
- `docs/guides/ADD_A_SCREEN.md`; `docs/UX_BLUEPRINT.md` sections 1 and 6; `docs/GAME_DESIGN.md` section 5; `docs/ENGAGEMENT.md` rules E1, E10, E11
- `packages/core/src/rules/encounters.ts` (all of it) and `Encounter` in `packages/core/src/state.ts`. `packages/core/src/ribbon.ts`: `SEAL_PATHS`, `duetHalves`, `scoreTrace`
- `apps/mobile/src/stage/scenes/EncounterScene.tsx`: what every cue does and how long it takes. `Draw()` in `apps/mobile/src/features/gallery/pages/Effects.tsx`
- T-034 in this folder, section "The contract": the mini games are built there at the same time. `apps/mobile/src/features/outing/Handshake.tsx`: a finished screen over the 3D picture, with and without it

## What is there already
- `player.encounter`: `id`, `speciesId`, `kind`, `prismatic`, `size`, `mist`, `mistMax`, `round`, `rounds`, `phase` (`feel`, `soothe`, `ribbon`), `feelings` (3 moods), `feeling` (null, `right`, `helped`), `charms` (3, or 5 for
  explorers, one is always a soft spot). It is saved, survives a restart, and can be finished after sunset
- `run({ type: 'purify.feeling', guess })`: **exactly one guess**, right or wrong the phase is `soothe` afterwards. Event `encounter.feeling { right, mood, mist }`; right = 20 Mist less
- `run({ type: 'purify.round', charm, treat?, score })`: event `encounter.round { charm, effect: 'soft' | 'plain' | 'prickly', byTreat, favouriteTreat, mist }`, and in the same list either `encounter.ready` (phase `ribbon`),
  or `slipped { speciesId, trailMeters }` (rounds used up, `player.encounter` is null, 150 m or 0 for gifts of a stage), or nothing (next round, new charms). Refuses `notEnoughItems`, `invalid`, `notReady`
- `run({ type: 'purify.seal', quality, duet? })`: `purified { creature, speciesId, isNew, seal, grade: 'nice' | 'great' | 'perfect', duet, kind }`, **`player.encounter` is null**. Quality only changes the sparkle
- `run({ type: 'purify.leave' })`: it waits right here, free, with what is left of the Mist. `run({ type: 'talk', speciesId })`: `alreadyClaimed` after the first time (`player.album[id].talked`)
- `charmEffect(charm, species.element)`, `SOFT_SPOTS[element]` (two entries with `needs`), `BALANCE.purify.helper[helper].tolerance`, `miniGameFor(species.mood, player.profile.helper, species.rarity)` from `@game/core`
- Words (T-047): `common.because.<element>.first` and `.second` = why `SOFT_SPOTS[element][0]` and `[1]` help, `common.grumble.<element>`. Also `common.effect.*`, `common.grade.*`, `common.mood.*`, `common.element.*`
- Stage: `{ kind: 'encounter', creature: { key: e.id, speciesId, prismatic, size }, mist: 0-1, realm: player.realm, charm? }`; `charm` draws a ring on the ground. Cues `charm {element, effect}`, `trueColours {tint}`, `trick {key, trick}`,
  `hearts {key}`, `leave {key}`, `mistPuff`. **Without a 3D engine (`useStageMissing()`, most tests) nobody answers: every beat runs on time, never on the stage**
- `OnStage` from `src/stage/index.ts` is the frame for this kind of screen: who speaks = `under`, faces and charms = `panel`, the big step = `footer`, the board for the ribbon = `children`, the drawn creature = `instead`
- UI kit: `MoodFace` (states `open`, `right`, `resting`), `Toy`, `ElementBadge`, `Speaker`, `GrownUpLine`, `Portrait`, `Card`, `Sparkles`; `src/fx`: `RibbonStroke`, `RibbonPath`, `addPoint`, `PageShine`, `HeartsFlow`
- Whatever `src/fx/reactions.ts` answers (sounds, notes, confetti for quests, rewards, levels) is kept back until the screen is left (`UNDISTURBED`). `encounter.*`, `purified` and `slipped` have no answer there: they belong to you

## Steps
1. **`src/meet/`**, three files `FeelingQuestion.tsx`, `CharmTable.tsx`, `RibbonBoard.tsx`: pieces that the welcome (T-030) uses too, so without any store, only props. All with `testID`. T-048 later gives `RibbonBoard` a `look`.
   ```tsx
   FeelingQuestion({ feelings, mood, onGuess, onFound })   // onGuess: the very first touch. onFound: the right face, now or later
   CharmTable({ charms, glow?, chosen?, onChoose })        // toys of 96 points with their element picture and word
   RibbonBoard({ seal, tint, tolerance, onDone })          // onDone({ quality, duet }) exactly once
   ```
2. **`beats.ts`**, pure: `begin(encounter)`, `next(scene, step)` for the beats below. The component sends the commands and hands the events in. `mistShown(scene)` = `mist / mistMax`, in the ribbon 0.35.
3. **meet**, 1.6 s or a touch: *"Somebody is in there."*, sound `voice-<mood>`, loop `mist-loop` as loud as the Mist, music of the globe with `wonder` 1. No command, the globe has sent `purify.start`. No encounter at all → `nav.back()`.
4. **feel**: three big faces with one word each, `GrownUpLine` *"Ask: how can you tell?"*. First touch → `purify.feeling`. Right: `feeling-right`, hearts, on after 0.9 s. Wrong: `feeling-hint`, this face lies down, Wick gives a hint about the body
   (`encounter.hint.<mood>`: *"Look at its feet. Can they keep still?"*); more touches stay **on the phone** until the right one is found.
5. **soothe**: *"What does it need?"*, `CharmTable`, a tray with the treats in `player.bag` (optional, one per round, touch again = back), a row of small lanterns for `round` of `rounds`. Hint = the sentence for the soft charm on the table:
   `little` hears it at once and the charm glows after 2 s, `classic` after 6 s or with the `question` button, `explorer` only with the button. The chosen charm goes to `scene.charm`.
6. **game**: `<SoothingGame key={round} spec creature={e.id} tint onProgress onDone>` from `src/games/index.ts`. Not there yet: create it and `SoothingGame.tsx` beside it with the interface of T-034, as a stand-in with one
   button that calls `onDone(0.6)`; T-034 replaces it. `onProgress` thins the shown Mist by at most 0.08.
7. **answer**: `purify.round` with the score. `notEnoughItems` → the same again without the treat. Cue `charm`, sound `charm-<element>`, then `soft-spot` or `grumble`, `mist-thins`, and one sentence: soft = the reason, prickly = the grumble,
   plain = `common.effect.plain`; the favourite treat gets a heart. After 1.8 s or a touch: ribbon, walk or soothe again.
8. **ribbon**: `RibbonBoard`, a square of at most 340 points in the middle: the line of `SEAL_PATHS[seal]` (0-1, y down) glows, a dot at its first point, nothing runs. The finger draws with `RibbonStroke`; use `addPoint(points, p, 5, 400)`, the
   default of 160 points forgets the start of a star or spiral. Divide by the size of the square → `scoreTrace(line, drawn, tolerance)`. Not `ok`: *"Lovely. Once more, slowly."*; **the third one is always taken**. Loop `ribbon-draw`, rate 1 to 1.5.
   - Duet, button `hand-in-hand`: `duetHalves(seal)`, two dots, one finger each, together or one after the other. Two touches on one view need `useManualGesture` and the ids of the touches. Both `ok` → `duet-joined`, mean quality, `duet: true`
   - `bigButtons`: hold one big button, `RibbonPath` draws, letting go pauses; quality 0.9
9. **colours**: send `purify.seal` **first** and keep the event, then celebrate. 0.6 s of silence (music `null`), cue `trueColours`; after 1.1 s `mist-clears` and `true-colours`; after 2.9 s the name as a stitched label with `common.grade.*` and
   `ribbon-<grade>`; then cue `trick` with `species.trick.id` and `voice-happy`. A touch goes on from second 3.
10. **card**: sticker, `moment`, question `askTogether` with `GrownUpLine` and **We talked about it** → `talk`, cue `hearts`. New: `new-page`, `PageShine`, *"A new page in your album"*. Already talked about: `gift` instead of the question. *Go on* → `nav.back()`.
11. **walk** (slipped): cue `leave`, `slips-away`, *"It needs a little walk. {distance}, and it will wait for you."*, for 0 m *"It needs a moment. It waits right here."* One button *Go on*. Nothing is offered, nothing is sold.
12. **Going away.** A small round `sign-back` in the upper corner, *"Later"*. `useLeaveGuard` asks *"Shall it wait here for you?"*; yes → `purify.leave`. No guard in colours, card and walk. Keep the other upper corner free: the task for augmented reality
    puts its button there. The phone stays bright: `useAwake()` when T-025 is done, else `services.device.keepAwake(true)` with an off in the clean-up.
13. **Without the 3D picture** draw it yourself in the free middle: `Portrait look="misted"` of 200 points with `<MistVeil amount={mistShown}>` in front. A charm lets it hop, `trueColours` = `playFx('burst')`, after 1.1 s `look="friend"` and no veil,
    `hearts` = `playFx('hearts')`, walk = it slides out to the side. Same times as with the picture.
14. **After a restart** the globe opens this screen again. Start by `phase`: `feel` → meet, `soothe` → soothe with the round that is open, `ribbon` → ribbon. Half a game begins again. After `purify.seal` it is a friend already, only the card is missed.

## Easy to get wrong
- After `purify.seal` and `slipped` there is no `player.encounter`: the screen lives from its own copy, or it closes in the best second of the game
- The Mist is 0 in the phase `ribbon`. The picture must keep 0.35 until `trueColours`, or the surprise is gone
- `run` answers in one list: `encounter.round` and `encounter.ready` or `slipped` come together
- Never: "wrong", red, a buzzer, a number of points, "try again" with something to buy, a sad face because somebody leaves. Rounds as numbers only from `kid` on
- Changing the language in the middle (tests do it) must not change the beat: keep ids in the state, never words
- Guardians and gifts of a stage (`kind: 'stage'`) play exactly the same

## Done when
- [x] Unit tests: every way through `beats.ts`, including wrong face, slip, ready in round 1, restart in each phase; the ten shapes drawn perfectly, shaky and as another shape; both halves of all ten duets
- [x] e2e, starting with `outing.start`, `const id = g.call('snoozle')`, `purify.start` with `{ from: { kind: 'personal', id }, mode: 'steps' }`, `g.nav.push('encounter')`: win; wrong face; prickly charm; slip (last round on the screen); later; reopened in each phase; duet; big buttons
- [x] `e2e/support/meet.ts` has `drawRibbon(game, seal)` (mouse along `SEAL_PATHS`) and `drawDuet(game, seal)` (two fingers with `Input.dispatchTouchEvent`, as `game.hold` in `e2e/support/game.ts` does it). T-030 and T-038 use them
- [x] Pictures of every beat, `little` and `explorer`, also `small` and `tablet`, in both languages; meet, colours and card with `stage: true`; looked at
- [x] The encounter asks people to stand still like the globe does (`calm` of the world store): then the mark (G24) goes from row 9.2 of `docs/legal/RELEASE_CHECKLIST.md`, and G24 in `docs/COMPLIANCE.md` is done
- [x] `npm run check` is green

## Seen from outside
- **The door into the real room is in** (T-098, 07:20 UTC): `Meeting.tsx` has `camera = useRealRoom(...)`, `TopRow` the button in the empty corner (inside it closes the camera), and `useLater` answers `{ asking, away }`: "back" closes the camera first, `away()` is for buttons that mean the whole screen. Beats wait while questions are open and until
  there is a floor. Tests: `e2e/room.spec.ts`
- `features/encounter/FriendCard.tsx:65`: the effect gives back `hush`, which stops whoever is speaking, also the next screen that has begun already. Keep the stop function that `say()` returns and call that one, as `features/quests/Heard.tsx` does (reviewer of the board, 03:44 UTC). **Repaired (04:00 UTC)**, with the test "whoever only listens hears the
  page and the answer, and the voice leaves together with the card"
Looked at by somebody who builds nothing here (30 December, 00:05 UTC). Both are repaired: the label has its own row below the name, was tried with the longest names and texts in both languages on all sizes, and stays inside of the
seam. The card has soft edges: when it has to scroll, its last line fades out. That only happens on 320 x 568 with the longest texts, and half of the button is still there to be touched.

## Seen on GitHub
Run 52655673831 (commit `be4279d`, 30 December 01:34 UTC), where nobody else needs the machine: eleven tests of `e2e/encounter.spec.ts` are green, four are red. Three of them were red in the run before as well:
- `:280` "goes on where it was after the game was closed": after `encounter-on`, the button `feeling-sleepy` never comes (six minutes)
- `:302`: the ribbon is drawn halfway (`circle(0, 0.4)`), but "Go on from the light." never comes
- `:367` "somebody who is known already has a present": `playTo` reads `phase` of an encounter that is over already (null)
- `:398`, with the 3D picture: after the ribbon `encounter-name` does not come within 30 seconds; the machines there draw 3D on the processor
- **Run 52661397443** (commit `a2a0556`, 02:16 UTC): `:367` and `:398` are green now. Still red, both for the third time, so it is not luck: `:279` after `encounter-on` the button `feeling-sleepy` never comes (six minutes), `:301` "Go on from the light."
  never comes after `drawLine(game, circle(0, 0.4))`. New: `:115` reaches the last lines, but one of `voice-happy`, `new-page`, `heart-up` was not heard. The log shows only the first ten sounds: compare a filtered list, then it says which one is missing
- **Found and repaired (03:09 UTC):** `:301` drew beside the glass, because the window had not taken its size back after the picture before (`picture()` and `places()` wait now). `:115`: on a fast machine `stopTime` came before the friend had used its voice, and
  the touch that follows ends this moment, so it was never heard; the test waits for the voice first
- **`:115`, `:284` and `:313` are green there** (03:42 UTC, `npm run look`, commit `c8c5b5f`)

All four were the tests, and are repaired: the first one said hello on the globe to whoever stood closest, and that was not always Snoozle (seen here at 05:55 UTC: the faces were silly, scared and curious), so it meets Snoozle itself now; the second one began to draw while the pane still moved back from the small window (`places` in
`e2e/support/meet.ts` waits now); `playTo` takes a charm that never leads to a slip; every waiting time of this file is multiplied with `PATIENCE`, and the pictures with the 3D engine need seconds now instead of minutes (see the decisions).

## Where it stands
**Works:** the whole meeting, from the Mist to the card in the album, with and without the 3D picture and in the own room. The globe opens it by itself. `src/meet/` holds the pieces that the welcome uses too. In the browser it was played and looked at in both
languages, on small, phone and tablet: a new friend, a face that does not fit, a grumble, the little walk, *Later*, closed and opened again in every phase, a shaky ribbon, two people, big buttons, little ones, somebody who is known already. The meeting waits while
somebody walks on (`StandStill.tsx`), and G24 is written into the documents.

**Second pair of eyes** (30 December, 10:45 to 16:00 UTC, somebody who has not built it). Played as a child of five by ear, as a grandmother with the largest letters, as somebody who touches everything twice, with the left hand and big buttons, on 320 x 568, closed
and opened again at the worst moments, without a network, without steps, over the quiet hours and midnight, with a camera that loses its way, with a model that does not come. Found and repaired:
- [x] A wrong face, then a few steps, then the right face: the screen closes and opens again, because the faces forgot what was touched while the sign "stand still" lay there
- [x] A phone that lay in a pocket for more than three hours in the middle of a meeting: whatever is touched closes the screen, and the globe opens it again, until the next tick of the clock. "Later" does the same
- [x] A mere tap beside the light throws half a ribbon away, and a thumb that rests on the edge of the glass takes the only line, so that the finger draws nothing
- [x] "Read aloud" never says who it is: the name of the new friend is only seen
- [x] 320 x 568 with five charms (every grown-up has five): from letters of 1.5 on they lie over what Wick says, and with 1.3 the treats hang below the edge. The glass shrinks to a dot with large letters and big buttons. "Página nueva en tu álbum" is cut
- [x] An answer goes away by itself faster than the notes of the game say that a second-grader reads. Hearts and burst start in the middle of the screen and not at the painted friend
- [x] Whoever does not stop touching after the ribbon never sees its name: a touch counted half a second before the name came
- [x] Two people draw it together on 320 x 568: "Drawn together" pushed the question for these two below the edge of the card
- [x] A new phone that is taken for a walk at once: Wick asks how an egg feels, because the pack of this friend is still on its way
- [x] A camera that loses the floor pushes the glass down below the finger that draws
- [x] **"How does it feel?", and the Mist hides the face.** With the 3D picture a streak of it stood in front of the eyes for seconds. The welcome had seen it for its first friend, here it was the same for all others
- [x] Whoever listens to the reader of the phone: an iPhone never said the name, a pause did not wait for a sentence, and nobody was told that the card has come
- [x] The treats between five charms were 141 points too high on a real phone and pushed the charms down, a browser does not do that: a list that moves sideways grows by itself (`flexGrow` of `ScrollView`). Found by `unlikeOnAPhone` (T-271), the test with large letters asks it now

**Repaired beside it:** in the quiet hours and after a full day the globe offered *15 more minutes*, a child fetched a grown-up for it, and then the rules refused (`features/globe/Edges.tsx`, held by `e2e/globe.spec.ts`).

**Checked with the finished code** (14:49 to 16:00 UTC): all 29 tests of `e2e/encounter.spec.ts`, the camera that loses its way (`e2e/room.spec.ts`), ears only (`e2e/everybody.spec.ts`), 182 unit tests of the meeting, the globe and the welcome. The steps of `npm run check`
one by one: types, lint, recipes, content and backlog are green, and so are 7620 of 7622 unit tests. One is red because T-233 is just writing the guide for artists anew, the other one (`tools/test/turn.test.ts`) needed more than its five seconds on the busy machine and is green
alone.

**The last pictures of the real apps are older than two repairs** (Android 08:13 UTC, iPhone 05:27): there the face in the Mist is white, and of the eyes only a thin line is left. The browser shows the same as soon as one takes both out again: the thin line was
black behind the picture (`stage/look/Seal.tsx`, 12:43), the white was the veil (`stage/effects/veil.ts`, 14:22). With both of them the sleepy eyes are there in every picture, also with `quality('low')`. To be seen once more in the real apps:
`npm run look -- phone -g "screen-encounter"` and `npm run look -- iphone -g "encounter-mist|screen-encounter"`.

**Nobody has held it in the hand on a real phone yet:** how the ribbon follows a finger, how the silence before the colours feels, whether it runs smoothly, and what VoiceOver and TalkBack say. That is work for a person: lines H6, H8 and V1 of [the sheet](../apps/mobile/README.md#the-sheet).

**What comes after this task:** the own ribbon of the keeper around a friend (T-175), its voice and the name of its trick (T-282), a larger moment for legends and guardians (T-283). The faces in 3D depend on the factory (T-233): the engine shows only the first and the last
change of face of a clip. Nothing has to change here for it, the pictures get better by themselves: since 30 December Dozibel shuts its eyes happily when its colours are back.

A second touch of the same finger decides nothing (`FirstMoments` in `Meeting.tsx`, `Treats.tsx`, `FriendCard.tsx` and `meet/RibbonBoard.tsx`); the tests touch twice at those places (`twice` in `e2e/encounter.spec.ts`). Played without
the first moments, the same touches used up the guess with a wrong face, took "Draw together" back, and closed the card at once.

**Seen from outside** (2026-12-29-a, 09:21 UTC, by the builder of the games): without the 3D picture the painted friend did not answer the cues of a game. **Repaired (10:10 UTC):** `usePainted()` hears by itself whatever is asked of the
stage (`useCue`), also `clip`: it hops for every good touch, waves when the shy one looks out, and its head sinks at the end of the lullaby. The Mist that it loses lies behind the toys now (`Painted.tsx`), with `playFx` it lay over them. The
second thing, two sheets of Mist at once during the statue, is written down in T-105.

**Found by `everybody` (T-104, 30 December), and repaired (07:14 UTC):** a screen reader found no heading here. It is "Somebody in the Mist" now, until the name stands on its ribbon (`spoken` of `OnStage`), and the line is gone from
`WAITS` in `e2e/everybody.spec.ts`. With letters of 2.0 on 320 x 568 *Curioso* was cut on its card (repaired in `ui/text/shrink.ts`).

**From T-048:** `RibbonStroke` now knows the ribbons of the wardrobe (`look={ribbonLook(style)}`). The board does not hand it on yet: that is [T-175](T-175-tie-the-own-ribbon-around-a-friend.md), after this task, so that nobody writes in your files.

### Decisions
- Taken although T-047 is not marked `done` yet: its work is finished, only the review is missing
- **The pieces in `src/meet/` play their own sounds and touches** (`feeling-right`, `feeling-hint`, `ribbon-draw`, `duet-joined`), because the encounter and the welcome need the same
- **`FeelingQuestion` is only the three faces.** Who asks and who gives a hint is said by the screen around it, in the welcome it is somebody else
- **`RibbonBoard` fills its room and brings Wick's words and the buttons with it**, so that both screens have the same help. The pane lies in the middle of the room, where the friend sits, and moves up only as far as a small phone needs
- **A finger may let go on the way.** A clean but unfinished ribbon waits, its light moves to its end and somebody can go on from there; it does not count as a try. Beginning anew instead counts, otherwise it might never end.
  A mere touch is ignored. After the third ribbon it is always taken (`tracing.ts`)
- **Duet on a closed shape:** both halves of `duetHalves` begin at the same point, where two fingers have no room. There the second one runs the other way round, so they chase each other. The lying eight crosses itself in the middle:
  each half is a loop, and begins at its far end
- **Big buttons and a duet go together:** two buttons, one for each hand. A screen reader can let the ribbon draw itself
- **The pause after a round follows its sentence** (at least 1.8 s, longer for long ones and when it is read aloud). With 1.8 s for all of them a child that cannot read would only hear the beginning
- **The Mist that is seen never grows, and it is whole only in the first beat.** Then it parts to 0.5, as in the first meeting of the welcome: with more of it the stage shows a grey cloud, and nobody can tell the feeling of a cloud. From there it goes down to 0.35 with
  every round, also with a weak one. The plain share `mist / mistMax` would have brought Mist back in the ribbon, where 0.35 are shown, and after a round that helped less than its game had promised
- **In front of a face the Mist parts sooner than the grey leaves its colours and the clouds leave its feet** (`veilOf` in `stage/effects/veil.ts`). With 0.62 of the Mist and an even veil a bright streak stood over the eyes for seconds: four pictures of Blanketeer in
  a row without a face. Looked at with five friends (sleepy, grumpy, scared, gloomy, jumpy), and with one of them from 0.62 down to 0.35: with 0.5 and the thinner veil every face can be read in every picture, and it still sits in the Mist. It holds for the welcome and the own room as well
- **The painted friend is its true portrait below a grey one.** The picture in the Mist (`<id>.mist`) has no face. It acts its feeling with the whole sticker (`acting.ts`), with the same moves that the hints talk about.
  Before the ribbon it has what it needed, so it sits still: nobody can draw around somebody who stomps
- **The painted pieces and the pauses of the big moment live in `src/meet/`**, because the welcome needs them as well and features never import each other
- **One Wick stays in his place from the first beat to the last answer**, only his words change (`wick.ts`). In a game, over the ribbon and in front of true colours he is silent. During the ribbon his words lie above the pane, where no hand
  covers them, and the buttons below it
- **The card lies in `footer`, not in `panel`**: a panel gets at most half of the height, and "We talked about it" would have been hidden. No second portrait in it, the friend itself sits above
- **Charms hop one after the other and then rest** for a few seconds: calmer for the eye, and a finger (or a test) hits something that stands still
- **Somebody that this phone does not know waits outside** (`purify.leave`), otherwise globe and encounter would open and close each other for ever. When the rules refuse a step, because another phone of the family has gone on, the screen
  closes without a question. A treat that is gone in the meantime means: the same round without it
- **While the question "Shall it wait here for you?" is open, no beat runs**, and the game or the ribbon is covered (`src/nav/Covered.tsx`), not taken away: after "I'll stay" half a game is still there. Its clock stands still meanwhile, because
  `useInFront()` is false below a cover. React's `Activity` would have been shorter, and was tried: when half a ribbon came back from it, Skia failed in the browser ("Cannot pass deleted object as a pointer of type sk_sp<Picture>").
  Whole screens that sleep in `Layer.tsx` are fine: tried with the Mist, with half a ribbon, and with a finger still on it
- **Walking and playing are two things (G24).** When somebody walks on in the middle of a meeting, everything that asks for a hand is covered in the same way, and Wick says the sentence of the globe: "First we stand still. Then we play."
  Nobody touches anything to go on, standing still is enough. Not in the last beats: true colours and the card ask for nothing, and in "it needs a little walk" people shall walk. The way out ("Later") stays there. A finger that was on the
  glass when it was covered counts as lifted, otherwise its half of the ribbon would be taken for ever
- **Two sentences of the chart were changed** (dream: a blanket, a lullaby): "First, a blanket." and "Then, a lullaby." did not work alone, and here each one stands alone
- **Whoever touches the friend gets an answer**: its voice and a hop, and after the ribbon its trick once more. Children touch what they love. With the 3D picture the stage says when it was hit, and a finger may still turn the picture
- **A chosen treat gets the same green sign as the right face.** Only pressed in, nobody saw which one was chosen. The question stands beside the treats, that leaves a small phone 26 points more for the friend
- **On a low phone (below 700 points) the card has smaller letters**, so that the question and its button are there at once, and five charms are smaller, so that somebody fits above them
- **Rays in its two colours around the painted friend** (`Halo.tsx`): without the 3D picture the moment with the name was too quiet after the burst
- **`stopTime` and `goOn` in the browser tests**: under load a beat was over before its pictures were taken
- **The place of the friend is measured when the screen has arrived** (`useArrived`), and it appears there softly. Before, it was measured on the way and sat 20 points too low in the first beat
- **The way as a picture in the walk** (shoe, prints, little face in the Mist): whoever cannot read sees that nobody is lost, and the globe shows the same little face afterwards
- **The glow of a charm is honey with a white band, and lies still behind the others.** The first one was nearly the colour of the ground, and nobody saw it
- **`game.reopen()` keeps the clock of the pretend phone** (`e2e/support/game.ts`): a new page began today, seven months after the walk of the test, and every walk was over
- **What is drawn stays on its line when the pane changes its size** (a tablet is turned, a longer sentence): the points of the ribbon are scaled in the same moment
- **The button "We talked about it" is not part of the text that moves.** On 320 x 568 the longest texts scroll above it, and the friend above the card is never cut (`REST` in `FriendCard.tsx`)
- **A sentence that is read aloud is never cut off**: every pause is at least as long as its sentence needs (`pace.ts`)
- **Before the ribbon the friend rests on the stage too** (`clip: 'idle'`), not only as a painted one
- **The 3D engine only comes in when the state of the picture is reached** (`game.reopen({ stage: true })`), and there the ribbon is drawn with the big button: the scenery of a whole globe takes a minute without a graphics card, and each
  of the fifty steps of a finger waits for a picture of the stage
- **The sign "stand still" lies over the middle during a game and a ribbon**, so that nothing below it changes its size. Right above the words, where picture and sentence belong together; on a phone below 700 points it stands above the
  friend's head, because it would lie on its face
- **A second touch of the same finger decides nothing.** Children touch everything twice: on the Mist it would have named a feeling that nobody had seen, on an answer it would have chosen a charm, on the true colours it would have closed
  the card, and a treat or "Draw together" would have been taken back. Every beat begins with the first moments of the kit (0.4 seconds), only a game does not: it begins by itself, and a finger may lie on it already
- **An answer can be tapped away only after 1.2 seconds** (`TOUCH_MS` in `pace.ts`). A game ends in the middle of its touches, and a child who pops bubbles goes on for a second or two: that would have tapped away the heart and the Mist that
  gets thinner for it. The Mist at the beginning, the answer and the true colours have one button for whoever cannot wait (`Onward.tsx`). In the true colours the name stands beside it and not inside of it, where VoiceOver would not have said it
- **With "read aloud" the card also says that it heard every word** after "We talked about it": who cannot read would only see that the button is gone
- **The answer to "Later" is only "See you soon" / "Ahora vuelvo"**: with "Yes," before it the button had two lines
- **The faces that were touched live in the `Scene`**, not in `FeelingQuestion`: the question comes and goes with the sign "stand still"
- **The meeting closes itself as soon as its walk is over or forgotten** (`isForgotten` of the rules), and the globe opens it only when the rules have not forgotten the walk. No tick of the clock after a refusal: the steps of a pocket
  arrive up to twelve seconds later, and a tick before them would lose the whole walk
- **A finger that comes down near a light has its line at once and keeps it. Any other has to move first** (`meet/hands.ts`), ten points, and an eighth of the pane when that would throw half a ribbon away. So a thumb that holds the phone takes
  nothing, and whoever only rests on a line gives it to the finger that draws
- **"Read aloud" says the name and "A new page in your album" when the card opens**, not in the true colours: there the music is everything, and the card comes two seconds later. A touch on the words repeats only the story and the question
- **85 milliseconds for each letter, for everybody**: the same as the notes of the game (`ui/shell/toasts.ts`). Only who listens had that time before, and a second-grader reads slower than a voice. Whoever is quicker touches
- **A touch leads on 1.2 seconds after the name**, as after an answer and as in the welcome
- **Five charms on a low phone leave a gap in their second row, and the treats lie in it** (`beside` of `CharmTable`), without their question: a row of its own had pushed the charms over the words from letters of 1.3 on.
  With large letters a phone counts as low up to 840 points: on 360 x 740 the friend had shrunk to a dot
- **On the smallest phones (below 600 points) one sign on the card says both**, the new page and "Drawn together": the two people are its picture then, and the question is there at once
- **With large letters on a narrow phone the button that is held has no word below it** (`HoldButton`): Wick says "Keep your finger on the button.", and the ribbon needs the room. A screen reader still hears it
- **As long as the model of somebody is not on the phone, the painted friend sits in the 3D scenery** (`useModelMissing` in `src/meet/`, `painted` of the encounter scene). The stage puts an egg there, and nobody can tell how an egg feels.
  It happens on a new phone that is taken for a walk at once: the packs of its friends arrive one after the other. The real one takes over as soon as it is there, but not in the light of the true colours and not when somebody wanders off: a
  cue is given once, and whoever comes later would stand there grey while its name is shown (tried). No door into the real room meanwhile, there only the model could stand.
  Since T-105 also while the engine still reads the file: the real one gets ready behind the picture then, and hears no cue (`painted` of `EncounterCast`): its burst of light had stood behind the painted one with a straight edge
- **The reader of a phone says the name and how it shines in the true colours, and begins at the name again when the card comes** (`Live`, `useHeading`). Our own voice says it only on the card. Every pause waits for both voices (`useListens`)
- **A camera that has lost its way says so after the game or the ribbon, not in the middle of it** (`plays` in `Meeting.tsx`). "Where are we? Show me the floor once more." pushed the glass down under the finger, on 320 x 568 from 304 to
  195 points, and two Wicks spoke at once. One hand holds the phone and the other one draws, so the camera loses the floor again and again. The test is in `e2e/room.spec.ts`
- **The tests with the 3D picture walk before it comes** (`meet` in the spec), because it makes every note slow, **and the time stops by itself when the name appears** (`stopTimeAt`): a busy machine answers seconds later. `takeTime(game, 8)`
  would do it too, but then each of them takes half a minute more, and the hearts are gone before the picture

**Seen from outside** (2026-12-29-a, T-099, 07:36 UTC), small, and only in a browser: `encounter-friend` (`styles.friend` in `Meeting.tsx`) has no height there, so without a 3D picture nobody can touch the friend with a finger (`npm run playable` on an old computer, the browser tests). A box that floats from edge to edge
and has `alignSelf: 'center'` hugs its content in a browser, and it is empty; a phone gives it the whole height. Right in both is a rail around it: `<View style={{ ...StyleSheet.absoluteFill, flexDirection: 'row', justifyContent: 'center' }} pointerEvents="box-none">` with `width: '50%', maxWidth: 300` left for the friend
(tried with Yoga and in Chromium, 320 to 820 points wide). `e2e/phone-layout.spec.ts` makes an exception for it until then (`FINE`).
**Repaired (09:15 UTC)** with that rail (`styles.middle`), the exception is gone. Before: 195 points wide, 0 high, and the friend stayed silent; now a finger on its face in `encounter.spec.ts` hears its voice (*a face that does not fit*).

**Seen from outside** (2026-12-30-a, 10:19 UTC), nothing to repair, but two things follow you:
- **Nobody has a picture of the light itself.** Every picture of the true colours was taken after the burst (`stage-true-colours`). Please look once at six held moments, 0, 0.3, 0.6, 1.0, 1.5 and 2.5 seconds after it, for a small creature and a legend. If you do not come to it, T-283 does it as its step 5.
  **Looked at (12:53 UTC)** for Dozibel and the legend Tock, with `holdTime` and `pass` from `e2e/support/games.ts`: a ribbon of light winds around it, it glows white, the colours come back in a wave within 0.3 to 0.6 seconds, then hearts, its name after 1.0 to 1.5 seconds, and
  its trick. Nothing is missing in it. A legend has exactly the same light as a small one: that is step 5 of T-283
- T-282 (voice, mischief and the name of the trick) and T-283 (legends, guardians, shimmering colours) wait for this task, because they need the same files
- **T-279 (own soft spots, begun 10:27 UTC on my side) needs a few lines in two of your files:** `helpFor` in `beats.ts` prefers the own soft spot of a creature, and Wick says its reason in `wick.ts` (cases `soothe` and `answer`). Its builder changes only these lines, in small steps. If you are in the middle of them, write it here

**Seen from outside** (2026-12-30-a, 12:50 UTC): one of your browser tests is red in the complete run on GitHub (run 52745828544, code of 12:05): `encounter.spec.ts`, *with the 3D picture › the ribbon, and the colours*. Nothing is wrong with the game. The name stands from 3.5 to 6.2 seconds after the last touch, and on that machine the first question to the page
after `holdRibbon` was answered only when the card was there already. `await takeTime(game, 8)` (from `support/meet.ts`) right before `holdRibbon(game)` in that test makes the beats as long as such a machine needs; the test *the card* below it needs nothing. If you are done with the file, I do it: tell me here.
**Repaired (13:30 UTC)** by the second pair of eyes with `stopTimeAt(game, 'encounter-name')`: the page itself stops the time in that moment. Tried by letting the test sleep for nine seconds after the ribbon: the name is still there, without it the card is.

**Seen from outside** (2026-12-30-a, T-278, 14:15 UTC): the name in `features/encounter/Colours.tsx` is said on no iPhone, because only Android knows `accessibilityLiveRegion`, and Android is silent about a place that appears together with its words. Put it around what comes and goes: `<Live style={styles.all} pointerEvents="none" says={named ? species.name : null} how="assertive">` instead of the outer `<View style={styles.all} pointerEvents="none">` (`Live` from `ui/index.ts`), and take `accessibilityLiveRegion` off the `Animated.View`. `features/welcome/JoinsUs.tsx` does the same. Then delete the line of `Colours.tsx` under `WAITS` in `apps/mobile/test/ui/live.test.ts`.

**Seen from outside** (2026-12-30-a, second look at T-278, 14:40 UTC): `readAloud` of the theme is false while VoiceOver or TalkBack is on, so `pauseOf(scene, says?.text ?? null, readAloud)` in `features/encounter/Meeting.tsx` does not wait for a sentence that the reader of the phone is still saying. `useListens()` from `ui/index.ts` is true for both voices: give that one to `pauseOf`, and leave `aloud: readAloud` of `wickSays` as it is.
**Both repaired (14:40 UTC)**, with the name and how it shines (`says`), as it stands on the glass. The pause of the true colours waits for it as well, and the card is a new page for the reader. The line under `WAITS` is gone.

Thank you, the name of the friend and `useListens` are in. One word is left (14:55 UTC): in `FriendCard.tsx`, under `encounter-talked`, the sentence that takes the place of the question is heard by nobody who listens to the phone: `if (readAloud) speak(heard); else tellListener(heard);`. `welcome/FirstPage.tsx` does the same.

**Seen in the real Android app since the repair** (2026-12-29-a, 16:17 UTC, look `phone-myabq81z`): `screen-encounter` shows the face of Dozibel in the Mist, eyes, mouth and cheeks, and `encounter-mist` the thick Mist before the first word. The five first pages of the welcome are right there, too. The iPhone is on its way (`iphone-myabr6t2`).
