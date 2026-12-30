---
id: T-104
title: Let a machine try every screen as five different people, and repair what they cannot do
phase: 2
tier: sonnet
size: L
area: app
status: taken
since: 2026-12-30 05:08
by: 2026-12-30-a
needs: []
files: [e2e/everybody.spec.ts (new), e2e/support/everybody.ts (new), e2e/support/game.ts, e2e/support/friendly.ts, apps/mobile/src/ui/text/letters.ts (new), apps/mobile/src/ui/text/letters.native.ts (new), apps/mobile/src/ui/text/Words.tsx, apps/mobile/src/ui/surfaces/Row.tsx, apps/mobile/src/ui/surfaces/ScrollWindow.tsx, apps/mobile/src/ui/surfaces/LongList.tsx, apps/mobile/src/ui/surfaces/same-place.ts (new), apps/mobile/src/ui/surfaces/use-same-place.ts (new), apps/mobile/src/ui/game/Goal.tsx, apps/mobile/src/stage/use-quality.ts, apps/mobile/src/debug/controls.ts, apps/mobile/test/ui/flashes.test.ts (new), docs/guides/ADD_A_SCREEN.md, docs/legal/RELEASE_CHECKLIST.md, e2e/support/quick-finger.ts (new), apps/mobile/src/ui/text/torn.ts (new), apps/mobile/src/ui/text/whole.ts (new), apps/mobile/src/ui/text/whole.native.ts (new), apps/mobile/src/ui/text/crowded.ts (new), apps/mobile/src/ui/text/SpokenTitle.tsx (new), apps/mobile/test/ui/gestures.test.ts (new), apps/mobile/test/ui/torn.test.ts (new), apps/mobile/test/ui/same-place.test.ts (new), apps/mobile/src/ui/text/shrink.ts, apps/mobile/src/ui/surfaces/Swiper.tsx, apps/mobile/src/ui/surfaces/Sheet.tsx, apps/mobile/src/ui/game/Speaker.tsx, apps/mobile/src/ui/game/ReadOn.tsx, apps/mobile/src/ui/game/ThumbPad.tsx, apps/mobile/src/ui/game/LookPicker.tsx, apps/mobile/src/ui/controls/Button.tsx, apps/mobile/src/nav/ShellBars.tsx, apps/mobile/src/stage/OnStage.tsx, apps/mobile/src/features/match/TeamTable.tsx, apps/mobile/src/features/creature/Treats.tsx, apps/mobile/src/features/outing/GoodNight.tsx, apps/mobile/src/features/outing/Handshake.tsx, apps/mobile/src/features/album/AlbumScreen.tsx, apps/mobile/src/features/quests/QuestsScreen.tsx, apps/mobile/src/features/wardrobe/WardrobeScreen.tsx]
verify: npx vitest run --project mobile ui stage && npm run e2e -- everybody
parts: []
---

## Goal
`docs/UX_BLUEPRINT.md` 1.8 promises: every flow works in calm mode, with big buttons, with the left hand, with large text and without colours. The kit is built for it, but nobody has ever seen a screen with large letters, because browsers ignore the text size of the phone, and only one screen offers buttons instead of its gesture. This task makes the promise visible: one test opens **every registered screen** as five different people. New screens are part of it by themselves.

## Read first
- `docs/guides/ADD_A_SCREEN.md` 10, 11, 15; `docs/UX_BLUEPRINT.md` 1; `docs/legal/SAFETY_CONCEPT.md`, "Everybody can play"
- `e2e/support/game.ts` (`open`, `picture`), `e2e/support/friendly.ts` (`complaints`)
- `apps/mobile/src/ui/theme/theme.tsx`, `ui/text/Words.tsx`, `ui/text/shrink.ts` with its twin `shrink.native.ts` (a file for browsers, a file for phones: the pattern for step 2)

