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
- [x] `npm run check` is green: run 52737370700 of `ci.yml` on GitHub, commit `1be7dde`, 30 December 11:08 UTC, 6,532 tests

## Where it stands
All eight games are built, and somebody who had not built them has played them. A meeting (T-033) and the welcome (T-030) play them, and the gallery opens each of them: `games/<id>/<helper>/<rarity>`.

**Where to look.** `SoothingGame.tsx` has the table of all eight. `Play.tsx`, `round.ts`, `clock.ts` and `parts/` are what they share. Rules are in `models/`, all numbers in `numbers.ts`, layouts that a test can measure in `room.ts`, `breathing.ts`, `strings.ts`, `dance-floor.ts`, `nursery.ts` and `sky.ts`, and `toys/` only draws.
`test/games/` plays every rule with a perfect hand, with nobody and with small mistakes, and measures the layouts on six screens. `e2e/games.spec.ts` plays all of them in the browser, where time only passes when the test says so (`e2e/support/games.ts`): a busy computer draws few pictures, and a hand in real time would sometimes fail.

**Decided, and why.** What concerns one line of code stands beside it. The long list, with every small thing: `git show 7e96167:tasks/T-034-build-the-eight-soothing-games.md`
- **One clock for the picture and for the rules.** It runs on the UI thread, a frame counts 100 ms at most, and whatever moves is a function of it: the ring that a child sees is the ring that is judged, on a slow phone, too. There is no timer, so a game that is taken away calls nothing
- **Slower than planned.** *Warm Heart*: 1.5 steps a second at most, with three it was full after two seconds and wild hands won. *Lullaby*: a swing takes 0.8 s instead of 0.6. *Big Breaths* with big buttons: a touch shortly before the change belongs to the change, because whoever sees it coming is not late
- **Calm motion** plays *Tippy Tap* and *Tickle Bubbles* like with big buttons (`calmIsBig`): nothing closes in and nothing flies. The other six differ only in what moves
- **The score is never shown.** A small light is lit for every step that was worth anything, hearts come when something has worked, and otherwise the game only fades. *Show me again* costs no time
- **The finger that plays, not the first one** (`fingers.ts`, `parts/finger.ts`): people tap with two thumbs in turn, or hold the phone with one on the glass. The gesture never becomes active, because Android switches off all ordinary buttons as long as an active one lasts
- **For a screen reader** every toy is one button below the glass (`parts/Handle.tsx`), never inside of `pointerEvents="none"`: Android passes nothing on to such a view. The double tap goes through `doubleTap()` of the UI kit, because the two systems tell it differently. *Tippy Tap* counts aloud for it as with big buttons (`readerIsBig`), because
  nobody can hear a ring; the other seven can be heard as they are. The phone answers late whether a reader is on, so it is asked when the app starts (`parts/reader.ts`)
- **The room is asked for, not told,** and only when the screen stands still (`useRoomOfGame`): on Android the report of a size gets lost when something moves (T-274). The upper corners belong to the way out. Night and Mist cover the whole window, so they have no edge
- **What Wick says, "That is enough" and the toys have their own places** (`head` in `room.ts`, from the size of the letters): a finger that chased a bubble behind the button ended the game. With large letters on a narrow phone the button lies beside his face, below his words it hid nearly the whole lantern
- **Gentle for eyes, hands and ears:** all lanterns together never flash more than three times in a second (`ROW.flashes`, [safety concept](../docs/legal/SAFETY_CONCEPT.md)), the hand feels one touch every 80 ms at most (`parts/nudge.ts`), and Wick ends every sentence (`LULLABY.whispers`)
- **Canvases that fall asleep forget their picture** (`src/fx/forget-pictures.ts`): a screen that woke up drew one that was thrown away, and stumbled. That helps every screen with Mist on it

**The second pair of eyes** (30 December, 08:30 to 12:10 UTC) played all eight in real meetings: as a little helper, left-handed, in calm motion with big buttons, with letters from 1.15 to 2 times, read aloud, on 320, 360, 390 and 820 points, folded, square and lying, in both languages, and once each over the real 3D stage. In the gallery it played calm motion to the end as well. The
app was closed in the middle, somebody walked on, said *Later* and came back, touched everything twice, and played without network over midnight and while the globe fell asleep: all of this was well. Repaired, each with a test:
- the glove pointed at the bubble with a cold for a sixth of the time; the last step and the joy were two touches in the hand at once; bubbles and the arrow that dances up went behind "That is enough"
- lanterns and cradle had a size below nothing for one picture when a window changed; the word on the lantern was a dot on phones with the largest letters; night and Mist went out like a lamp when nobody had played
- whoever rocked too fast heard only halves of sentences; a wild hand saw six flashes a second. Filmed since then with six touches a second: no place of the screen has more than three, in all eight games
- with a switch or a screen reader the feet did not hop and the pads did not go down, only the rules knew about it; and the ring of *Tippy Tap* closed in silence. The hands of the tests know the double tap now, and win all eight with it alone

Seen over the real stage: at the end of `wave` the shy one has no face for one picture. That comes from the models, and T-233 has the cure.

**In the real Android app** all eight were seen on an emulator (T-261, 30 December, before these repairs): the same as in the browser, without what Skia paints (the felt heart, the Mist of the statue, sparks). That emulator cannot draw it as long as the 3D picture is there. **Without the 3D picture it can (2026-12-30-a, 11:48 UTC, `phone-mya21htv`):** the felt heart with its frost, the Mist over everything, bubbles, paws, lanterns and the rings, seven of the eight games as in the browser. `npm run look -- phone -g "without 3D: game-"` shows
them again; the lullaby is still missing, because that emulator ended by itself before it.

**Checks.** The verify command is green, in parts because the machine is shared: 609 unit tests of the games and all 46 tests of `e2e/games.spec.ts`, and with them the welcome with the largest letters and three meetings of `e2e/encounter.spec.ts`. The green `npm run check` above has all of it.

**Not known yet:** nobody has held a game in the hand on a real phone (V6, H6 and H7 of the sheet in `apps/mobile/README.md`), heard it with a real screen reader (H8) or seen it in the iPhone app (`npm run look -- iphone -g "game-warm-heart|game-statue|game-tippy-tap|game-copycat"`, then the other four). Four places outside of the games
still tell the double tap to one of the two systems only: T-278 has them.
