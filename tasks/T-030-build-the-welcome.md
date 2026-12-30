---
id: T-030
title: Build the welcome, the first five minutes of the game
phase: 1
tier: sonnet
size: L
area: app
status: done
needs: [T-021, T-033]
files: [apps/mobile/src/features/welcome/* (new), apps/mobile/src/features/index.ts, apps/mobile/src/App.tsx, apps/mobile/src/nav/first.ts (new), apps/mobile/src/ui/game/LookPicker.tsx (new), apps/mobile/src/ui/game/look.ts (new), apps/mobile/src/ui/icons/look.ts (new), apps/mobile/src/ui/game/CoachMark.tsx, apps/mobile/src/ui/index.ts, apps/mobile/src/nav/create.ts, apps/mobile/src/stage/keeper/hair.ts, apps/mobile/test/ui/look.test.ts (new), apps/mobile/test/stage/hair.test.ts (new), apps/mobile/test/features/welcome.test.ts (new), apps/mobile/test/ui/first.test.ts (new), packages/i18n/src/en/onboarding.ts, packages/i18n/src/es/onboarding.ts, e2e/welcome.spec.ts (new)]
verify: npx vitest run --project mobile features/welcome ui/first ui/look stage/hair && npm run e2e -- welcome
parts: [screens/welcome, texts/onboarding]
---

## Goal
After five minutes a child and a grown-up have woken Wick, made a keeper that looks like the child, helped their first Brumigo and stand at the door with their shoes on. Nobody has typed a name, given an address or answered a
question of the phone. Everything for grown-ups comes after the first smile.

## Read first
- `docs/guides/ADD_A_SCREEN.md`; `docs/UX_BLUEPRINT.md` sections 1 and 3; `docs/GAME_DESIGN.md` section 15; `docs/STORY_BIBLE.md` (Wick, Nana Mira, tone)
- `packages/core/src/rules/profile.ts` (all of it), `packages/core/src/look.ts`, `packages/core/src/flags.ts`
- `useFirstScreen` in `apps/mobile/src/App.tsx`, `apps/mobile/src/nav/stack.ts`
- The task of the encounter (T-033): its step 1 builds the pieces in `src/meet/`, step 9 the timing of the true colours. `apps/mobile/src/features/outing/Handshake.tsx`: a finished screen of the same kind, with and without the 3D picture

## What is there already
- `useGame((g) => g.phase)` is `new` until `useGame.getState().startGuest({ ageBand })` makes a player with a generated name, the language of the phone and the rules of this age. `run` is refused before. **Never call `startGuest` twice**: it throws the old player away
- `run({ type: 'profile.update', patch: { avatar?, nickname?, ageBand? } })`. `ageBand` is free for a guest until the flag `ONBOARDED_FLAG` is set. `nickname` must come from
  `nickname(seed)`: 1,600 English pairs. The pair is what is stored and sent; it is shown with `t.nickname(name)` as soon as T-026 is done
- `run({ type: 'starter.choose', speciesId })`, once, for one of `content.starters` (`fortling`, `plumpo`, `snoozle`): a friend with one full heart, buddy, album page, flag `STARTER_FLAG`. Refuses `alreadyClaimed`. Afterwards `talk` works, also without a walk
- `purify.*` needs a walk that is running (`noOuting`). So the first meeting is a rehearsal on the screen, and `starter.choose` is what really happens
- `run({ type: 'flag', key, value })` with keys such as `ui:welcome`; `run({ type: 'realm.introSeen', realm })`
- `DEFAULT_AVATAR`, `BODY_SIZES` (3), `SKIN_TONES` (8, with hex), `HAIR_STYLES` (13), `HAIR_COLORS` (10, with hex), `AIDS`, `SOFT_SPOTS`, `charmEffect`, `ELEMENTS`, `Rng`, `hash32`, `miniGameFor` from `@game/core`. `LANGUAGES` from `@game/i18n`
- Scenes: `title` (dark attic; `lit: true` wakes Wick with sparks), `showcase` with `{ keeper: { avatar, equipped: {} } }` or `{ creature }` (a finger turns it), `globe` with `view: 'overview'`, `encounter`. `useStageMissing()` = draw the subject yourself
- `StoryPlayer`, `Speaker`, `GrownUpLine`, `CoachMark`, `Portrait look="misted" | "friend"`, `<Drawn drawing={keeperDrawing(look)} size>`, `Card onPress label selected`, `Segmented`; `PageShine run`, `MistVeil amount` in `src/fx`. Icons `dice`, `sign-language`, `lantern-asleep`,
  `light`, `watch`, `look-up`, `hand-in-hand`, `stand-still`, `glasses`, `hearing-aid`, `wheelchair`
- **While `welcome` is in front, `reactions.ts` keeps everything back** (sounds, notes, confetti). It tells it later on the globe by itself. Here every sound is yours: `wick-wakes`, `page-turn`, `sticker-press`, `true-colours`, `new-page`
- Kit controls wake the sound of the phone with the first touch. An own `Pressable` has to call `services.audio.unlock()`

## Steps
1. **`nav/first.ts`**, pure, and use it in `useFirstScreen` with `navStore.getState().stack`. Today `App.tsx` calls `nav.reset('globe')` as soon as the flag is set and throws away the handshake that the welcome has just opened:
   ```ts
   /** The screen that has to be opened now. null = the one that is open is right. */
   export function firstScreen({ met, stack, hasWelcome }: { met: boolean; stack: Stack; hasWelcome: boolean }): ScreenId | null {
     const open = alive(stack);
     const inside = open.some((one) => one.id === 'welcome');
     if (!met) return inside ? null : hasWelcome ? 'welcome' : open.length ? null : 'globe';
     return open.length === 0 || inside ? 'globe' : null;
   }
   ```
   Somebody signs in from inside of the welcome and has played before → still the globe, as today.
2. **`beats.ts`**, pure: `type Beat = 1 | 2 | ... | 7` and `beatOf({ phase, flags }): Beat`: `new` → 1; `STARTER_FLAG` → 7; otherwise the flag `ui:welcome`, at least 3, at most 5. Write the flag when beat 4 and 5 begin. Beats 1, 2 and 6 begin again. A child whose phone was
   paired (T-061 opens `welcome` afterwards) has a player that is no guest: it starts with its keeper, never with the question for its age. Watch `player.id` for that, the screen may be open already.
3. **Beat 1, the lantern.** `title`, `lit: false`, no music. One `Pressable` of 220 points in the middle, label *"Wake the light"*; every touch or swipe that begins there counts (`onPressIn`): spark, spark, flame, with `services.haptics.play('soft')`; the third one plays `wick-wakes`.
   `CoachMark` `rub` after 4 s. Then `Speaker`: *"Oh! Hello. Did you two wake me?"* and *Next*. Upper corner: `sign-language` opens a `Segmented` with `LANGUAGES` → `useDevice.getState().change({ locale })`. That is the only setting here.
4. **Beat 2, who is playing.** Four cards with a drawn keeper of 56, 68, 80 and 92 points and `common.ageBand.*`. Touch → `startGuest`, or `profile.update` for whoever came back. For `little` also `change({ readAloud: true })`: it cannot read. Two quiet buttons, each only when `nav.has` knows
   the screen: *"We already play"* → `nav.push('joinFamily')`, *"What we remember"* → `nav.push('legal', { text: 'privacy-for-children' })`.
5. **Beat 3, the keeper.** `showcase`. `LookPicker({ look, onChange })` in the UI kit, because the wardrobe needs it as well: six small tabs (body, skin, hair, hair colour, helpers, favourite colour), one open at a time, its choices as a row of 56 points that scrolls sideways. Each has a name in
   `onboarding.look.<part>.<id>` for screen readers. The dice rolls hair, hair colour and favourite colour; **body, skin and `AIDS` are the person, nobody rolls them**. Below it the name with its own dice. Everything stays in the state of the screen; one `profile.update` with *Done*.
6. **Beat 4, the globe on the shelf.** `StoryPlayer` with `content.realmById.get(player.realm)!.intro` over `globe`, `overview`. When Count Hurry speaks (`onBeat`), a `watch` drops on the ground and stays. Afterwards `realm.introSeen`, so that the journey does not offer the same story again.
7. **Beat 5, who comes with you.** Three portraits, misted, on cushions of felt. A touch shows it for 1.2 s as `friend` with its name, and `Speaker` tells `species.moment`. The one that was touched last is held; the big button says *"Come with us"*. Nothing is chosen by the touch itself.
8. **Beat 6, the first meeting**, as a rehearsal with the pieces of T-033, everybody at the pace of `little`:
   - scene `encounter`, `creature: { key: 'first-friend', speciesId }`, Mist 1; music of the globe with `wonder` 1
   - `FeelingQuestion` with its `mood` and two others (`new Rng(hash32(player.id, 'welcome'))`), Mist 0.8. Then `CharmTable` with `SOFT_SPOTS[element][0].needs`, which glows, and two of `ELEMENTS` whose `charmEffect` is `plain`. A plain one: it hops, *"It likes that. Look, one of them is glowing."*
   - `<SoothingGame spec={miniGameFor(species.mood, 'little', species.rarity)} creature="first-friend" tint onProgress onDone>` from `src/games/index.ts` (T-034; until then the stand-in of T-033 is in the same file). Any score is right. Then `common.because.<element>.first`, Mist 0.35
   - `RibbonBoard` with `species.seal` and tolerance 1.5. **`starter.choose` first**, then the celebration of T-033 step 9, Mist 0
   - its sticker with `PageShine`, `new-page`, `species.moment`, `askTogether` with `GrownUpLine` and *We talked about it* → `talk`. *Go on* is there from the start: nobody has to talk
9. **Beat 7, the door.** `showcase` with the new friend, `clip: 'wave'`. Three pictures with the sentence of the safety concept, word by word: *"Eyes up. / Hand in hand at the street. / Stand still to play."* · *"La vista arriba. / En la calle, de la mano. / Para jugar, nos paramos."* `GrownUpLine` with
   `before-the-first-walk` (`legal`). *"Shall we go for a walk?"* **Let's go** → `nav.reset('globe'); nav.push('handshake')`; **Not today** → `nav.reset(nav.has('garden') ? 'garden' : 'globe')`. In both cases **navigate first, then** `flag` `ONBOARDED_FLAG` = 1.
   Late in the evening `useGame.getState().wouldRefuse({ type: 'outing.start', together: true })` says `quietHours`: then only one button, *"Good night"*, which does the same as *Not today*, and no question about a walk.
10. **Going back.** `useLeaveGuard` in the beats 2 to 5: one beat back, answer `false`. A small `sign-back` does the same. In beat 6 back leads to beat 5, from the ribbon on there is none.
11. Without the 3D picture: lantern as in `Handshake.tsx`, `Drawn` 200 points for the keeper, `Portrait` 200 with `MistVeil` in front for beat 6. The frame of every beat is `OnStage` from `src/stage/index.ts`: these drawings go to `instead`,
    which lets no touch in; what is touched (the `Pressable` of beat 1, the pieces of beat 6) goes to `children`.

## Easy to get wrong
- A guest who comes back to beat 2 keeps its player: `profile.update`, never a second `startGuest`
- The flag ends the free choice of the age. Set it only at the door
- No birthday, no "boy or girl", no "mum" or "dad": *your grown-up*. No e-mail, no permission, no note about an account
- *Not today* is a normal button beside *Let's go*, not a small grey line
- Changing the language must not change the beat or the choice: keep ids in the state, never words
- `player.realm` is the first globe. Do not write `cozy-hollow` into the code, another edition may begin elsewhere
- Beat 6 never calls `purify.*` and never says how good somebody was

## Done when
- [x] Unit tests: `firstScreen` for nothing open, the welcome alone, globe and handshake open, signed in from inside, a screen of the grown-ups on top; `beatOf` for every flag; the rehearsal gives one soft and two plain charms for all three friends
- [x] e2e with `game.open({ as: 'new' })`: a `little` one at 15:00, a `kid` at 21:00 and an adult in Spanish play all seven beats without a word typed (ribbon with `drawRibbon` of `e2e/support/meet.ts` from T-033, the game with *That is enough* after 8 s); closed in beat 4, 5 and 7 and opened again; back to another age; *Not today*; *Let's go* ends at the handshake
- [x] With big buttons, calm motion, left hand and without the 3D picture every beat can be finished
- [x] Pictures of all beats with `also: ['small', 'tablet']`, beats 1, 3, 6 and 7 once with `stage: true`, looked at in both languages
- [x] `npm run check` is green

## Seen on GitHub
Run 52655673831 (commit `be4279d`, 30 December 01:34 UTC), where nobody else needs the machine: 16 of 19 tests in that part are green, three of `e2e/welcome.spec.ts` are red. They were red in the run before as well, so it is not luck:
- `:128`: "Eso le gusta. Mira, uno de ellos brilla." is never there (45 seconds). `:333`: the ribbon is drawn, but "Plumpo comes with you!" never comes (30 seconds). The encounter had the same two and repaired them: its helpers in `e2e/support/meet.ts` wait
  for the faces and for the board instead of racing with the clock
- `:381`, with the 3D picture: three touches on the lantern, and `welcome-next` does not come within 20 seconds. The machines there draw 3D on the processor
- The emulator of Android (run 52657292233, a tall screen of 1080 x 2400): the attic with the lantern stands there in 3D, but the label *Wake the light* covered the foot of the lantern. Repaired at 03:55 UTC
  and looked at in the browser in six shapes of screen with the 3D picture, 411 x 914 among them. Nobody has looked at it on the emulator since
- **Run 52661397443** (commit `a2a0556`, 02:16 UTC): `:381` with the 3D picture is green now. Still red, both for the third time: `:139` "Eso le gusta. Mira, uno de ellos brilla." is never there, `:344` "Plumpo comes with you!" never comes
- **Found and repaired (03:09 UTC):** the game is right, the tests were faster than it. `:139` counted the charms in the same instant in which their table appeared; they come one after the other from nothing, so it found none and touched none. `:344` measured the glass right
  after the last picture, when the window had not taken its size back yet, and drew beside the ribbon. `picture()` waits now until everything is back in its place (`e2e/support/game.ts`), and so does `places()` in `meet.ts`
- **Both are green there** (03:42 UTC, `npm run look`, commit `c8c5b5f`). New in run 52667083190 (`83af5e87`): "pictures: the door" did not find `door-good-night`. The second `open({ as: 'new' })` of a test was not always new: when the first guest had been written down in time, the welcome
  began at the door, in the light of the afternoon, and looks at the clock only every 30 seconds. `open()` forgets the phone before now

## Where it stands
**Built, then played, attacked and repaired by somebody who had not built it** (2026-12-29-a, 30 December, 05:55 to 12:06 UTC). The whole welcome can be played, from the dark attic to the door, with and without the 3D picture.
Beat 1 `Lantern.tsx`, 2 `WhoPlays.tsx`, 3 `TheKeeper.tsx`, 4 `ShelfStory.tsx`, 5 `FriendsToChoose.tsx`, 6 `FirstMeeting.tsx`, 7 `Door.tsx`. What is decided without a picture has tests (`nav/first.ts`, `beats.ts`, `keeper.ts`, `meeting.ts`,
`rehearsal.ts`, `question.ts`, `beside.ts`, `ui/game/look.ts`). `e2e/welcome.spec.ts` has 26 tests: all of them were played once more after the last repairs (11:00 to 12:02 UTC) and are green, and every picture was looked at in both languages and three sizes.
**`npm run check`** is green from the first to the last step on GitHub for commit `1be7dde0` (run 52737370700, 11:08 UTC, 6,532 tests). After it came only the 1.2 seconds in beat 6 and the voice for *Plumpo comes with you!*; commit `4067c0a0` (run 52744833649, 11:56) has them:
types, 6,646 tests, recipes, content, backlog, privacy and licences are green, and the lint was red for one line break of somebody else in `apps/server`, which is repaired (`npm run lint` green at 12:05).

**In the real Android app** the finger of T-265 has played all of it, from the attic to the two thumbs (GitHub runs 52715694541 and 52722259932). Its pictures were looked at: everything lies where it lies in the browser, the ribbon and the glow of the name
as well. That emulator draws 3D on its processor, so a picture is often taken before somebody has come: **the friend at the door is the one thing that nobody has seen on a phone yet**. `npm run look -- phone -g "welcome"` shows it, and `iphone` in the same
line what nobody has seen in the iPhone app. A whole first meeting in 3D takes two to three minutes on a computer without a graphics card: that is no test for every day, it was looked at with scratch tests on 320 x 568 and 390 x 844.

**What the second pair of eyes repaired,** nearly all of it with a test in `e2e/welcome.spec.ts`:
- **The second touch of a quick finger was dangerous.** Touching everything twice opened the page about privacy (it lies where *Next* was), jumped over the reason why something helped, and jumped over the first page of the album, with no way back to it. Every beat and
  every step of the first meeting now brings `<FirstMoments>` of the kit: what has just come hears nobody for a blink. The game itself has none, because there somebody is drumming on purpose
- **A child who drums does not stop because the game has ended,** and tapped the reason why it helped away before anybody had seen it (hint of the reviewer of the encounter). With the ribbon it was worse: a touch led on half a second before the name came, so the same child jumped over
  *Plumpo comes with you!* and over the first page, and stood at the door. Both stay for 1.2 seconds at least now (`seen` in `meeting.ts`, `COLOURS.touch` in `meet/pace.ts`, which the encounter uses as well); nobody has to touch anything to go on
- **Things floated on phones without the 3D picture:** the lantern of beat 2 above the table, the globe of beat 4 in the air with its shadow. `Stands.tsx` tells `Attic.tsx` where the foot of a drawing is, and the table comes up to it. It never goes down again below its place
- **"Small, medium, tall" changed nothing that anybody could see** in the big drawing of beat 3. `DrawnKeeper` in `TheKeeper.tsx` grows from its foot
- The back button of beat 4 jumped to the far left on a tablet. It is the one of `Talk.tsx` now, in the same column as in all other beats
- **With the largest letters on the smallest phone** (320 x 568, twice as large) the way out was missing: *Not today* and *Let's go* lay below the edge of the screen, *What we remember* as well, the friend of the first question was behind its question, and the dice of the
  look behind the bubble. `Talk.tsx` takes at most two fifths of the screen now and its words can be pulled, the answers of beat 2 and the three rules of the door (`Rules.tsx`) give way in the same way, the question of beat 6 comes without its first sentence, and what is
  smaller than a thumb is as large as one now: every round button and the six tabs of the look are 56 points wide and high (the tabs lie on a `Shelf`, T-104)
- **With letters a third larger on that phone** (the size that many grandmothers have) *What we remember* was out of reach as well: the answers of beat 2 give way with letters of any size now, not only with very large ones. A bubble that would be a column of single
  words goes below the face (`Talk.tsx`), and *A new page in your album* takes a second line instead of losing its edges
- **A child who cannot read did not hear its new name** when the dice brought one, not who comes along (*Plumpo comes with you!* was only written on its ribbon), and not the last sentence of the first page (*Plumpo heard every word*). All three are said now, the great moment waits until
  its sentence is over, and a touch on the words of the page says what stands there. The ribbon stands beside the button for whoever cannot wait and not inside of it, where a screen reader would not have said it (both as in the encounter, whose reviewer saw it first)
- **On the most common phones the skins ended exactly at the edge**, five whole faces: nobody saw that there are three more, the darkest of all. A good part of the next face looks in at both ends now, on every phone from 320 to 440 points (the numbers in
  `LookPicker.tsx` were computed for all of them), and all six tabs lie side by side from 390 points on. The soft edges of a `Shelf` follow when a phone is turned or unfolded
- **On an Android phone the first meeting could end in front of an empty meadow.** Such a phone loses the size of a view that has just come when something moves in the same moment (T-274, seen twice in the real app). Tried in the browser with nobody telling any size: the
  pane of the ribbon never came, and nobody can go on without it, in no encounter either; in the first picture nobody said *Wake the light*. `meet/glass.ts`, `Lantern.tsx` and `TheKeeper.tsx` ask for their sizes now (`useSize`), and so do two that
  belong to everybody: `Shelf.tsx` (an empty card below the keeper) and `Instead` in `OnStage.tsx` (no lantern and no keeper on phones without the 3D picture)
- **With letters a third larger the first friend was 75 points small on the smallest phone**, below four lines of question. On low screens the question comes without its first sentence (`LOW` in `FirstMeeting.tsx`)
- **In the real Android app the name of the game stood in a row of brown boxes:** a phone cuts the glow of a letter at the edge of its text (seen in the pictures of the finger, T-265, 08:15 UTC). `GlowingName.tsx` gives each letter a larger box, which is all that an iPhone needs, and
  `Words.tsx` lets every text with a shadow draw over its edge on Android. Read in the sources of React Native 0.88, and seen in the app since (run 52722259932): the name glows without boxes. On an iPhone nobody has looked at it
- **With the shy friend the way back was gone while the game was played:** the Mist of its game fills the whole screen and lay over the button (hint of the builder of the games). The game lies in the free middle of `OnStage` now, as in the encounter: the way back stays bright, and
  the toys stand exactly below the friend. The test for the way back plays the shy one
- **While a child drew the first ribbon, the friend below it still hopped or turned away.** From the ribbon on it stands still and only breathes, as in the encounter (`still` in `FirstMeeting.tsx`, painted and in 3D)
- **"Hot cocoa needs a marshmallo-w."** On a phone of 320 points a long word found no room between the back button and the edge; and with letters a third larger a sentence of Nana on a phone of 360 x 640 was a list of single words, half as high as the screen. `beside.ts` decides by the real
  room now: beside the face the words may take a quarter of the height, otherwise they go below it with the whole width. A new test says every sentence of all three friends on the smallest phone in both languages: only one friend had been played there before, and most faults of the first
  meeting belonged to the two others
- **At the door of a low phone the new friend stood behind the rules:** with the 3D picture only the tip of its cap looked out on 320 x 568 (looked at for the first time at 10:49 UTC, and a common phone of 360 x 640 with its two bars is as low). The camera gives a friend a quarter of the
  screen at least, but there was less. The rules lie closer together now where there are fewer than 700 points of height (`LOW` in `Door.tsx`), and `frameOf` in `stage/on-stage.ts` gives the picture everything up to the edge where nobody talks: it had lost up to 39 points there
- **Nobody who only hears the game knew where they were:** each of the seven scenes has a heading for screen readers now (`onboarding.scene.*`)
- **On the day of an eclipse the door invited to a walk, and the first of its rules was "Eyes up"**, the worst sentence of all for that day (hint of the builder of T-039). `question.ts` knows a fourth answer, *covered*: no rules, no invitation, but the sentence of the
  safety concept with the picture of the glasses, and the way to the garden. When it is over, the door asks as always
- **A child who was awake before the globe (05:00 to 07:00) heard "The moon is up" and could only say "Good night".** `question.ts` knows them apart now: walk, late, early. And whoever touches *Let's go* in the minute in which it strikes eight hears it at the door, not after two thumbs were
  held for three heartbeats

**Seen and left as it is:** whoever closes the game in the middle of beat 3 gets a fresh look when they come back, everything else is kept. On phones up to 384 points the sixth tab of the look only peeks in, and with big buttons on 320 points the next faces are slices: both say that there is
more. While the moon covers the sun, the sky at the door without the 3D picture stays blue.

**Decided while it was built:**
- Taken by hand although T-033 is not `done`: its pieces in `src/meet/` were built at the same moment, only beat 6 needs them.
- The dice of the look always change something that can be seen, and **never roll into or out of a headscarf or a bald head**: these can have a reason that is nobody's business. Body, skin and helpers are not rolled either (task).
- The tabs of the picker show the present choice (own skin, own hair, own colour), each choice is the keeper itself with that one thing changed. So it works without reading.
- In the first question of beat 6 no feeling stands beside one that looks almost the same (shy and scared, sleepy and gloomy ...): the first answer of a small child should be right.
- The body starts with the age (4 to 6 small, 18 or older tall) as long as nobody has changed anything: a first picture that already looks like the child.
- Going back from beat 2 shows Wick awake. Nobody has to wake the light twice.
- **Rubbing without letting go counts as well** (every 120 points), because the glove shows it. A screen reader needs only one activation.
- **The unsaved keeper lives in the screen, not in the beat:** going back to the age and forward again loses nothing.
- Read-aloud goes on with "4 to 6 years", and off again when that was a mistake. For everybody else it is left as it is.
- **Phones without the 3D picture get painted places** (`Attic.tsx`, `ShelfGlobe.tsx`, `Meadow.tsx`): the welcome is the first thing they see of the game, and an empty sky is no attic. The house and the trees in the small globe of
  beat 4 are the ones that stand around the first friend in beat 6.
- Beat 5: a touch lets it jump out of the Mist, larger than its cushion; the name stays known afterwards. Nothing is chosen before the big button.
- Beat 6 says the sentences of the encounter (`encounter.*`): one place for the same words. When a face does not fit, Wick says what the body does instead of "almost".
- Beat 6 without the 3D picture uses `Painted`, `usePainted` and `COLOURS` from `src/meet/index.ts`. They began in the encounter and moved to `src/meet/` for this, the encounter takes them from there as well.
- **A gesture of a screen reader for "back" led from the welcome to the globe, without a player.** Repaired in `nav/create.ts` (T-028 had finished): nothing lies behind the welcome.
- `LookPicker` has no card of its own and uses `Shelf` and `Plate` of the UI kit, so that the wardrobe (T-045) can lay it on its panel.
- The four figures of beat 2 live in `ui/game/figures.ts` since 30 December: the two phones of a family (T-061) ask for an age or for a person with the same ones.
- **Nobody is asked about somebody who has not come yet:** the first question of beat 6 waits until the curtain of the 3D picture is open, at most 9 seconds: the stage itself opens after 8, whatever is missing (`use-curtain.ts`).
- The Mist in front of the first friend is thin (0.5): it is the first face that a small child has to read in this game. Since 30 December a real encounter asks with as much (it was 0.62, see T-033).
- **The first page takes the room that it needs.** It had to leave 150 points to the friend, so on a small phone its question was cut. The camera never gives a friend less than a quarter of the screen: now it stands above the page, or looks
  out from behind it, and the sticker shows it anyway. What is still too long runs out softly.
- Beat 1: **the whole dark reacts to a touch**, not only the lantern: a child of four does not have to aim. The sentence below the lantern is placed with the numbers of the camera (`FOOT` in `Lantern.tsx`), because the stage tells nobody
  where something stands. `CoachMark` got `below` for it.
- **The keeper in 3D has the hair that was chosen** (`stage/keeper/hair.ts`, which nobody was working on): light strands were mixed with white, so black hair was grey; the ponytail hung behind the head, where nobody sees it who looks at
  their own face; the headscarf had the colour of the hair instead of the favourite colour. `test/stage/hair.test.ts` looks after it. It waves when the curtain opens and hops when it gets something new.
- **The ways out of the welcome** (*What we remember*, *We already play*, *Before the first walk*) appeared by themselves when their screens were built, and lead back to the same place. *We already play* asks for a grown-up first, that is how T-061
  has marked its screen. The door looks at the clock again whenever it is in front again: a long text can take until the evening.
- Beat 7: the three pictures come before the question, also in the evening. The question waits until they were seen and the voice has finished, at most 9 seconds. Both answers are pictures of the same size (sofa, shoe), because a child decides here.