## What is there already
- `complaints(page)` runs with every `game.picture`: a control without a name, smaller than 44 points, on top of another one, out of the screen; a text that is cut, unfinished or smaller than 11.5
- `useTheme()` → `calm` (also when the **phone** asks for less motion), `leftHanded`, `bigButtons`, `readAloud`. Switches: `g.stores.device.getState().change({ calmMotion: true, bigButtons: true, leftHanded: true })`
- `useCalm()` in `apps/mobile/src/stage/use-quality.ts` for the 3D side, and `useQuality()` with it: the switch of the game or the wish of the phone (step 1, repaired with T-073 on 30 December 2026, because the settings say *Your phone asks for this.*)
- `Words` gives `maxFontSizeMultiplier={TYPE[kind].grow}` (1.15 for numbers up to 1.7 for reading text). `Row.tsx` reads `fontScale` itself
- `TOUCH` = 56 and `TOUCH_BIG` = 72 in `ui/theme/tokens.ts`; the look-over has a number of its own, 44
- `apps/mobile/test/ui/colours.test.ts`: every pair of ink and surface has a contrast of at least 4.5. `nav/Layer.tsx` moves the reader of the screen to the first heading
- Playwright 1.63: `page.emulateMedia({ reducedMotion: 'reduce' })`, `locator.ariaSnapshot()`, and with `context.newCDPSession(page)` the command `Emulation.setEmulatedVisionDeficiency { type: 'achromatopsia' }`

## Steps
1. **Calm is calm:** done, see above.
2. **Large letters in a browser.** `letters.ts`: `useLetterScale()` and `enlarged(size, grow, scale)`; on a phone the first returns `useWindowDimensions().fontScale` and the second returns `size` unchanged, because the system enlarges by itself. In the browser the value comes from a small store that `g.letters(2)` sets, and `Words` enlarges `fontSize` and `lineHeight` up to `grow`, before `useShrink`. `Row.tsx` uses the same hook.
   `game.open({ letters: 2 })`.
3. **One number for a thumb:** `THUMB` of the look-over is `TOUCH` from `tokens.ts` for screens of children, and 48 for screens with `grownUp` in their `ScreenDef`. What fails becomes bigger. A control may stay smaller only when the same thing can be done with a big one beside it: `fine` with that reason.
4. **`everybody.ts`**: `Record<ScreenId, …>` with the parameters or a small preparation for each screen (`species` needs an id, `creature` a friend, `campfire` a walk). The type makes sure that nobody forgets a screen; one that is not registered yet is skipped and named in the output. The gallery is left out.
5. **`everybody.spec.ts`**: one start of the app per person, then all screens one after the other:

   | Person | Set | The machine says no when |
   |---|---|---|
   | Large letters | `letters: 2`, size `small`, both languages | `complaints`, a word is torn apart, or the big next step cannot be reached by scrolling |
   | Calm | the switch, once more with `emulateMedia` | two pictures with two seconds between them differ (without the 3D picture; what may move stands in a list with its reason) |
   | One hand, the left, big buttons | both switches, size `wide` | `complaints`; a screen with a gesture (`Fingers`, `ThumbPad`, ribbon, mini games) has no button that does the same |
   | Ears only | `ariaSnapshot()` of the screen, saved as text beside the pictures | the first heading is missing, two controls in a row have the same name, a picture without a name lies between them |
   | Eyes without colours | `achromatopsia` | never: the picture is for people |
   | A quick finger | every button is touched twice, 120 ms apart, at the same place | the second touch has closed or answered what had just come |
   | And a phone that is folded while they play | new sizes `square` 840 × 840, `book` 840 × 1120 (3 : 4), `closed` 400 × 640 (10 : 16) in `SIZES`; `setViewportSize` from `closed` to `book` and back | `complaints` in any of the three; afterwards another screen is on top, a typed text or the place in a list is gone. From August 2027 Google takes no new version of a game that loses something here (`docs/ROADMAP.md` 5) |

   A torn word is easy to find: a `Range` around each word of each text, and `getClientRects()` with more than one `top`. A hyphen and an address may break. Known already: the names below rewards (`Rewards named` in
   `apps/mobile/src/ui/game/Goal.tsx`, 96 points wide) become *Quiltimot-h* and *Mantaripos-a* from letters of 1.3 on. `rowIn` in `ui/game/people-row.ts` shows a way: fewer in a row, and more room for each.
   Two touches: `ui/surfaces/FirstMoments.tsx` catches the first 0.4 seconds of every question and of every screen that comes to the front (`e2e/shell.spec.ts` and `e2e/outside.spec.ts` try it). What the machine has to find is the
   rest: a button that moves into the place of another one on the same page, for example the next step of a form.
