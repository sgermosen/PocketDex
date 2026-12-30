---
id: T-278
title: Say aloud on an iPhone what changes by itself
phase: 2
tier: sonnet
size: M
area: app
status: done
needs: [T-104]
files: [apps/mobile/src/ui/text/live.ts (new), apps/mobile/src/ui/text/Live.tsx (new), apps/mobile/src/ui/text/Words.tsx, apps/mobile/src/ui/index.ts, apps/mobile/src/ui/game/Speaker.tsx, apps/mobile/src/ui/game/StoryPlayer.tsx, apps/mobile/src/ui/controls/Stepper.tsx, apps/mobile/src/ui/controls/TextField.tsx, apps/mobile/src/ui/surfaces/Note.tsx, apps/mobile/src/ui/surfaces/Quiet.tsx, apps/mobile/src/ui/surfaces/Sheet.tsx, apps/mobile/src/ui/game/ThumbPad.tsx, apps/mobile/src/features/friends/Parcel.tsx, apps/mobile/src/features/photo/Window.tsx, apps/mobile/test/ui/gestures.test.ts, apps/mobile/src/services/grown-up/GrownUpQuestion.tsx, apps/mobile/src/features/match/use-ease.ts, apps/mobile/test/ui/live.test.ts (new), docs/guides/ADD_A_SCREEN.md, apps/mobile/README.md, apps/mobile/src/ui/reader.ts (new), apps/mobile/src/games/parts/reader.ts, apps/mobile/src/ui/surfaces/room.ts, apps/mobile/src/nav/Layer.tsx, apps/mobile/src/App.tsx, apps/mobile/src/features/safety/Rule.tsx, apps/mobile/src/features/welcome/JoinsUs.tsx, apps/mobile/src/features/settings/MeCard.tsx, apps/mobile/src/features/settings/voice.ts, apps/mobile/src/features/parents/Bars.tsx, apps/mobile/src/features/outing/Handshake.tsx, apps/mobile/src/features/globe/Panel.tsx, apps/mobile/src/features/globe/Trouble.tsx, apps/mobile/src/features/match/coop/CodePictures.tsx, apps/mobile/src/features/match/Chairs.tsx, apps/mobile/src/features/creature/CreatureScreen.tsx, apps/mobile/src/features/garden/Everybody.tsx, apps/mobile/src/stage/ar/useRealRoom.ts, apps/mobile/test/support/threads.ts, e2e/story.spec.ts, apps/mobile/src/ui/listens.ts (new), apps/mobile/src/debug/ears.ts (new), apps/mobile/src/debug/controls.ts, e2e/ears.spec.ts (new), apps/mobile/src/ui/surfaces/ScreenHeader.tsx, apps/mobile/src/ui/surfaces/Dialog.tsx, apps/mobile/src/features/match/EndCard.tsx, apps/mobile/src/features/saga/AsleepNote.tsx, apps/mobile/src/features/welcome/Door.tsx, apps/mobile/src/features/welcome/FirstPage.tsx, apps/mobile/src/features/welcome/TheKeeper.tsx, apps/mobile/src/features/globe/NotHere.tsx, apps/mobile/src/features/place-globe/MapPage.tsx]
verify: npx vitest run --project mobile ui && npm run e2e -- ears && npm run e2e -- everybody -g "ears only"
parts: []
---

## Goal
A keeper who cannot see the screen plays with the voice of the phone (VoiceOver, TalkBack). What **changes by itself** has to be said, otherwise nobody notices it: Wick says something new, the number of a stepper, a feeling that was right, a seat that is taken. About forty places say this to the phone with `accessibilityLiveRegion`.
**An iPhone does nothing with that word, and Android loses some of them.** After this task there is one way to do it, it works on both, and a test refuses every other one.

## Read first
- `docs/guides/ADD_A_SCREEN.md` 15, the line "Something important changes by itself"
- `apps/mobile/src/ui/text/Words.tsx`, `ui/game/Speaker.tsx`, `ui/game/StoryPlayer.tsx` from `const read` on, `features/match/use-ease.ts` (`tellListener`)
- `node_modules/react-native/ReactCommon/react/renderer/components/view/ViewShadowNode.cpp` (`formsStackingContext`, `formsView`)

## What is there already
- 42 places in 38 files, two thirds of them `Words`: `grep -rn accessibilityLiveRegion apps/mobile/src`
- About thirty places call `AccessibilityInfo.announceForAccessibility` by hand, in the handler of a touch. Those are right on both systems
- **Read in the sources of React Native 0.88, not heard on a phone:**
  1. iPhone: the property is read and thrown away. No file under `React/Fabric` uses it
  2. Android: a `View` that only has a layout (no colour, no `testID`, not `accessible`) is taken out of the tree, and its live region with it: `Stepper.tsx`, `safety/Rule.tsx`
  3. Android: with a background or a border, but without `accessible`, `collapsable={false}` and the like, the view stays, but its children are mounted **beside** it. The live region is empty then: `Note.tsx`, `GrownUpQuestion.tsx`
  4. A view with `key={text}` is a new one each time. TalkBack reports a change of what is there, so a new view may be silent: `Speaker.tsx`, `MeCard.tsx`
