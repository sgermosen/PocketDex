---
id: T-034
title: Build the eight soothing games, one for every feeling
phase: 1
tier: opus
size: L
area: app
status: taken
since: 2026-12-29 23:02
by: 2026-12-29-a
needs: [T-021]
files: [apps/mobile/src/games/* (new), apps/mobile/test/games/* (new), apps/mobile/src/features/gallery/Gallery.tsx, apps/mobile/src/features/gallery/pages/Games.tsx (new), packages/i18n/src/en/games.ts, packages/i18n/src/es/games.ts, e2e/games.spec.ts (new), e2e/support/games.ts (new), apps/mobile/src/ui/double-tap.ts (new), apps/mobile/test/ui/double-tap.test.ts (new), apps/mobile/src/fx/forget-pictures.ts (new), apps/mobile/test/ui/forget-pictures.test.ts (new), apps/mobile/src/ui/surfaces/use-size.ts (new), apps/mobile/src/fx/MistVeil.tsx, apps/mobile/src/fx/Particles.tsx, apps/mobile/src/fx/Washes.tsx]
verify: npx vitest run --project mobile test/games && npm run e2e -- games
parts: [texts/games]
---

## Goal
A grumpy Brumigo needs three deep breaths, a sleepy one wants to be rocked. Every feeling has a small game of 10 to 20 seconds that does for real what helps with this feeling. The meeting (T-033) and the welcome
(T-030) both play them, and features never import each other. So they live beside the features, in `apps/mobile/src/games/`, behind one component.

## Read first
- `packages/core/src/minigames.ts` (75 lines): which game for which mood, `MiniGameSpec`, `miniGameFor`
- `docs/UX_BLUEPRINT.md` sections 1 and 6; `docs/GAME_DESIGN.md`, the table of the eight games
- `Draw()` in `apps/mobile/src/features/gallery/pages/Effects.tsx`: a gesture with `react-native-gesture-handler`. `apps/mobile/src/ui/game/CoachMark.tsx`: the glove that shows a gesture

## What is there already
- `miniGameFor(mood, helper, rarity)` → `{ id, mood, seconds, steps, speed, tolerance }`. Steps by game: breaths and statue 2-5, heart 7-18, lanterns and copycat 3-7, bubbles 8-21, taps and swings 4-11. `speed` 0.8 (little) to 1.4,
  `tolerance` 1.5 (little, easy) to 0.6. After `seconds` a game ends with what was reached
- The core takes a score from 0 to 1 and counts at least 0.2 (`BALANCE.purify.minGameScore`), so nobody ever plays for nothing. The best score is only remembered for the celebration
- `useStageApi().cue(...)`: `{ cue: 'mistPuff' }` (a puff, and the creature hops), `{ cue: 'clip', key, clip }`, `{ cue: 'hearts', key }`. They do nothing without a 3D engine: never wait for them
- `services.audio.play(id)`; `lantern-lit` has rising steps: `{ step }`. `services.haptics.play('tick' | 'soft' | 'light')`. `MistVeil amount`, `HeartsFlow` in `src/fx`. `Rng` from `@game/core` for everything that is random
- `useTheme()`: `calm`, `bigButtons`, `leftHanded`, `readAloud`. `useInFront()` from `src/nav`. `Speaker who="wick"` says one line and reads it aloud by itself
- The gallery: a page is one entry in `PAGES` of `Gallery.tsx` and gets the part behind the slash as `first`: `nav.push('gallery', { page: 'games/big-breaths' })`

## The contract with T-033 and T-030
```tsx
export interface SoothingGameProps {
  spec: MiniGameSpec;
  /** Key of the creature on the stage, for its small answers. */
  creature: string;
  /** species.tint */
  tint: readonly [string, string];
  /** The same number gives the same game. Left out: a new one every time. */
  seed?: number;
  /** 0-1, how much is done. The Mist gets a little thinner with it. */
  onProgress?(share: number): void;
  /** Exactly once, 0-1. Afterwards the game shows nothing any more. */
  onDone(score: number): void;
}
export function SoothingGame(props: SoothingGameProps): React.ReactNode;   // src/games/SoothingGame.tsx, exported by src/games/index.ts
```
It fills its parent, lies over the 3D picture and leaves the middle third free for the creature. A new round is a new `key`. Whoever is first of you creates
both files with exactly this interface. T-033 and T-030 may need them before the first game is there: then `SoothingGame.tsx` is a stand-in, one button that calls `onDone(0.6)`, and you replace it. Afterwards
`grep -rn "onDone(0.6)" apps/mobile/src` finds nothing.

## Steps
1. **Frame** (`Frame.tsx`), the same for all: one sentence (`games.<id>.say`), a `CoachMark` until the first touch, the clock, the end. The clock starts with the first touch, at the latest after 4 s, and counts frames of at most
   100 ms each: a phone that is slow or put away costs nobody anything. It stands still while `useInFront()` is false. **No game ever shows time.** After 8 s a small *"That is enough"* (`sign-check`) ends the game with its score (`testID="game-enough"`).
   All steps done → it ends at once: 600 ms of joy (`hearts` cue, `soft` touch), then `onDone`.
2. **Models** (`models/<id>.ts`), pure, one interface for all: `begin(spec, rng, big)`, `advance(state, ms)`, `touch(state, input)`, `share(state)`, `score(state)`, `finished(state)`. The components only draw a state and send
   touches (`runOnJS: true` is fine). So a test can play a whole game in a millisecond, and `e2e` can import the same model to know what is right.
3. **Two ways to play.** `big` = `useTheme().bigButtons` or `player.profile.helper === 'little'`. It adds a way and never takes the gesture away. In calm motion things appear and disappear instead of flying.
4. **The games.** B = big buttons, C = calm motion. Numbers go into one file `numbers.ts` with these names as comments.
   - **big-breaths** (grumpy). A paper lantern around the creature grows and shrinks, word and arrow say *in* and *out*. One breath lasts `min(6.5, (seconds - 2) / steps)` s, 45 % of it in. Hold while it grows, let go while it
     shrinks. Score per breath: share of the time in which the finger does the right thing, without the first `0.4 x tolerance` s after each change; 0 when nobody held at all. `speed` does not count: nobody shall breathe faster.
     B: one touch at each change, 1 within `0.8 x tolerance` s, later 0.6. Sounds `breath-in`, `breath-out`
   - **warm-heart** (gloomy). A felt heart of 180 points in the lower half fills from below while it is rubbed; a line shows how far. One step = `300 / tolerance` points of rubbing. After 1 s without rubbing it cools by a quarter
     step per second, never below the last full quarter. Score: how full. B: every touch is a step, at most three a second. Sound `rub-warm`
   - **statue** (shy). It hides behind a `MistVeil` of 0.9 and peeks out (0.3) while the finger rests on a hand print of 110 points. One peek = `0.6 x seconds / steps` s, pause between = half of that. Moving more than `14 x tolerance`
     points or lifting: it ducks (`peek-hide`), comes back after 0.8 s, nothing is lost. Score: time peeked. B: *"Hands off and look"*, it peeks while nobody touches the glass; doing nothing is right here
   - **night-lights** (scared). `steps` paper lanterns of different shapes in an arc light up one after the other, `0.7 / speed` s each; then the child lights them in this order. Score: right at the first try. A wrong one flickers
     (`lantern-wrong`), the right one blinks, and also after 3 s of waiting. *"Show me again"* costs nothing. B: at most four lanterns, a longer row visits some twice. Sound `lantern-lit` with `step`
   - **tickle-bubbles** (silly). Bubbles rise in `3.2 / speed` s, at most five at once: round laughing ones to pop, and one in five square with a red nose, which sneezes. Score: `popped / steps`, minus 0.1 for a sneeze (it is funny,
     not wrong), at least 0. B and C: three fixed places of 110 points, a bubble stays `2.2 / speed` s; `steps` is cut to what can appear in time. Sounds `bubble-pop`, `bubble-sneeze`
   - **tippy-tap** (jumpy). A ring closes around two foot prints within `1.1 / speed` s, one hop every `seconds / (steps + 1)` s. Touch when it fits: within `0.12 x tolerance` s = 1 (`tap-great`), `0.25 x tolerance` s = 0.7
     (`tap-good`), any other touch 0.3 (`tap-soft`), none 0. A hit makes it hop (`mistPuff`). B and C: four dots fill one after the other, touch at the fourth, windows 1.6 times as wide
   - **copycat** (curious). It shows `steps` moves as arrows (`sign-up`, `sign-right`, `sign-down`, `sign-left`, each with its own sound `copy-move-1` to `copy-move-4`), `0.75 / speed` s each. Repeat them with swipes of 40 points or
     with the four arrow buttons that are always there. Score, help and *"Show me again"* as in night-lights
   - **lullaby** (sleepy). A cradle made of a moon swings with the finger. A swing = at least 110 points one way in at least `0.6 / tolerance` s; quicker ones do not count, Wick whispers *"Slowly..."*, at most every 3 s. `speed` does
     not count. Score: `swings / steps`. B: two cushions, moon and star, in turn. End: `clip: 'sleep'`, `lullaby-sway` gets quieter with every swing
5. **Texts** `games.<id>.say` and what a game needs besides, at most 60 letters, in the imperative and friendly: *"Hold while it grows. Let go while it shrinks."* Shared: `games.enough`, `games.again`, `games.slowly`.
6. **Gallery page** `games`, `whole: true`: a `Portrait look="misted"` in the middle, buttons for the eight games, the three helpers and the five rarities, `seed` 7, and the last score as text with `testID="game-score"`.
7. Build in this order and push after every game: big-breaths, warm-heart, tippy-tap, night-lights, copycat, lullaby, statue, tickle-bubbles. Until a game is there, `SoothingGame` plays big-breaths instead.

## Easy to get wrong
- No red, no cross, no "wrong", no lost points on the screen. The score is never shown to a child, only what works: more light, more bubbles popped, a wider smile
- Never by colour alone: lanterns differ in shape, bubbles in shape and face, arrows in direction and sound
- One vibration per event and at most one every 80 ms; none in warm-heart while rubbing, it would never stop
- The gesture layer must not lie over the *"That is enough"* button nor over the way out of the meeting (upper corners, 72 points)
- On a phone of 320 x 568 points seven lanterns need two rows. Nothing important below the thumb that is playing
- `onDone` in an effect may run twice in development: guard it. A game that is taken away early (somebody goes back) calls nothing

## Done when
- [x] Tests run every model over all three helpers and five rarities: perfect play = 1, no touch = 0 (except statue with B), each one ends after at most `seconds + 1` s, small mistakes cost a little and never everything
- [x] e2e plays each game once from the gallery with the mouse, normal and with big buttons, and reads a score of at least 0.8
- [x] Pictures of all eight, normal, big and calm, at 320 and 390 points in both languages, looked at: a child who cannot read knows what to do
- [x] `npm run check` is green: run 52705679083 of `ci.yml` on GitHub, commit `77f04f2`, 30 December 07:45 UTC, with everything of the games

## Seen on GitHub
Run 52655673831 (commit `be4279d`, 30 December 01:34 UTC), where nobody else needs the machine: seven games are green, also the pictures with a negative size are gone. Still red: "a game waits while something else lies over it" (`e2e/games.spec.ts:110`): "Rest a finger here" is never found (`e2e/support/games.ts:87`), four and a
half minutes.
Repaired: the test laid the settings over the game, and that screen (T-073) does not exist yet, so its "back" closed the game itself. It takes a page of the gallery now and looks whether the game is really covered. Then it
found a real fault, see *A screen that wakes up* below.
Run 52661397443 (commit `a2a0556`, 02:16 UTC) was red at the same place, but it still had the old test. All other games are green there.

## Where it stands
**Works:** all eight games can be played for real (`src/games/SoothingGame.tsx`, table `GAMES`), each of them with gestures and with big buttons. Rules in `models/` with their numbers in `numbers.ts`; layouts that a test can
measure in `breathing.ts`, `strings.ts`, `dance-floor.ts`, `nursery.ts`, `sky.ts`; what all games share in `Play.tsx`, `round.ts`, `clock.ts`, `room.ts`, `parts/`; the gallery page `games/<id>/<helper>/<rarity>`; texts in both
languages. `test/games/` plays every rule with a perfect hand, with nobody and with small mistakes, and measures the layouts on six screens (`rooms.ts`), each alone and inside of a meeting. Toys grow with the room on a tablet.
All eight were looked at on 320, 390 and 820 points, normal, big and calm, in both languages and in a real meeting, and on 30 December each of them once over the real 3D stage, in the middle of the game: the friend can be seen through the Mist
behind every toy, and only a bubble on its way up passes in front of its face.

`e2e/games.spec.ts` plays every game in the browser with a gesture, with big buttons and in calm motion, on three sizes, with the hands and the held time of `e2e/support/games.ts`. All of it was played once more on 30 December,
after the games had learned to follow the finger that plays (`parts/finger.ts`), and all eight with a gesture and everything special once more at 09:00 to 09:17 UTC, after T-274 had given the frame its new way to ask for its size (`useRoomOfGame` in `Play.tsx`).

**The real Android app has shown all eight** (run `phone-my9ohntx` of T-261, 30 December, 05:31 to 05:46 UTC, on an emulator of GitHub, pictures and log were read). No crash. Lanterns, string, moon, cradle, stars, arrows, cushions, mat, small lights, Wick,
letters, the night and the warm light are the same as in the browser. A message of the emulator covered the middle of every picture. Two things were different, and neither is a fault of a game:
- **"That is enough" was 131 points high instead of 56**, as high as Wick and the button together. Phones stretch a button that is only as wide as its word. Since 07:12 UTC the box of every toy asks them to lay out like a browser (`ui/controls/Toy.tsx`, T-099). Calculated with the
  layout engine of React Native itself (`node_modules/react-native/ReactCommon/yoga`) for exactly this place: 131 before, 56 now. The run `phone-my9uc0v9` (08:00 to 08:30 UTC) has shown it: 56 in *Tickle Bubbles* and *Lullaby*, and the friend stands where it should, since
  the camera listens (T-261). *Tippy Tap* and *Copycat* were over before the picture was taken, that emulator is slow
- **Nothing that Skia paints is there:** the felt heart, the Mist of the statue, sparks and the trail of the finger. The emulator translates the app from arm64, because the AR library exists for nothing else, and its translator does not know three functions of
  the driver ANGLE (`berberis: eglGetProcAddress("glMultiDraw...ANGLE") failed`, then `GrDirectContexts::MakeGL failed`). A real phone translates nothing. The simulator of the iPhone can show them: `npm run look -- iphone -g game`

**`npm run check` is green on GitHub** (run 52705679083, commit `77f04f2`, 07:45 UTC, all steps). After it only the effects have learned to ask for their size (see *Nobody has to tell the Mist*): run 52714221894, commit `61d415e`, 08:43 UTC, 6,122 tests passed, and
what was red there belongs to others (the console, a document, the pictures for the stores). On the tree that everybody works on it was never green as a whole, because somebody is always in the middle of a file.

**Missing:** a second pair of eyes. In calm motion the browser plays each game only to its middle: the rules are the same as in the other two ways, and the unit tests play them to the end.
Nobody has held a game in the hand on a real phone yet: whether the frames are smooth there and how the touches feel is not known.

**Next step:** somebody else plays all eight from the gallery (`games/<id>/<helper>/<rarity>`), best on an old phone, and looks at the pictures of the iPhone (`npm run look -- iphone -g "game-warm-heart|game-statue|game-tippy-tap|game-copycat"`, then the
other four).

### The second pair of eyes (30 December, from 08:30 UTC)
Plays all eight in a real meeting, in the ways of the task and at the worst moments. Repaired so far, each with a test:
- **tickle-bubbles with big buttons:** the glove pointed at the bubble with a cold for a sixth of the time, and jumped with every bubble. It points at one that laughs, for the whole life of this bubble (`asks` in the model)
- **One touch in the hand every 80 ms at most** (`parts/nudge.ts`): the last step and the joy came in the same moment in seven games, and two fingers in the bubbles as well
- **Nothing flies or dances behind "That is enough"** (`HEAD` in `room.ts`): a finger that chased a bubble there ended the game, and the arrow that dances up could not be seen on the smallest phone
- **A window that changes in the middle of a game** gave lanterns and cradle a size below nothing for one picture: hands always keep 144 points (`roomOf`)
- **big-breaths with the largest letters:** the word on the lantern was a dot on a phone, its line was higher than its tag (`WORD` in `breathing.ts`)
- **lullaby read aloud:** whoever rocked too fast heard only halves of sentences, one every three seconds. Now Wick says the same in two ways, in turn, at most every five seconds and never into his first sentence
- **The end without a score fades** (phase `fades`, a quarter of a second). Night and Mist went out like a lamp when nobody had played
- **With large letters on a narrow phone "That is enough" lies beside Wick's face.** Below his words it hid the lantern of the breaths nearly completely on 320 points. The games know how far down his words reach (`head` in `room.ts`, from the letters of the phone), so bubbles, arrows and the shy eyes stay below them
- **night-lights:** wrong lanterns flash twice in one second at most, all of them together (`ROW.flashes`), and the right one blinks once. A wild hand saw six flashes a second on one lantern and more on several, and the safety concept allows three. Filmed in the browser: with six touches a second no place of the screen has more than three, in all eight games
- **With a switch or a screen reader** the feet hop and the pads go down as well. Before only the rules knew that something had happened

### Decisions
- **One clock for the picture and for the rules.** It runs on the UI thread, counts frames of at most 100 ms and tells the same milliseconds to the model. What moves is drawn as a function of this clock
  (`breathAt`, `ringAt` are worklets that model and picture share), so the ring that a child sees is exactly the ring that is judged, on a slow phone, too. React only renders when something happens, never per frame
- **big-breaths, B:** a touch up to 0.35 s before the change belongs to the change. Whoever sees it coming is not late, but a whole phase wrong otherwise. The better of the two ways to play counts, for each breath
- **warm-heart:** at most 1.5 steps a second count, rubbed or touched (the plan said three touches). With three a second the heart of a little helper was full after 2 seconds: no time to wake up, and wild hands won
- **lullaby:** a swing takes `0.8 / tolerance` s instead of 0.6, and a cushion can be touched once a second. With 0.6 the whole lullaby of a little helper lasted 1.7 s. A swing counts as soon as it is long and slow enough,
  while the finger is still moving, so the cradle answers at once
- **statue:** after ducking the same peek goes on where it stopped. With hands off (B) a touch makes it duck, but a finger that then rests still is forgiven: a hand that holds the phone must not end the game
- **tippy-tap:** while it is in the air (0.35 s) it cannot hop again, and of several touches at one ring the best one counts. A touch without any ring is a hop for fun and costs nothing
- **night-lights, B:** never the same lantern twice in a row, nobody could see that it was two. **copycat:** never three times the same move
- **Show me again** takes no time from the game and shows only what is left
- **tickle-bubbles:** exactly one of every five has a cold, never the first of them: so no game begins with a sneeze and no two come in a row
- **The joy at the end** is timed by the same ticks and only comes when something has worked (score above 0). There is no timer anywhere, so a game that is taken away early calls nothing
- **A small light for every step** is lit as soon as the step was worth anything. How bright would show the score, and that is never shown
- **big-breaths:** arrow and word hang on the lantern, not on the pad: a thumb covers the pad. **"That is enough"** sits under Wick's bubble on the side of the thumb, far away from everything that is played with
- **warm-heart:** the level line climbs faster at first than the warmth (the tip of a heart is thin), otherwise the first five seconds of rubbing showed nothing
- **tippy-tap and tickle-bubbles** play their big-button way in calm motion as well (`calmIsBig`): nothing closes in and nothing flies. Normal, big and calm of the other six differ only in what moves
- **tippy-tap:** the small lights are sewn on the mat. Around it they were a second ring next to the rope that closes
- **night-lights and copycat:** Wick says two short sentences, each in its moment: "Watch..." and then "Now you!". The eye at the bottom, which says "look", becomes the button "Show me again". A touch while something is
  shown means nothing and keeps the glove; the glove points at the first right one when it is the child's turn
- **night-lights:** a lantern that is dark sleeps, one that is lit laughs, so the light is never told by colour alone. Its bell is its place on the string, rising from left to right: ears can remember the row, too. With big
  buttons a longer row than four gets its own small lights around the button, because four lanterns cannot show how many are left
- **copycat:** creatures have no movement to the left or right, so four plush arrows dance around the creature, and the button of the same direction goes down by itself. A wrong move only says "not now"
  (`ui-soft-no`) and the right one begins to shine. "Show me again" lies on the side away from the thumb that plays
- **lullaby:** the cradle hangs from the cord of the small stars, one of them lights up for every swing, and the evening gets darker. The song plays with every second swing only and gets quieter: every swing was too much
- **statue:** two shy eyes blink in the Mist while it hides, so nobody thinks that the picture is broken, and it waves at each peek. With big buttons an eye lies where the hand print was, and no glove comes: doing nothing is right
- **tickle-bubbles:** the first bubble laughs already, it hovers and waits for a finger; before that the picture was empty for up to four seconds. A finger only has to come near (two thirds of a bubble), and when two are near it means
  the nearest. Every bubble that pops sounds a little higher than the one before
- **Screen readers** get the main toy of every game as one button with `activate` (`parts/Handle.tsx`); what is held with a finger is a switch that says whether it is held. There is no way to detect a reader in the browser, so this is
  always there and nothing else changes
- **warm-heart:** the golden dust has a canvas only as high as it needs. Every canvas as large as the screen costs a weak phone, and the Mist is one already
- **The gallery page** starts `games/<id>` at once, over the real scene of a meeting; mood, helper and rarity can be chosen after the first round
- **The room knows the window.** The upper corners belong to the way out of the meeting (72 points), and they are counted from the edge of the window: in the meeting the game begins below the header, and counted twice they pushed
  Wick 80 points down on the smallest phone. The night, the evening and the Mist cover the whole window and not only the place of the game, so there is no hard edge; the header of the meeting lies above them (`OnStage`)
- **Nothing is measured on its way.** A screen glides in from 20 points below. Measured during that time everything lay 20 points too high, so a game waits with its clock until the screen stands still (`useArrived()` in `src/nav`),
  at most 1.2 seconds: nobody may ever sit in front of an empty picture because a message got lost
- **Tablets:** toys grow up to 1.8 times (measure: 390 x 690 points), the friend up to 300 points. Lanterns hang on two strings as soon as that makes them a quarter larger. Wick's bubble only grows as far as the UI kit has letters for it
- **copycat on narrow phones:** the pad moves towards the thumb that plays, so "Show me again" has air on the other side. On the lowest screens the row of small squares reaches a little into the place of the friend, never under the pad
- **copycat:** the arrow that dances up stays below two lines of Wick (`WORDS`), on the smallest phone it danced behind his bubble
- **copycat:** the shadow of the dancing arrow is drawn (`ARROW_SHADES`). `filter: drop-shadow` was the only one in the app: the iPhone does not draw it, Android only from version 12 on, and there it costs a layer for every frame
- **tippy-tap:** the mat lies a fifth of its width above the edge, so the golden ring can be seen as a whole before it fits and not only its upper half
- **big-breaths:** where the room is low the word lies on the paper of the lantern instead of hanging below it, and the light flows behind the word
- **Calm motion:** feet lift only a quarter, and what bursts lights up and fades instead of flying
- **A sentence of Wick has at most two lines** on 320 points, in both languages, and no last word stands alone
- **statue** hides behind a Mist of 1 instead of 0.9: with less the edge of the painted friend shone through, and the two eyes promise that nobody can be seen
- **The glove is seen with its whole hand** (`glove.ts`): at the lower edge its finger points up to a quarter of its size higher, which is still at the same thing. The edge of the screen cut its wrist off in three games
- **The finger that plays, not the first one** (`fingers.ts`, `parts/finger.ts`): a pan only tells when the first finger comes down. Whoever taps with two thumbs in turn, or holds the phone with a thumb on the glass, touched
  in vain. A mouse in the browser never shows that. Where things are touched, every finger that comes down counts. Where something is held or moved, the one nearest to it plays, and a thumb that brushes the edge takes nothing out of
  the hand. It is a manual gesture that never becomes active, as for the ribbons of the meeting: an active one switches off all ordinary buttons on Android as long as the finger rests (read in the library, not tried on a phone)
- **copycat and lullaby:** the glass lies above the arrows and cushions and finds them as it finds the lanterns. So a swipe can begin on the arrows, where the thumb lies anyway (the button swallowed it), and two thumbs can press in
  turn, which ordinary buttons cannot. An arrow counts when the finger leaves it without a swipe, a cushion at once. The buttons are still there for screen readers and keys
- **What a screen reader needs lies below the glass, never with `pointerEvents="none"`.** Android passes nothing on to such a view, not even the finger that looks for something to be read out (`dispatchGenericMotionEvent` in
  `ReactViewGroup.kt`), so a blind child would only have found the toys by swiping through all of them
- **`doubleTap` in the UI kit.** The iPhone tells the double tap of a screen reader as `onAccessibilityTap` and never as the action `activate` (`accessibilityActivate` in `RCTViewComponentView.mm`), so nobody could have laid the hand down
  on the pad of the breaths or on the statue. The games, `meet/HoldButton.tsx` and `meet/Board.tsx` use it now. Read in the source of React Native, not tried with a voice.
  Four places outside of the games still tell it to one of the two systems only, and somebody has each of these files in work: `ui/game/ThumbPad.tsx:148`, `features/friends/Parcel.tsx:99` and `features/photo/Window.tsx:302` (an iPhone hears nothing),
  `ui/surfaces/Sheet.tsx:111` (Android hears nothing). Each is one line, `{...doubleTap(what it does)}`; `test/ui/gestures.test.ts` then has to look for that word
- **tickle-bubbles:** a finger that slides from one bubble to the next pops what laughs, as small hands do. The one with a cold is spared then: only a finger that comes down on it means it
- **night-lights:** a lantern that is lit flickers when it is touched once more, and then it shines on. It went dark, although it still counted
- **lullaby:** the glove takes hold of the moon itself, not of the air beside it
- **A screen that wakes up drew a picture that was thrown away.** When something lies over a screen, it sleeps (React's `Activity`), and Skia deletes the pictures of its canvases. In the browser Skia then draws the old one once more, and
  the whole screen stumbled. It was found by "a game waits while something else lies over it", but it concerned every screen with Mist or stars on it. `src/fx/forget-pictures.ts`, called in `boot.ts`, lets each canvas forget its
  picture when it falls asleep: one place for all canvases, also for those that are still to come. On phones
  the picture belongs to the view and stays with it (`Container.native.ts` of Skia; read, not tried on a phone)
- **Nobody has to tell the Mist how large it is.** On Android the report of a size gets lost when something moves in the same moment (T-274, seen twice in the real app). Tried in the browser with nobody telling anything: all eight games lie right, because a game
  asks for its room (`measureInWindow` in `Play.tsx`), but the statue stood in the open with two painted eyes on it: its Mist was waiting. `useSize` in the UI kit asks, and `src/fx` uses it, so hearts and puffs come as well. `e2e/games.spec.ts` has a test
  for it. T-274 does the same for all other screens and has the hook now
- **The browser test holds the time.** The games count drawn frames, and a busy computer draws few of them, so a hand that plays in real time would sometimes fail. `holdTime` stops the clock of the page, `pass` lets it run in exact
  portions, and the real mouse plays in between. The hands watch what is shown (`game-shows-<n>`) and repeat it like a child, so they also work in a real meeting, where nobody knows the seed

**Seen from outside** (2026-12-29-a, T-099, 09:22 UTC): **with the largest letters the word on the lantern of `big-breaths` is a dot on a phone.** `games/toys/BigBreaths.tsx:156`, *Breathe in* and *Breathe out*: its line grows to 23 × 1.7 = 39 points, its tag stays 42 high (`TAG`) and has room for 37. A phone makes a text with `lines={1}` smaller until it
fits, also into its height, but a line with a `lineHeight` never gets lower, so its letters end at 4 points (T-104, last remarks). It begins at 1.6 times the usual letters. `maxFontSizeMultiplier={1.5}` on that `<Words>` is enough (34.5 points), or let the tag grow with it.

**Seen from outside** (2026-12-29-a, second pair of eyes for T-030, 09:36 UTC), about `Play.tsx`: **when a phone is folded or turned in the middle of the lullaby, the cradle has a negative size for one picture** (-56 from 844 to 568 points, -346 from a tablet), and the browser complains
(`<svg> attribute width: A negative value is not valid`), so every test that folds a phone there is red. `useRoomOfGame` calculates with the new window at once, but with its own old size until it has measured again, and `hands.bottom` lies above `hands.top` then. It helps to
keep the window that was there when it was measured: `setSize({ origin, width, height, window })`. Proven with `nursery(4, roomOf(...))` and in the browser with the welcome and `snoozle`, whose pictures are taken in three sizes.
Your hint about `FirstMeeting.tsx` was right and is repaired: the game lies in the free middle of `OnStage` now, and the test for the way back plays it with the shy one.