6. **Look and listen yourself.** Read each text of "ears only" aloud, line by line, and ask: would I know where I am, what I can do, and what has just happened? Look at each grey picture and ask: which card is chosen, which soft spot is right, what is locked? Repair the kit in `ui/`, and screens that nobody has taken. For a screen of a task that is in work write one line into its *Where it stands*.
7. **3D in calm mode:** go through `stage/scenes/*`, `stage/camera/rig.ts` and `stage/effects/*`. Calm means: the camera cuts or glides slowly, nothing shakes, nothing flies at the face, particles are few. A creature still breathes and still does its trick, slowly; a dead picture is not calm.
8. **Never more than three flashes in a second.** `flashes.test.ts` reads all `withRepeat` in `apps/mobile/src`: a full cycle under 334 ms needs a line in a small list with the reason (the only one today: the bobbing of a speaker in `CharacterPortrait.tsx` is a movement, not a light). Look at `fx/Celebrations.tsx`, `fx/Washes.tsx`, `stage/effects/*` by hand: a large bright area may come and go once.
9. **Guide and checklist.** ADD_A_SCREEN 15: a new screen gets its line in `everybody.ts`, and `npm run e2e -- everybody -g "<screen>"` shows it as five people. RELEASE_CHECKLIST 9.10: what a machine has done, what a person still does (a real phone with its own large text and its own screen reader, see the sheet in `apps/mobile/README.md`, T-099).

**Seen by the second pair of eyes of T-064 (30 December):** `ui/controls/Toy.tsx`, `ui/surfaces/Card.tsx`, `ui/surfaces/Row.tsx`, `ui/game/Badges.tsx` and `ui/game/ThumbPad.tsx` say "chosen" and "resting" only through `accessibilityState`. A phone reads that, the browser version of React Native ignores it, so step 5 "Ears only" would hear
no difference. `Toggle`, `Segmented`, `TabBar` and `LookPicker` show how it is done: `aria-checked`, `aria-selected`, `aria-disabled` work on both.

**Seen from outside** (2026-12-29-a, 30 December, lane "settings"), three things in the kit:
1. (Settled since `Words` gives back what it has grown, until the longest word fits: *Colaboradores* and *OpenStreetMap* stay whole on the page `credits` with letters of 1.7 on 320 points.)
2. **On a real iPhone every word in Baloo sits too high**: titles 4.8 points, buttons, headings and numbers 3 to 3.4, `display` 8.5. Measured in `.shots/iphone/screen-settings.png` against Android: the feet of the letters in the ribbon lie 0.7 points below its middle there and 5.3 points on Android. The reason: Baloo 2 needs 1.602 of its size (`hhea` 1078/-524),
   all our lines are lower, and React Native centres only lines that are higher than their letters (`RCTAttributedTextUtils.mm`, early `return` in `RCTApplyBaselineOffsetForRange`; its switch `enableIOSCompressedTextFrameAdjustment` is off). The accent of *Á* loses its top as well, because nothing is drawn outside of the box. Nunito (1.364) is right.
   A repair in `Words.tsx`, only for `Platform.OS === 'ios'`: `const lift = (1.602 * fontSize - lineHeight) / 2 * asked`, and when it is larger than 0 the style `{ paddingTop: 2 * lift, marginTop: -lift, marginBottom: -lift }`: the box stays as high as before for everybody around it, the letters move down by `lift`, and the accent gets its room. A margin that the caller gives has to be added, not replaced