- `StoryPlayer` and `use-ease.ts` have each found a way of their own around it
- **The same half for the double tap of a reader** (found by the builder of the games, T-034, read in the sources): `accessibilityActions={[{ name: 'activate' }]}` is heard on Android only, `onAccessibilityTap` on iPhones only. `doubleTap()` in `ui/double-tap.ts` gives both. Still with half of it: `ui/game/ThumbPad.tsx`, `ui/surfaces/Sheet.tsx`
  (`onAccessibilityTap={close}`: Android hears nothing), `features/friends/Parcel.tsx`, `features/photo/Window.tsx`

## Steps
1. **`live.ts`:** `useLive(text: string | null, how: 'polite' | 'assertive' = 'polite')`. On an iPhone it says every new text except the first one, with `announceForAccessibilityWithOptions(text, { queue: how === 'polite' })`, because the next one would cut the last one off. On Android it does nothing, there the live region speaks. `tellListener` of `use-ease.ts` moves here and is what the hook uses.
2. **`Words`** calls it with `accessibilityLabel` or its own text whenever somebody gives `accessibilityLiveRegion`. That alone repairs two thirds of all places, and no feature is touched.
3. **`<Live says={text}>`** for everything that is not one text: a `View` with `collapsable={false}` and the live region, and the hook. It takes the place of the `View`s in `Stepper`, `Note`, `Quiet`, `GrownUpQuestion`, `Speaker` (outside of the animated view with the `key`). In `features/` only where nobody is at work; for the others write a line into the task.
4. **Nothing twice.** Where a handler already announces the same words (`CreatureScreen`, `FamilyScreen`, `StoryPlayer`), only one of the two stays.
5. **`live.test.ts`** reads the source: `accessibilityLiveRegion` stands only in `Words.tsx` and `Live.tsx` or on a `<Words`. A small second part with a fake `AccessibilityInfo`: the first text is not said, the second is, the same one again is not.
6. **`doubleTap()` in the four files above**, and `test/ui/gestures.test.ts` (line 47) looks for that word instead of `accessibilityActions`, so that nobody writes half of it again. With two thumbs that rest (`ThumbPad` with `toggles`), one double tap puts a thumb down and the next lifts it.
7. The guide: one line instead of the warning. The sheet for real phones (`apps/mobile/README.md`, H8) gets the four places that are worth listening to: Wick on the globe, the stepper in the shop, the feeling in a meeting, a passing note.

## Easy to get wrong
- *Read to me* and the reader of the screen are two different voices. `say()` speaks for children who see but do not read. Whoever has both on hears both: ask `isScreenReaderEnabled` before you let `say()` speak what the reader says anyway, and test it with the ear, not with the eye
- Numbers that run (`Countless`, metres while walking) must not be announced at every step. `Countless` says only where it ends
- Do not make a `Words` say its first text: the reader begins at the first heading of a new screen by itself (`nav/Layer.tsx`), and would be interrupted

## Done when
- [x] No live region stands anywhere else than in the two files of the kit, and a test holds that
- [x] Everything that a finger can open, close or hold answers to a double tap of both readers, and a test reads that
- [x] The texts of "ears only" are the same as before
- [x] ADD_A_SCREEN and the sheet for real phones say how it works

## Where it stands
**Built (14:15 UTC).** What works:
- `ui/text/live.ts` (`useLive`, `tellListener`) and `<Live says>`: every live region goes through them, also those of `Words`. Kit: `Speaker`, `StoryPlayer`, `Stepper`, `Note`, `Loading`, `TextField`. Features: walk panel and troubles of the globe, handshake, the stepper of the rules, own name, days of the report, code of the table, *joins us*.
- **More than the steps asked for:** *not the first text* alone would have left an iPhone silent about everything that appears late (*the password is not right*, a refusal of the store, a creature that comes near). So a first text is news as soon as the screen stands (`stands` in `ui/surfaces/room.ts`, set by `nav/Layer.tsx` when the reader was sent to the title).
  Android has the same gap, read in its `View.java`: a region that arrives together with its text tells nobody. Such a one becomes a region 100 ms later.
- `StoryPlayer` has no live region any more: its words come letter by letter. It tells the reader each bubble itself, on both systems. The browser tests find the bubble by `story-words`.
- A reader and *Read to me* never speak at once: `ui/reader.ts` (`readerIsOn`, `useReader`), decided in `App.tsx` for `readAloud` of the theme.
- Nothing twice: *full* (`CreatureScreen`) and *stays with you* (`garden/Everybody`) come from the live line; the handler speaks only when the same words come again. `FamilyScreen` had no second one.
- `doubleTap()` in `ThumbPad`, `Sheet` and `photo/Window`, and `gestures.test.ts` refuses a half of it.