3. Slanted words stand upright on a real iPhone (*For the grown-up who reads along* on the page for children, 07:10 UTC): only the upright letters of Nunito are loaded, and iOS does not slant them by itself. No meaning is lost. Whoever wants it: `@expo-google-fonts/nunito/600SemiBold_Italic` in `ui/theme/type.ts`, and its name instead of
   `fontStyle` in `ui/text/LegalLine.tsx`.

**Seen from outside** (2026-12-29-a, T-071): `npm run e2e -- everybody -g garden` still visits **every** screen. Playwright 1.63 gives a test `config.grep = /.*/`, whatever stands on the command line, so `wanted` in `everybody.spec.ts` never leaves one out (seen with `-g placeGlobe`: the first person needed two minutes, and the wardrobe was named).
What works, tried in a small folder: `e2e/playwright.config.ts` still knows the command line and writes the words after `-g` into `process.env.E2E_ASKED ??= …`; the programs that play the tests inherit it, and `wanted` asks there.

**Seen from outside** (2026-12-29-a, whoever looked over T-028, 07:16 UTC), only in the browser: in a row a text is never narrower there than its longest word, because React Native for the web gives `min-width: 0` to `View` but not to `Text`. So with letters of 2.0 on 320 points
*lantern* sticks out of its pocket in the bag when two pockets share a row (`.shots/shell/a-long-note-large-letters.en.png`), and `tearsIn` finds nothing torn. A phone makes the word smaller. `minWidth: 0` for the web in `Words.tsx` would make all of them alike; `Toasts.tsx`, `Tag.tsx` and the `Legal*` files each say it for themselves today.

**Seen from outside** (2026-12-29-a, T-053): after a fold a list that is led by `useGuide` is pulled back, until a finger has scrolled it once. `ui/surfaces/same-place.ts` stays `folded` for as long as nobody scrolls. When something in the list gets higher minutes later (another card opens on the
poster of a festival, a present was collected on the board of quests), `look` answers with the old place and begins its 500 ms anew, and in these 500 ms every step of `guide.show()` is taken back. Tried with `createSamePlace` alone: fold at 1 s, 40 points more at 11 s, then `look(20)`, `look(60)`, `look(120)`
all answer 0. A change of the length alone, long after the fold (same width, more than `HANDS_BUSY_MS` since the last change), could end `folded`; or `useGuide` says that it leads. Until then `useGuide` helps itself (since 07:42 UTC): it looks once more after 0.65 s and leads again when the list is still where it was.

## Easy to get wrong
- Letters of the phone up to 200 % are normal in families with grandparents. A text that is cut is worse than a page that scrolls. Never lower `grow` to make a test green
- "Big buttons" means **without a gesture**, not only bigger: hold, draw, swipe and rhythm have a way with single touches. In a duet both people may touch one after the other
- A child who cannot read depends on pictures **and** on the voice. A name for the screen reader is a sentence for people (*"Hot cocoa, a charm of warmth"*), never the name of a file
- No separate "mode for the disabled", no question why somebody needs a switch, and nothing of it leaves the phone: `DeviceSettings` stay on the device, only gentle mode is a rule of the family
- We claim nothing in a store before people who need it have tried it (`docs/store/README.md`, accessibility labels): that is part of T-004 and T-116
- The whole spec must stay under six minutes, it runs with every push

## Done when
- [ ] `npm run e2e -- everybody` is green for every registered screen, and forgetting a screen in `everybody.ts` does not compile
- [ ] The pictures of large letters in both languages, the grey ones and the texts for the ears were gone through one by one; the journal says what was repaired
- [ ] With "reduce motion" switched on in the phone (`emulateMedia`), the 3D stage is as calm as with the switch of the game
- [ ] The guide and the checklist say how it works, `npm run check` is green

## Where it stands
**Built and repaired, 30 December. A second pair of eyes may look now.**

**Works**
- `e2e/support/everybody.ts` knows every screen with its parameters (a new `ScreenId` without a line does not compile), `e2e/everybody.spec.ts` has the persons: large letters (en, es), calm (switch, phone), one hand, ears only, without
  colours, a quick finger in four parts, a folded phone. `npm run e2e -- everybody -g garden` shows one screen as all of them, `-g "ears only"` one of them everywhere. Pictures and ear texts: `.shots/everybody/`
- Each test is one start of the app, one to three minutes here: about twenty minutes one after the other, so the twelve machines of `ci.yml` share them. That is more than the six minutes that the task wanted; the quick finger alone needs eight minutes
- `g.letters(2)` makes **all** letters of the browser larger, because `ui/text/letters.ts` changes what `useWindowDimensions().fontScale` says
- `flashes.test.ts` reads every `withRepeat`, `gestures.test.ts` asks for the way without a gesture of every file that listens to one, `torn.test.ts` and `same-place.test.ts` check what is new in the kit
- What was repaired stands in the journal, page 2026-12-30-a. All pictures of large letters, the grey ones and the ear texts were gone through; the 3D stage was read in calm mode (scenes, rig, effects)
- `WAITS` in `everybody.spec.ts` is empty: what was found in screens that others were building is repaired. A new screen that is not ready yet gets its line there, with the number of its task

**Missing**
- In calm mode the camera still glides and a creature still hops as quickly as without it, in `stage/scenes/use-shot.ts` and `stage/actors/Body.tsx`: the wish stands in T-042, whose files they are
- (09:06 UTC, `phone-my9wfq53`) *settings*, *bag*, *legal* and *credits* on a real Android app with the largest letters: no word is torn and nothing is cut. What was found there stands under *Seen from the lead* below
- `npm run check` as a whole

**Next step:** a second pair of eyes: `npm run e2e -- everybody`, the sheets of `letters-es.*`, then *Missing* above.

**Seen from outside** (2026-12-29-a, T-099, 07:53 UTC): **with large letters no switch and no button moves below the words on a real phone, only in the browser.** `Row` (`ui/surfaces/Row.tsx`, `wraps`) is right by all rules, but Yoga has a shortcut: when exactly one child of a row may both grow and shrink, it counts as nothing wide
(`singleFlexChild` in `node_modules/react-native/ReactCommon/yoga/yoga/algorithm/CalculateLayout.cpp`), so the row always fits and never wraps. Calculated with Yoga and measured in Chromium, small phone, letters 2, a switch: words 208 points wide here, 128 there; a wide button on a phone of 390: 278 here, **20 there, one letter below the other**. Also with
usual letters, when the button is wide. The repair is one word, because with two such children the shortcut is off: `end: { flexDirection: 'row', alignItems: 'center', marginLeft: 'auto', flexShrink: 1 }`. With it both engines agree to the point in all four cases that I tried, and the browser shows what it shows today.
`e2e/phone-layout.spec.ts` finds it in *settings*, `apps/mobile/test/ui/rows-that-wrap.test.ts` in the code. Both have it in a list `WAITS`: whoever repairs it deletes those two lines. Your wish for a long word with the largest letters is line H7 of the sheet in `apps/mobile/README.md` now.

**Seen from outside** (the builder of T-183, 08:04 UTC): in the bag, with letters 2 on 320 points, English, *"For the lantern"* runs over the edge of its pocket (`features/bag/`, probably `Pockets.tsx`). `complaints()` does not notice it. Picture: `.shots/shell/a-long-note-large-letters.en.png`.

**Seen from outside** (2026-12-29-a, second pair of eyes for T-073, 08:55 UTC), three things:
- `ui/game/Speaker.tsx` speaks also when its page lies below a sheet. With *Read to me* on, somebody chooses *Español* in the settings, and the globe below talks into them: *"Shhh, aquí adentro todo el mundo duerme …"* (measured in the browser). In the effect of `Speaker`, `useRoom().inFront?.()` knows it at
  that moment. Until then `settings/LanguageGroup.tsx` speaks one picture later, so that its own word is the last one.