**Was missing until 14:50 UTC (done by both since then, `WAITS` is empty)** (the exact lines stand at the end of those tasks, and the names under `WAITS` in the two tests):
- `features/encounter/Colours.tsx`: T-033, the name of the new friend
- `features/friends/Parcel.tsx`: T-062, the double tap that opens a parcel

**Tests (14:30 UTC).** Green on GitHub: *ears only* on all screens, and 20 more in account, coop, globe, outing, parents, photo, rest, safety, settings, story and welcome. The texts of *ears only* were compared with those of 12:18 UTC line by line: only names and quests that the day chooses, and what others have written meanwhile, are different.
Here: types, biome, all tests of the app. `gestures.test.ts` *has a way without a gesture for every gesture* is red, because `stage/flat/FlatGlobe.tsx` of T-037 is missing in its list. The first two boxes stay open until T-033 and T-062 have written their line.

**Look at first:** nobody has *heard* any of this. A browser has no reader, so what is proven is what the app tells the phone, not what comes out of it. H8 in `apps/mobile/README.md` says what to listen to on a real one.

**Seen from outside** (2026-12-29-a, 14:42 UTC, from the second look at T-062): `nav/Layer.tsx`, `onAccessibilityEscape={nav.back}`: the "back" of VoiceOver (two fingers draw a Z) closes the whole screen from an inner page, and everything that was chosen there is lost. `nav.systemBack` in its place does the same as the way back of an Android
phone: first the page behind this one (`useWayBack`, new in `nav/hooks.ts`), then the screen, and never out of the app. `features/friends/Parcel.tsx` has your double tap since 14:16, and `WAITS` in `gestures.test.ts` is empty.

**Seen from outside** (2026-12-29-a, 15:25 UTC, from the second look at T-062): `features/globe/Trouble.tsx`, the button `phone-settings` opens the settings of the phone at once, also on the phone of a child. The window of the camera
(`services/scanner/ScanWindow.tsx`, `unlock`) and *Ways to walk* ask a grown-up first when the player is a child: `if (useSession.getState().role === 'kid' && !(await askOnce())) return;`.

**Looked at by 2026-12-30-a (14:22 to 15:10 UTC).** Played with a pretended VoiceOver that writes down every sentence and every jump of the focus (`g.ears()` in `debug/ears.ts`; `e2e/ears.spec.ts` keeps the most important ways): welcome from the attic to the garden, all screens, questions, account with mistakes, story, settings, Cheer-Off; also Spanish on 320 x 568 with the largest letters. Found and repaired:
- **A question opened in silence**, also the sum for grown-ups: the reader stayed below. It begins at their title now (`useReadFrom` in `ui/reader.ts`). After a wrong answer the new numbers are said, not only *Try again*.
- **A new page on the same screen came in silence** (account, gifts, joining a family): `useHeading` in `ui/surfaces/room.ts`, used by `ScreenHeader`.
- What lay below a question talked into it on an iPhone, and Wick did with *Read to me*: `isHeard` in `useRoom()`.
- What changed while a page was coming was cut off by its title: it waits until then.
- *Read to me* is off while a reader is on, so pictures that wait for a voice went on too early (`JoinsUs`, the note under the shelf). `useListens()` is true for both voices.
- Silent for a reader until now: the three safety rules at the door, the first page of the album, another name for the keeper, an empty page after the waiting. The guest at the end of a Cheer-Off spoke before the headline.
- The first double tap on the arrow of a story only finished letters that nobody sees. With a reader the bubble is complete at once.
- Android kept quiet about words that lie there and get their turn later: `<Live silent>`.
- `gestures.test.ts` finds every box that calls itself a button and answers to no double tap; it named three files before.

Still only for a real phone (H8): what TalkBack and VoiceOver make of it.

**Seen from outside** (2026-12-30-a, T-271, 15:28 UTC), for whoever has `ui/text/Words.tsx` open: `minWidth: 0` for every text in the browser, `FLAT = Platform.select({ android: {…}, web: { minWidth: 0 }, default: {} })`. Beside a picture a browser never makes a text narrower than its longest word and pushes the picture aside; a phone makes the
letters smaller. `Button.tsx`, `Toasts.tsx` and `Tag.tsx` say it for themselves. On a phone nothing changes.
Tests (15:35 UTC): `e2e/ears.spec.ts` 3 of 3, *ears only*, all 613 tests of `ui`, and 45 more in account, dialog, match, place-globe, rest, settings, story and welcome.
Left with its owner as *Seen from outside*: one sentence on the card of a new friend (`FriendCard.tsx`, T-033).