- *"a phone that is folded while they play"* cannot see a list without `useSamePlace`: Chromium holds the place by itself (scroll anchoring), and a phone does not. The settings had none and passed. `style.overflowAnchor = 'none'` on the list before the fold makes the browser like a phone, as in `e2e/settings.spec.ts`.
- **Cards jump back to the first one when another page opens while they still move** (09:52 UTC; `ui/surfaces/Swiper.tsx`, T-274 has it as well). An arrow, and within 160 ms a touch on *Privacy notice*: back on *What we know about you* it is card 1 of 8 instead of 6, every time. 100 ms after the last movement the
  browser version of `ScrollView` reports where it stands, a page that sleeps by then has no width and says 0, and `settle` believes it. Proved by a list that keeps its `scrollLeft` while it sleeps: right every time. The repair in `settle`: `if (width <= 0 || event.nativeEvent.layoutMeasurement.width <= 0) return;`. A test:
  `card-next`, at once `nav.push('legal', { text: 'privacy-notice' })`, `settled()`, `nav.back()`, and the dots still say *2 of 8*. The campfire and the table of the Cheer-Off have the same cards. Then the `settled()` before `const before` in `e2e/settings.spec.ts` (eight pictures) can go.

**Seen from outside** (2026-12-29-a, 08:58 UTC): **with a mouse nobody can begin a walk**, because one mouse cannot hold two thumbs, and *big buttons* is off by default. `ui/game/ThumbPad.tsx` is yours, so only the page for friends (`npm run playable`) is repaired, from outside, with 25 lines in `tools/playable/boot.js`: a click
leaves the thumb there, the next click lifts it. Better in the kit: `toggles || MOUSE` with `const MOUSE = Platform.OS === 'web' && navigator.maxTouchPoints === 0`. Browser tests keep their fingers, because they play with `hasTouch: true`. Then those lines and their test in `tools/test/playable.test.ts` can go. The next place with
the same two thumbs is `features/creature/GlowUpScreen.tsx`.

**Seen from outside** (2026-12-29-a, second pair of eyes for T-030, 09:10 UTC): **`npm run e2e -- everybody -g garden` plays every screen and not one**, so each person takes minutes. A test does not learn what `-g` asked for: `config.grep` in `wanted()` is always `/.*/` (tried with
Playwright 1.63 and a file of three lines; the filter stays in the process that hands out the tests). A worker inherits the environment of that process, and this was tried as well. In `e2e/playwright.config.ts`:
`const at = process.argv.findIndex((word) => word === '-g' || word === '--grep'); if (at > 0) process.env.E2E_ASKED = process.argv[at + 1];` and in `wanted()` instead of `config.grep`: `new RegExp(process.env.E2E_ASKED ?? '')`.

**Seen from outside** (2026-12-29-a, T-099, 09:10 UTC): **with the largest letters a text with `lines={1}` becomes a dot on both systems when its box is lower than its line.** You can see it in your own photos `phone-my9wfq53`, *settings* and *bag*: enlarge the yellow badge on the portrait, its level is one point wide. No browser shows it.
A phone makes a text with `adjustsFontSizeToFit` smaller until it fits, also into its **height** (Android: `adjustSpannableFontToFit`, `exceedsHeight`, called by `ReactTextView.onDraw`; iPhone: `NSTextStorage+FontScaling.m`, `fitsSize`). The line of that number is 19 × 1.5 = 28.5 points high, the badge has room for 23, and a line with a `lineHeight` stays as high however
small its letters become. So they end at the smallest size there is, 4 points. `minimumFontScale` does not help: the new engine of React Native reads it on neither system, only `minimumFontSize`, and its `Text` does not hand that one over. So `LEAST` in `Words.tsx` counts in the browser alone. The rule: the box of a line has at least
`lineHeight × min(font scale, grow)` points, or the text gets a `maxFontSizeMultiplier` with which it fits. `e2e/phone-layout.spec.ts` finds it on every screen now, with the numbers that Yoga hands to the text.
**All of them** (read in the code: 78 texts with one line, 17 of them in a box with a height): the badge, the bag, the round button, the parcel (T-062) and the word on the lantern of `big-breaths` (T-034) are repaired since 09:45 UTC. One is left, and its holder knows it: the words in a ribbon (`ui/game/ProgressRibbon.tsx:57`, T-274).
That one is as high as its box to the point, and `squeezedBy` cannot see it: the box around the words floats and gets its height from `top: 0, bottom: 0`.

**Seen from the lead (30 December, 09:15 UTC): a line that is higher than its box becomes a dot on every phone, and the browser did not show it.** On the real Android app with the largest letters the number of the level beside the face is four points high. React Native shrinks a line with `adjustsFontSizeToFit` until it fits in width *and in
height*, and the height of a line does not shrink with its letters. The smallest size should stop it, but neither system asks for `minimumFontScale` any more: Android and the iPhone only know `minimumFontSize`, which React does not let through, and otherwise take four points (`TextLayoutManager.kt`, `RCTTextLayoutManager.mm`).
Yoga gives a text the inner height of everything around it, up to a page that scrolls or a box that floats. `squeezedBy` in `ui/text/shrink.ts` asks the same question in the browser and makes the same dot, and `complaints()` says *a text is too small to read* then. So *large letters on a small phone* finds every place.
Two remedies: `minHeight` in place of `height` where the box may grow, or `maxFontSizeMultiplier` where it may not.
**(09:45 UTC) No dot is left:** *large letters on a small phone* is green in both languages on GitHub, with the browser that draws the dot (`web-everybody-my9xbysh`, commit `9cbf70d`). What is still to come are the photos of the real app with the build of 09:41 UTC (`npm run look -- phone -g "large letters: …"`), by the lead.

**Both of us found it in the same quarter of an hour, so this is who does what (09:20 UTC):** T-099 lays every page out as Yoga does and finds the boxes. The lead has made the browser draw the dot (`shrink.ts`) and has repaired the numbers in the bag and on round buttons. One thing for both: **exactly as high as its box is too high.** Android
counts a line in whole pixels, rounded up, and its box not: 22.8 points in a box of 23 are 35 pixels in 34.5 on a phone with 240 dots per inch. So a box with a fixed height needs half a point more than its line. The number of the level grows by 1.15 instead of 1.2 for that reason, and the numbers of the bag and of a gift (a line of 20 in a box of 20)
were in danger with normal letters as well. `friends/Packing.tsx` has the same number as the bag and belongs to T-062: `style={{ lineHeight: 17 }}` is enough there.
**All 35 screens, small phone, largest letters, both languages (09:18 UTC, `web-everybody-my9x1lv5`):** the level beside the face was the worst place, and only one other was left: the number on a round button (*family*: *Gift* 1, the grown-ups' room 2). Both are repaired. The harness said so of the way on a dream pot as well, and that was wrong:
where the things in a column have a little too little room, a browser takes it from the text, a phone lets them stand out by a point. So the box of the text itself counts only when somebody has given it a height.

**Seen from outside** (2026-12-29-a, 09:19 UTC): `complaints()` in `e2e/support/friendly.ts` calls an `<input>` with a native `<label for>` "a control without a name" (the web pages for parents, T-079). `(element as HTMLInputElement).labels?.[0]?.textContent ??` before `element.textContent` should do. And `accessibilityLiveRegion` is silent on every iPhone:
that is [T-278](T-278-say-aloud-on-an-iphone-what-changes-by-itself.md), which waits for your `Words.tsx`.

**Seen from outside** (2026-12-29-a, lane "friends", 10:40 UTC): **no size of the tests is 360 points wide, and most Android phones are.** Only `games.spec.ts` and `quests.spec.ts` look at it on their own. On friends, parcels, tables and questions it showed five faults that neither 320 nor 390 had: a rule like `width < 360` makes
room on the smallest phone, 390 has room, and 360 has neither. One of them was in `common.ts` and is repaired for everybody (*Ask your grown-up* broke at its hyphen). A size `{ width: 360, height: 780 }` beside `small` in `SIZES`, tried with letters of 1.3, would tell it for the other 34 screens.
